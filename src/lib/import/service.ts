import { all, batch, first, nowIso, run, todayBkk } from "../db";
import { isIsoDate } from "./normalize";
import { buildPlan, detectSpec, parseInput, periodsFromFilename, PlanError, type Ctx, type Existing } from "./plan";
import { SPEC_BY_ID, SPECS, type Rec, type Spec } from "./specs";

export type ImportInput = {
  filename: string;
  text: string;
  specId?: string;
  reportStart?: string; reportEnd?: string;
  comparisonStart?: string; comparisonEnd?: string;
  snapshotDate?: string;
  overrideDuplicate?: boolean;
};

export type PlanOk = {
  ok: true;
  specId: string; label: string; specPeriod: Spec["period"]; comparison: boolean;
  counts: { total: number; insert: number; update: number; skip: number; invalid: number };
  errors: { row: number; column: string; message: string }[];
  warnings: string[];
  period: { start: string; end: string };
  ctx: { reportStart?: string; reportEnd?: string; comparisonStart?: string; comparisonEnd?: string; snapshotDate?: string };
  preview: { keys: string[]; rows: Rec[] };
  duplicateOf?: { uploadedAt: string; by: string };
};
export type PlanFail = {
  ok: false; code: string; error: string;
  /** ต้องให้ผู้ใช้เลือกประเภทไฟล์ / กรอกช่วงวันที่ */
  specId?: string; label?: string; period?: Spec["period"]; comparison?: boolean;
  suggested?: { reportStart?: string; reportEnd?: string; comparisonStart?: string; comparisonEnd?: string; snapshotDate?: string };
  choices?: { id: string; label: string }[];
};

export const SPEC_CHOICES = SPECS.map((s) => ({ id: s.id, label: s.label }));

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** ช่วงวันที่ของแถว (ใช้กรองตามเดือน) */
function rowPeriod(spec: Spec, rec: Rec): [string, string] {
  const day = (spec.dayKey && rec[spec.dayKey]) || rec.metric_date || rec.date;
  if (day) return [String(day), String(day)];
  return [String(rec.report_start ?? ""), String(rec.report_end ?? "")];
}

async function existingFor(specId: string, keys: string[]): Promise<Existing> {
  const out: Existing = new Map();
  for (let i = 0; i < keys.length; i += 90) {
    const part = keys.slice(i, i + 90);
    const rows = await all<{ row_key: string; data: string }>(`SELECT row_key, data FROM report_rows WHERE spec_id = ? AND row_key IN (${part.map(() => "?").join(",")})`, specId, ...part);
    for (const r of rows) {
      const d = JSON.parse(r.data) as Record<string, unknown>;
      out.set(r.row_key, { rowNumber: 0, row: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)])) });
    }
  }
  return out;
}

type Prepared = { spec: Spec; plan: ReturnType<typeof buildPlan>; ctx: Ctx; sha: string; dup?: { uploaded_at: string; uploaded_by: string } };

async function prepare(input: ImportInput): Promise<Prepared | PlanFail> {
  if (typeof input?.text !== "string" || typeof input?.filename !== "string") return { ok: false, code: "BAD_REQUEST", error: "คำขอไม่ถูกต้อง" };
  let table;
  try { table = parseInput(input.text); } catch (e) { if (e instanceof PlanError) return { ok: false, code: e.code, error: e.message }; throw e; }

  let spec: Spec | undefined;
  if (input.specId) {
    spec = SPEC_BY_ID[input.specId];
    if (!spec) return { ok: false, code: "BAD_SPEC", error: "ไม่รู้จักประเภทรายงาน" };
  } else {
    const d = detectSpec(table.headers);
    if (!d.spec) return {
      ok: false, code: "UNKNOWN_TYPE", choices: (d.ambiguous.length ? d.ambiguous : SPECS).map((s) => ({ id: s.id, label: s.label })),
      error: d.ambiguous.length ? "ไฟล์นี้ตรงกับรายงานได้หลายแบบ กรุณาเลือกประเภทเอง" : "ไม่รู้จักประเภทไฟล์นี้ (หัวคอลัมน์ไม่ตรงกับรายงานที่รองรับ) เลือกประเภทเองได้ถ้าแน่ใจ",
    };
    spec = d.spec;
  }

  // ช่วงวันที่: ที่ผู้ใช้กรอก > จากชื่อไฟล์ > จากบรรทัดหัวเรื่องในไฟล์
  let guess = periodsFromFilename(input.filename);
  if (!guess.start && table.preamble) guess = periodsFromFilename(table.preamble);
  const ctx: Ctx = {
    filename: input.filename.slice(0, 200), area: "unknown",
    reportStart: input.reportStart || guess.start, reportEnd: input.reportEnd || guess.end,
    comparisonStart: input.comparisonStart || guess.cmpStart, comparisonEnd: input.comparisonEnd || guess.cmpEnd,
    snapshotDate: input.snapshotDate || todayBkk(),
  };
  for (const v of [ctx.reportStart, ctx.reportEnd, ctx.comparisonStart, ctx.comparisonEnd, ctx.snapshotDate])
    if (v && !isIsoDate(v)) return { ok: false, code: "BAD_DATE", error: "วันที่ไม่ถูกต้อง" };

  const sha = await sha256Hex(input.text);
  // อ่านข้อมูลเดิมเฉพาะคีย์ที่อยู่ในไฟล์นี้: วางแผนรอบแรกโดยไม่มีข้อมูลเดิม เพื่อรู้คีย์ แล้วจึงอ่าน
  const fail = (e: unknown): PlanFail => {
    if (e instanceof PlanError) return {
      ok: false, code: e.code, error: e.message, specId: spec!.id, label: spec!.label, period: spec!.period, comparison: !!spec!.comparison,
      suggested: { reportStart: ctx.reportStart, reportEnd: ctx.reportEnd, comparisonStart: ctx.comparisonStart, comparisonEnd: ctx.comparisonEnd, snapshotDate: ctx.snapshotDate },
    };
    throw e;
  };
  let draft;
  try { draft = buildPlan({ spec, table, ctx, existing: new Map(), areaMap: new Map() }); } catch (e) { return fail(e); }
  const keys = draft.planned.flatMap((p) => (p.rec ? [String(p.rec.row_key)] : []));
  const existing = await existingFor(spec.id, keys);
  const plan = buildPlan({ spec, table, ctx, existing, areaMap: new Map() });
  const dup = await first<{ uploaded_at: string; uploaded_by: string }>("SELECT uploaded_at, uploaded_by FROM import_batches WHERE spec_id = ? AND sha256 = ? ORDER BY uploaded_at DESC LIMIT 1", spec.id, sha);
  return { spec, plan, ctx, sha, dup: dup ?? undefined };
}

export async function planImport(input: ImportInput): Promise<PlanOk | PlanFail> {
  const p = await prepare(input);
  if ("ok" in p) return p;
  const { spec, plan, ctx, dup } = p;
  return {
    ok: true, specId: spec.id, label: spec.label, specPeriod: spec.period, comparison: !!spec.comparison, counts: plan.counts,
    errors: plan.errors.slice(0, 50).map((e) => ({ row: e.row, column: e.column, message: e.message })),
    warnings: plan.warnings, period: plan.period,
    ctx: { reportStart: ctx.reportStart, reportEnd: ctx.reportEnd, comparisonStart: ctx.comparisonStart, comparisonEnd: ctx.comparisonEnd, snapshotDate: ctx.snapshotDate },
    preview: { keys: spec.previewKeys, rows: plan.planned.filter((x) => x.rec).slice(0, 5).map((x) => Object.fromEntries(spec.previewKeys.map((k) => [k, x.rec![k] ?? ""]))) },
    duplicateOf: dup ? { uploadedAt: dup.uploaded_at, by: dup.uploaded_by } : undefined,
  };
}

export type CommitResult = { ok: true; batchId: string; inserted: number; updated: number; skipped: number; invalid: number } | { ok: false; error: string };

export async function commitImport(input: ImportInput, actor: { email: string; isAdmin: boolean }): Promise<CommitResult> {
  const p = await prepare(input);
  if ("ok" in p) return { ok: false, error: p.error };
  const { spec, plan, sha, dup } = p;
  if (dup && !(input.overrideDuplicate && actor.isAdmin)) return { ok: false, error: "ไฟล์นี้เคยนำเข้าแล้ว (เนื้อหาเหมือนเดิมทุกตัวอักษร) — ถ้าต้องการนำเข้าซ้ำจริง ให้ Admin ยืนยัน" };
  if (plan.counts.insert + plan.counts.update === 0 && plan.counts.invalid > 0) return { ok: false, error: "ไม่มีแถวที่นำเข้าได้ กรุณาแก้ไฟล์ตามรายการข้อผิดพลาด" };

  const batchId = `B${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  const at = nowIso();
  const writes: [string, ...unknown[]][] = [];
  for (const x of plan.planned) {
    if (!x.rec || (x.status !== "insert" && x.status !== "update")) continue;
    const { raw_json, ...data } = x.rec;
    const [ds, de] = rowPeriod(spec, x.rec);
    writes.push([
      `INSERT INTO report_rows (spec_id, row_key, batch_id, d_start, d_end, data, raw, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(spec_id, row_key) DO UPDATE SET batch_id = excluded.batch_id, d_start = excluded.d_start, d_end = excluded.d_end, data = excluded.data, raw = excluded.raw, updated_at = excluded.updated_at`,
      spec.id, String(x.rec.row_key), batchId, ds, de, JSON.stringify(data), String(raw_json ?? ""), at,
    ]);
  }
  writes.push(["INSERT INTO import_batches (id, spec_id, filename, sha256, period_start, period_end, inserted, updated, skipped, invalid, uploaded_by, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    batchId, spec.id, input.filename.slice(0, 200), sha, plan.period.start, plan.period.end, plan.counts.insert, plan.counts.update, plan.counts.skip, plan.counts.invalid, actor.email, at]);
  await batch(writes);
  return { ok: true, batchId, inserted: plan.counts.insert, updated: plan.counts.update, skipped: plan.counts.skip, invalid: plan.counts.invalid };
}

export type BatchRow = { id: string; spec_id: string; filename: string; period_start: string; period_end: string; inserted: number; updated: number; skipped: number; invalid: number; uploaded_by: string; uploaded_at: string; rows_now: number };
export async function listBatches(limit = 50): Promise<BatchRow[]> {
  return all<BatchRow>(`SELECT b.*, (SELECT COUNT(*) FROM report_rows r WHERE r.batch_id = b.id) AS rows_now FROM import_batches b ORDER BY b.uploaded_at DESC LIMIT ?`, limit);
}

/** ลบข้อมูลของไฟล์ที่นำเข้า (เฉพาะแถวที่ยังเป็นของไฟล์นั้น — แถวที่ไฟล์ใหม่กว่าอัปเดตทับแล้วจะไม่ถูกลบ) */
export async function deleteBatch(id: string): Promise<number> {
  const n = await run("DELETE FROM report_rows WHERE batch_id = ?", id);
  await run("DELETE FROM import_batches WHERE id = ?", id);
  return n.changes;
}

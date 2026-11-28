// D1 จำลองบน SQLite ในหน่วยความจำ (node:sqlite) สำหรับเทสต์
import { DatabaseSync } from "node:sqlite";
import type { D1Like, D1Stmt } from "../src/lib/db";

export function fakeD1(): D1Like & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  const norm = (v: unknown[]) => v.map((x) => (x === undefined ? null : typeof x === "boolean" ? Number(x) : x)) as (string | number | null)[];
  const stmt = (sql: string, args: unknown[] = []): D1Stmt => ({
    bind: (...v: unknown[]) => stmt(sql, v),
    all: async <T,>() => ({ results: raw.prepare(sql).all(...norm(args)) as T[] }),
    first: async <T,>() => (raw.prepare(sql).get(...norm(args)) as T) ?? null,
    run: async () => { const r = raw.prepare(sql).run(...norm(args)); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
  });
  return {
    raw,
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => { raw.exec("BEGIN"); try { const out = []; for (const s of stmts) out.push(await s.run()); raw.exec("COMMIT"); return out; } catch (e) { raw.exec("ROLLBACK"); throw e; } },
  };
}

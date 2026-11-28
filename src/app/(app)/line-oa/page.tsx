import { broadcastsBetween, getLineMonth, lineMonths } from "@/lib/line";
import { first } from "@/lib/db";
import { div, num, pct } from "@/lib/labels";
import { periodOf, prevMonth } from "@/lib/period";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate, thMonth } from "@/lib/thdate";
import { Bars, btn, Card, Flash, input, Kpi, KpiGrid, labelCls, MonthPicker, PageHeader, Table } from "@/components/ui";
import { BroadcastForm } from "@/components/BroadcastForm";
import { deleteBroadcastAction, saveLineMonthAction, updateBroadcastAction } from "./actions";

const FIELDS: [string, string, string?][] = [
  ["friends_total", "เพื่อนทั้งหมด ณ สิ้นเดือน", "ไม่รวมที่บล็อก"], ["new_friends", "เพื่อนใหม่ในเดือน"], ["blocked", "บล็อกในเดือน"],
  ["new_google", "เพื่อนใหม่จาก Google Ads"], ["new_fb_ads", "เพื่อนใหม่จาก Facebook Ads"], ["new_fb_page", "เพื่อนใหม่จาก Facebook Page"],
  ["new_store", "เพื่อนใหม่จากหน้าร้าน / QR"], ["new_other", "เพื่อนใหม่จากที่อื่น"],
];

export default async function LineOaPage({ searchParams }: { searchParams: Promise<{ m?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams; const u = await requirePage(); const p = periodOf(sp.m);
  const [cur, prev, hist, bcs] = await Promise.all([getLineMonth(p.month), getLineMonth(prevMonth(p.month)), lineMonths(12), broadcastsBetween(p.from, p.to)]);
  const linked = await first<{ n: number; withLine: number }>("SELECT COUNT(*) AS n, SUM(CASE WHEN line_name <> '' THEN 1 ELSE 0 END) AS withLine FROM customers");
  const edit = atLeast(u.role, "staff");
  const sources = cur ? [["Google Ads", cur.new_google], ["Facebook Ads", cur.new_fb_ads], ["Facebook Page", cur.new_fb_page], ["หน้าร้าน / QR", cur.new_store], ["อื่น ๆ", cur.new_other]].filter(([, v]) => v !== null).map(([label, value]) => ({ label: String(label), value: Number(value) })) : [];
  const growth = cur?.friends_total != null && prev?.friends_total != null ? cur.friends_total - prev.friends_total : null;
  return (
    <>
      <PageHeader title="LINE OA" sub={`ปลายทางของทุกช่องทาง · ${p.label}`}><MonthPicker month={p.month} /></PageHeader>
      <Flash ok={sp.ok} err={sp.err} />
      <KpiGrid>
        <Kpi label="เพื่อนทั้งหมด" value={num(cur?.friends_total)} note={growth === null ? "ไม่รวมที่บล็อก" : `${growth >= 0 ? "+" : ""}${num(growth)} จากเดือนก่อน`} />
        <Kpi label="เพื่อนใหม่" value={num(cur?.new_friends)} />
        <Kpi label="บล็อก" value={num(cur?.blocked)} note={cur?.new_friends ? `${pct(div(cur.blocked ?? 0, cur.new_friends))} ของเพื่อนใหม่` : undefined} />
        <Kpi label="ลูกค้าที่มี LINE" value={num(linked?.withLine ?? 0)} note={`${pct(div(Number(linked?.withLine ?? 0), Number(linked?.n ?? 0)))} ของลูกค้าในระบบ · ส่งการตลาดซ้ำถึงได้`} />
        <Kpi label="Broadcast เดือนนี้" value={String(bcs.length)} note={bcs.length ? `เปิดอ่านเฉลี่ย ${pct(div(bcs.reduce((s, b) => s + (b.opens ?? 0), 0), bcs.reduce((s, b) => s + (b.sent ?? 0), 0)))}` : undefined} />
      </KpiGrid>

      <div className="grid gap-4">
        <div className="flex flex-wrap items-start gap-4">
          <Card title={`ตัวเลขของ ${p.label}`} className="min-w-0 flex-[2_1_480px]">
            <p className="mb-3 text-sm text-muted">ดูได้ที่ LINE Official Account Manager → วิเคราะห์ → เพื่อน · ช่องแยกช่องทางกรอกเท่าที่รู้ (เช่น ใช้ลิงก์แอดเพื่อนคนละลิงก์ต่อแคมเปญ)</p>
            <form action={saveLineMonthAction}>
              <input type="hidden" name="month" value={p.month} />
              <fieldset disabled={!edit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {FIELDS.map(([k, label, hint]) => (
                  <div key={k}><label htmlFor={k} className={labelCls}>{label}</label>
                    <input id={k} name={k} inputMode="numeric" defaultValue={(cur as Record<string, unknown> | null)?.[k] as string ?? ""} className={input} />
                    {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>
                ))}
                <div className="sm:col-span-2 lg:col-span-3"><label htmlFor="notes" className={labelCls}>หมายเหตุ</label><input id="notes" name="notes" defaultValue={cur?.notes} className={input} /></div>
                {edit && <div><button className={btn}>บันทึก</button></div>}
              </fieldset>
            </form>
          </Card>
          <Card title="ที่มาของเพื่อนใหม่" className="min-w-0 flex-[1_1_280px]">
            {sources.length ? <Bars items={sources} label="ที่มาของเพื่อนใหม่" /> : <p className="text-sm text-muted">ยังไม่ได้กรอกเพื่อนใหม่แยกตามช่องทาง</p>}
          </Card>
        </div>

        <Card title={`Broadcast ใน ${p.label}`}>
          {bcs.length ? (
            <Table head={["วันที่", "ข้อความ", "กลุ่ม", "ส่ง", "เปิดอ่าน", "คลิก", "Lead", ""]} right={[3, 4, 5, 6]} min={900}>
              {bcs.map((b) => (
                <tr key={b.id}>
                  <td className="whitespace-nowrap">{thDate(b.sent_at)}</td><td className="font-semibold">{b.title}{b.notes && <div className="text-xs font-normal text-muted">{b.notes}</div>}</td><td>{b.segment || "-"}</td>
                  {edit ? <>
                    {([["sent", "จำนวนส่ง"], ["opens", "เปิดอ่าน"], ["clicks", "คลิก"], ["leads", "Lead"]] as const).map(([k, lb]) => (
                      <td key={k} className="text-right"><input form={`bc${b.id}`} name={k} aria-label={`${lb} ของ ${b.title}`} inputMode="numeric" defaultValue={b[k] ?? ""} className="h-11 w-20 rounded-md border border-line px-2 text-right tabular-nums" /></td>
                    ))}
                    <td className="whitespace-nowrap">
                      <form id={`bc${b.id}`} action={updateBroadcastAction} className="inline">
                        <input type="hidden" name="id" value={b.id} /><input type="hidden" name="m" value={p.month} />
                        <button className="h-11 rounded-md border border-line px-3 text-sm font-semibold hover:bg-canvas">บันทึกผล</button>
                      </form>
                      {u.role === "admin" && <form action={deleteBroadcastAction} className="inline"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="m" value={p.month} /><button className="h-11 px-3 text-sm font-semibold text-red-700" aria-label={`ลบ ${b.title}`}>ลบ</button></form>}
                    </td>
                  </> : <>
                    <td className="text-right tabular-nums">{num(b.sent)}</td><td className="text-right tabular-nums">{num(b.opens)}</td><td className="text-right tabular-nums">{num(b.clicks)}</td><td className="text-right tabular-nums">{num(b.leads)}</td><td />
                  </>}
                </tr>
              ))}
            </Table>
          ) : <p className="text-sm text-muted">ยังไม่มีบันทึก Broadcast ในเดือนนี้</p>}
          {edit && <details className="mt-4 rounded-md border border-line p-3"><summary className="cursor-pointer font-semibold">+ บันทึก Broadcast</summary><div className="mt-3"><BroadcastForm returnTo={`/line-oa?m=${p.month}`} /></div></details>}
          <p className="mt-3 text-xs text-muted">ส่งข้อความจริงจาก CHOCO CRM หรือ LINE OA Manager แล้วมาบันทึกผลที่นี่ (ดูยอดเปิดอ่าน/คลิกได้ในหน้าสถิติข้อความ)</p>
        </Card>

        {hist.length > 0 && (
          <Card title="ย้อนหลัง">
            <Table head={["เดือน", "เพื่อนทั้งหมด", "เพื่อนใหม่", "บล็อก", "Google", "FB Ads", "FB Page", "หน้าร้าน"]} right={[1, 2, 3, 4, 5, 6, 7]}>
              {hist.map((h) => <tr key={h.month}><td>{thMonth(h.month)}</td>{[h.friends_total, h.new_friends, h.blocked, h.new_google, h.new_fb_ads, h.new_fb_page, h.new_store].map((v, i) => <td key={i} className="text-right tabular-nums">{num(v)}</td>)}</tr>)}
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}

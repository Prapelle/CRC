import { CHANNELS, LOST_REASONS } from "@/lib/labels";
import { STAGES, type Project } from "@/lib/projects";
import { input, labelCls } from "./ui";

export function ProjectFields({ p }: { p?: Partial<Project> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div><label htmlFor="name" className={labelCls}>ชื่อโปรเจกต์ *</label><input id="name" name="name" required defaultValue={p?.name} placeholder="เช่น โกดังสินค้า หนองกี่" className={input} /></div>
      <div><label htmlFor="location" className={labelCls}>สถานที่ / ไซต์งาน</label><input id="location" name="location" defaultValue={p?.location} className={input} /></div>
      <div><label htmlFor="stage" className={labelCls}>ขั้น</label>
        <select id="stage" name="stage" defaultValue={p?.stage ?? "info"} className={input}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label htmlFor="value_est" className={labelCls}>มูลค่าโปรเจกต์ (ประมาณ บาท)</label><input id="value_est" name="value_est" inputMode="decimal" defaultValue={p?.value_est ?? ""} className={input} /></div>
      <div><label htmlFor="channel" className={labelCls}>ได้งานมาจาก</label>
        <select id="channel" name="channel" defaultValue={p?.channel ?? ""} className={input}><option value="">ไม่ระบุ</option>{CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label htmlFor="staff" className={labelCls}>ผู้ดูแล</label><input id="staff" name="staff" defaultValue={p?.staff} className={input} /></div>
      <div><label htmlFor="lost_reason" className={labelCls}>เหตุผลที่ไม่ได้งาน</label>
        <select id="lost_reason" name="lost_reason" defaultValue={p?.lost_reason ?? ""} className={input}><option value="">-</option>{LOST_REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>
      <div className="sm:col-span-2"><label htmlFor="notes" className={labelCls}>หมายเหตุ</label><input id="notes" name="notes" defaultValue={p?.notes} className={input} /></div>
    </div>
  );
}

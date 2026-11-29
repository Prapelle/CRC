"use client";
import { Tooltip } from "antd";
import { thDayMonth } from "@/lib/thdate";

/** กราฟแท่งรายวัน (เบา ไม่ต้องใช้ไลบรารีกราฟ) */
export function DailyChart({ data, unit = "", extraLabel }: { data: { date: string; value: number; extra?: number }[]; unit?: string; extraLabel?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const fmt = (n: number) => `${unit}${Math.round(n).toLocaleString("en-US")}`;
  return (
    <div>
      <div role="img" aria-label={`กราฟรายวัน ${data.length} วัน สูงสุด ${fmt(max)}`} style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 170, overflowX: "auto" }}>
        {data.map((d) => (
          <Tooltip key={d.date} title={`${thDayMonth(d.date)} · ${fmt(d.value)}${d.extra !== undefined && extraLabel ? ` · ${d.extra.toLocaleString("en-US")} ${extraLabel}` : ""}`}>
            <div style={{ flex: "1 0 10px", height: `${Math.max(2, (d.value / max) * 160)}px`, background: "#1EA7E1", borderRadius: "3px 3px 0 0" }} />
          </Tooltip>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#5F6266", marginTop: 4 }}>
        <span>{thDayMonth(data[0].date)}</span><span>สูงสุด {fmt(max)}</span><span>{thDayMonth(data[data.length - 1].date)}</span>
      </div>
    </div>
  );
}

import { all } from "./db";

/**
 * ยอดซื้อที่บันทึกในระบบช่วงนี้ = คำขอราคาที่ "ซื้อแล้ว" + รอบส่งโปรเจกต์ที่ "ส่งแล้ว"
 * ซื้อซ้ำ = ผู้ซื้อในช่วงนี้ที่เคยซื้อมาก่อนวันเริ่มช่วง (ซื้อครั้งแรกก่อน from)
 */
export async function purchasesBetween(from: string, to: string) {
  const rows = await all<{ src: string; customer_id: number; amount: number | null; first_purchase: string; line_name: string }>(`
    SELECT 'lead' AS src, l.customer_id, l.won_amount AS amount, c.first_purchase, c.line_name FROM leads l JOIN customers c ON c.id = l.customer_id
      WHERE l.status = 'won' AND l.closed_at >= ? AND l.closed_at <= ?
    UNION ALL
    SELECT 'round', p.customer_id, r.amount, c.first_purchase, c.line_name FROM project_rounds r JOIN projects p ON p.id = r.project_id JOIN customers c ON c.id = p.customer_id
      WHERE r.status = 'delivered' AND r.delivered_at >= ? AND r.delivered_at <= ?`, from, to, from, to);
  const sum = (xs: typeof rows) => xs.reduce((s, r) => s + (r.amount ?? 0), 0);
  const buyers = new Map<number, { first: string; line: boolean }>();
  for (const r of rows) buyers.set(r.customer_id, { first: r.first_purchase, line: !!r.line_name });
  const repeat = [...buyers.values()].filter((b) => b.first && b.first < from).length;
  return {
    total: sum(rows), count: rows.length,
    fromLeads: sum(rows.filter((r) => r.src === "lead")), fromRounds: sum(rows.filter((r) => r.src === "round")),
    fromLine: sum(rows.filter((r) => r.line_name)),
    buyers: buyers.size, repeatBuyers: repeat,
  };
}

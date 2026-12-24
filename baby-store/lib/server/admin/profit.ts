import { db, parseJson } from '../db'
import { costMap, costParts, unitCost } from '../costs'
import type { Range } from './stats'

/**
 * الربح = ما دفعه العميل بلا رسوم التوصيل، ناقص المسترد، ناقص سعر شراء القطع (والهدية المجانية منها).
 * سعر الشراء يُثبت مع الطلب، وطلب بلا سعر مثبت يُحسب بسعر الشراء الحالي.
 */
export async function profitStats(r: Range) {
  const d = db()
  const orders = await d
    .prepare(
      `SELECT o.id, o.total, o.shipping_fee, o.payment_status, COALESCE((SELECT SUM(amount) FROM refunds x WHERE x.order_id=o.id),0) refunded
       FROM orders o WHERE o.status<>'cancelled' AND o.created_at BETWEEN ? AND ?`,
    )
    .all<{ id: number; total: number; shipping_fee: number; payment_status: string; refunded: number }>(r.fromSql, r.toSql)
  const rows = await d
    .prepare(
      `SELECT i.id, i.order_id, i.name, i.sku, i.qty, i.unit_cost, i.components, i.product_type, i.product_id FROM order_items i JOIN orders o ON o.id=i.order_id
       WHERE o.status<>'cancelled' AND o.created_at BETWEEN ? AND ?`,
    )
    .all<{ id: number; order_id: number; name: string; sku: string; qty: number; unit_cost: number | null; components: string; product_type: string; product_id: number | null }>(r.fromSql, r.toSql)
  const items = rows.map((i) => ({ ...i, components: parseJson<{ sku: string; qty: number }[]>(i.components, []) }))
  const costs = await costMap(items.filter((i) => i.unit_cost == null).flatMap((i) => costParts(i).map((c) => c.sku)))
  // القطع الراجعة للمخزون لم تُصرف. التالفة تبقى تكلفة
  const back = new Map<number, number>()
  const returns = await d
    .prepare('SELECT t.items FROM order_returns t JOIN orders o ON o.id=t.order_id WHERE t.restocked=1 AND o.created_at BETWEEN ? AND ?')
    .all<{ items: string }>(r.fromSql, r.toSql)
  for (const t of returns) for (const i of parseJson<{ orderItemId: number; qty: number }[]>(t.items, [])) back.set(i.orderItemId, (back.get(i.orderItemId) || 0) + i.qty)

  const byOrder = new Map<number, typeof items>()
  for (const i of items) byOrder.set(i.order_id, [...(byOrder.get(i.order_id) || []), i])
  const paid = { orders: 0, sales: 0, cost: 0, profit: 0 }
  const expected = { orders: 0, profit: 0 }
  const missing = new Map<string, { id: number | null; name: string }>()
  let uncounted = 0
  for (const o of orders) {
    const list = byOrder.get(o.id)
    if (!list) continue
    let cost = 0
    let known = true
    for (const i of list) {
      // هدية مفاجأة بلا منتج محدد لا يُعرف سعرها
      const unit = i.unit_cost ?? (i.product_type === 'gift' && !i.product_id ? 0 : unitCost(i, costs))
      if (unit != null) cost += unit * (i.qty - (back.get(i.id) || 0))
      else {
        known = false
        for (const c of costParts(i)) {
          const e = costs.get(c.sku)
          if (e?.cost == null) missing.set(e ? `p${e.productId}` : c.sku, { id: e?.productId ?? null, name: e?.name ?? i.name })
        }
      }
    }
    if (!known) {
      uncounted++
      continue
    }
    const sales = o.payment_status === 'refunded' ? 0 : o.total - o.shipping_fee - o.refunded
    if (['paid', 'partially_refunded', 'refunded'].includes(o.payment_status)) {
      paid.orders++
      paid.sales += sales
      paid.cost += cost
      paid.profit += sales - cost
    } else {
      expected.orders++
      expected.profit += sales - cost
    }
  }
  return { paid, expected, uncounted, missing: [...missing.values()] }
}

export type ProfitStats = Awaited<ReturnType<typeof profitStats>>

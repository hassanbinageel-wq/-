import { db } from './db'
import { getSetting } from './settings'

/** مشتريات عميل: كل طلباته عدا الملغي، بعد طرح ما استُرد منها. id هو تعبير SQL لرقم العميل */
export const spentSql = (id: string) =>
  `(SELECT COALESCE(SUM(o.total - (SELECT COALESCE(SUM(r.amount),0) FROM refunds r WHERE r.order_id=o.id)),0) FROM orders o WHERE o.customer_id=${id} AND o.status<>'cancelled')`

/** حد «عميل مميز»، أو null إن كان متوقفاً */
export async function vipThreshold(): Promise<number | null> {
  const v = await getSetting('vip')
  return v.enabled && v.threshold > 0 ? v.threshold : null
}

export async function customerSpending(id: number): Promise<{ spent: number; paid: number; remaining: number; orders: number }> {
  const r = (await db()
    .prepare(
      `SELECT ${spentSql('c.id')} spent,
        (SELECT COALESCE(SUM(p.amount),0) FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.customer_id=c.id AND o.status<>'cancelled') received,
        (SELECT COALESCE(SUM(r.amount),0) FROM refunds r JOIN orders o ON o.id=r.order_id WHERE o.customer_id=c.id AND o.status<>'cancelled') refunded,
        (SELECT COUNT(*) FROM orders o WHERE o.customer_id=c.id AND o.status<>'cancelled') orders
       FROM customers c WHERE c.id=?`,
    )
    .get<{ spent: number; received: number; refunded: number; orders: number }>(id)) || { spent: 0, received: 0, refunded: 0, orders: 0 }
  const paid = Math.max(0, r.received - r.refunded)
  return { spent: r.spent, paid, remaining: Math.max(0, r.spent - paid), orders: r.orders }
}

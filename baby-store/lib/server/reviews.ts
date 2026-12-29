import { db } from './db'
import { ApiError } from './errors'
import { getOrderByToken } from './orders'

export type Review = { id: number; name: string; city: string | null; rating: number; body: string; created_at: string }
export type AdminReview = Review & { status: 'pending' | 'approved' | 'hidden'; product_id: number; product: string; slug: string; order_id: number; order_number: string }

/** الآراء المعتمدة فقط */
export async function productReviews(productId: number, limit = 30) {
  const d = db()
  const sum = (await d.prepare("SELECT COUNT(*) n, COALESCE(AVG(rating),0) avg FROM reviews WHERE product_id=? AND status='approved'").get<{ n: number; avg: number }>(productId))!
  const items = sum.n ? await d.prepare("SELECT id, name, city, rating, body, created_at FROM reviews WHERE product_id=? AND status='approved' ORDER BY id DESC LIMIT ?").all<Review>(productId, limit) : []
  return { count: sum.n, average: Math.round(Number(sum.avg) * 10) / 10, items }
}

/** منتجات الطلب المكتمل التي يمكن تقييمها، مع ما كتبه العميل سابقاً */
export async function reviewable(orderId: number) {
  return db()
    .prepare(
      `SELECT DISTINCT ON (i.product_id) i.product_id id, p.name, r.rating, r.body, r.status FROM order_items i
       JOIN products p ON p.id=i.product_id JOIN orders o ON o.id=i.order_id AND o.status='completed'
       LEFT JOIN reviews r ON r.order_id=i.order_id AND r.product_id=i.product_id
       WHERE i.order_id=? AND i.product_type<>'gift' ORDER BY i.product_id`,
    )
    .all<{ id: number; name: string; rating: number | null; body: string | null; status: string | null }>(orderId)
}

export async function addReview(token: string, v: { productId: number; rating: number; body: string }) {
  const o = await getOrderByToken(token)
  if (!o) throw new ApiError(404, 'الطلب غير موجود')
  const item = (await reviewable(o.id)).find((x) => x.id === v.productId)
  if (!item) throw new ApiError(400, 'يمكنك كتابة رأيك بعد اكتمال الطلب')
  if (item.rating) throw new ApiError(400, 'وصلنا رأيك في هذا المنتج سابقاً')
  const d = db()
  // صاحب الطلب يظهر باسمه الأول فقط
  const name = (o.customer_name || '').trim().split(/\s+/)[0] || 'عميل'
  const r = await d
    .prepare('INSERT INTO reviews(product_id,order_id,name,city,rating,body) VALUES(?,?,?,?,?,?) ON CONFLICT(order_id,product_id) DO NOTHING RETURNING id')
    .get<{ id: number }>(v.productId, o.id, name, o.customer_city || null, v.rating, v.body.trim())
  if (!r) return
  await d.prepare("INSERT INTO notifications(type,title,body,link,permission) VALUES('review','رأي جديد بانتظار موافقتك',?,'/admin/followup?tab=reviews','orders')").run(`${item.name}: ${v.rating} من 5`)
}

export async function listReviews(): Promise<AdminReview[]> {
  return db()
    .prepare(
      `SELECT r.*, p.name product, p.slug, o.number order_number FROM reviews r JOIN products p ON p.id=r.product_id JOIN orders o ON o.id=r.order_id
       ORDER BY (r.status='pending') DESC, r.id DESC LIMIT 300`,
    )
    .all<AdminReview>()
}

export const pendingReviews = async () => (await db().prepare("SELECT COUNT(*) n FROM reviews WHERE status='pending'").get<{ n: number }>())!.n

export async function setReviewStatus(id: number, status: 'approved' | 'hidden') {
  const r = await db().prepare('UPDATE reviews SET status=? WHERE id=? RETURNING id').get<{ id: number }>(status, id)
  if (!r) throw new ApiError(404, 'الرأي غير موجود')
}

export const deleteReview = async (id: number) => {
  await db().prepare('DELETE FROM reviews WHERE id=?').run(id)
}

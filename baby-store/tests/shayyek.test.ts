// اختبارات ربط «شيّك»: متى يُرسل، وشكل البيانات، والإعادة عند الفشل، وسرية المفتاح
import { test, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

process.env.PGLITE_DIR = 'memory://'
process.env.SITE_URL = 'https://zuhr.test'
delete process.env.SHAYYEK_API_KEY

type M = {
  db: typeof import('../lib/server/db')
  products: typeof import('../lib/server/products')
  orders: typeof import('../lib/server/orders')
  del: typeof import('../lib/server/deletion')
  sh: typeof import('../lib/server/shayyek')
  settings: typeof import('../lib/server/settings')
  inv: typeof import('../lib/server/inventory')
  backup: typeof import('../lib/server/backup')
}
let m: M
const KEY = 'sk_test_ABC123456'
const actor = { id: 1, name: 'المالك' }
let productId = 0
let n = 0
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let calls: { url: string; init: RequestInit; body: any }[] = []
let reply: () => Response = () => new Response('{"ok":true}', { status: 200 })
const d = () => m.db.db()
const rows = () => d().prepare('SELECT * FROM webhook_deliveries ORDER BY id').all<Record<string, never> & { id: number; status: string; attempts: number; next_attempt_at: string; last_attempt_at: string; http_status: number; result: string; payload: string }>()

before(async () => {
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init, body: JSON.parse(String(init.body)) })
    return reply()
  }) as typeof fetch
  m = {
    db: await import('../lib/server/db'), products: await import('../lib/server/products'), orders: await import('../lib/server/orders'), del: await import('../lib/server/deletion'),
    sh: await import('../lib/server/shayyek'), settings: await import('../lib/server/settings'), inv: await import('../lib/server/inventory'), backup: await import('../lib/server/backup'),
  }
  await (await import('../lib/server/appearance')).ensureAppearance()
  productId = await m.products.saveProduct({ type: 'simple', name: 'عطر ورد', status: 'published', price: 8700, trackStock: true, stock: 99 }, actor)
  await d().prepare("INSERT INTO shipping_zones(name,country,cities,fee,free_shipping_eligible) VALUES('صنعاء','اليمن','[\"صنعاء\"]',1550,1)").run()
})
beforeEach(async () => {
  calls = []
  reply = () => new Response('{"ok":true}', { status: 200 })
  await d().prepare('DELETE FROM webhook_deliveries').run()
})

async function order() {
  const base = {
    idempotencyKey: `shk-key-${Date.now()}-${++n}-abcdef`,
    lines: [{ key: `k${n}`, productId, variantId: null, qty: 2, bundle: [], personalization: null }],
    fulfillment: 'delivery' as const,
    customer: { name: 'سارة أحمد', phoneCode: '967', phone: `77560${String(1000 + n)}`, country: 'اليمن', city: 'صنعاء', area: 'حدة', address: 'شارع حدة بجوار المسجد', notes: 'ملاحظة خاصة' },
    expectedTotal: 0,
  }
  base.expectedTotal = (await m.orders.quoteForOrder(base, null)).total
  return { id: (await m.orders.createOrder(base, { ipHash: 'x' })).id, phone: base.customer.phone }
}

test('بلا مفتاح لا يُحفظ شيء ولا يُرسل، والطلب يعمل', async () => {
  await order()
  assert.equal((await rows()).length, 0)
  assert.equal(await m.sh.deliverDue(), 0)
})

test('المفتاح يُحفظ مشفّراً ولا يدخل النسخ الاحتياطية، ومتغير البيئة له الأولوية', async () => {
  await assert.rejects(() => m.sh.saveKey('ab cd ef gh ij'), (e: Error) => /غير صالح/.test(e.message))
  await m.sh.saveKey(`  ${KEY}\n`)
  assert.equal(await m.sh.keySource(), 'panel')
  assert.ok(!JSON.stringify(await d().prepare('SELECT * FROM meta').all()).includes(KEY))
  const zlib = await import('node:zlib')
  const backup = zlib.gunzipSync(await m.backup.exportData()).toString()
  assert.ok(!backup.includes('shayyek_api_key'))
  process.env.SHAYYEK_API_KEY = 'env-key-12345'
  assert.equal(await m.sh.keySource(), 'env')
  await m.sh.sendTest()
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, 'Bearer env-key-12345')
  delete process.env.SHAYYEK_API_KEY
})

test('طلب جديد: الشكل المطلوب بالضبط دون بيانات شخصية', async () => {
  const { id, phone } = await order()
  assert.equal(calls.length, 0, 'لا إرسال داخل معاملة الطلب')
  assert.equal(await m.sh.deliverDue(), 1)
  const { url, init, body } = calls[0]
  assert.equal(url, 'https://shayyek.sa/webhooks/store')
  assert.equal(init.method, 'POST')
  assert.deepEqual(init.headers, { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` })
  const o = (await m.orders.getOrder(id))!
  assert.match(body.event_id, /^[0-9a-f-]{36}$/)
  assert.match(body.occurred_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
  assert.match(body.order.created_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
  assert.deepEqual(body, {
    event: 'order.created', event_id: body.event_id, occurred_at: body.occurred_at,
    order: {
      id: String(id), number: o.number, status: 'payment_pending', total: 189.5, currency: 'SAR', subtotal: 174, discount: 0, shipping: 15.5, tax: 0, coupon: null, created_at: body.order.created_at,
      items: [{ product_id: String(productId), name: 'عطر ورد', quantity: 2, price: 87 }],
    },
  })
  for (const x of ['سارة', phone, 'حدة', 'صنعاء', 'ملاحظة']) assert.ok(!JSON.stringify(body).includes(x), x)
  assert.equal((await rows())[0].status, 'sent')
  assert.equal(await m.sh.deliverDue(), 0, 'لا يُرسل مرتين')
})

test('تغيّر الحالة والحذف والإلغاء التلقائي تُرسل، وبدون تغيير فعلي لا يُرسل', async () => {
  const { id } = await order()
  await m.orders.updatePaymentStatus(id, 'under_review', actor)
  await m.orders.updateOrderStatus(id, 'confirmed', actor)
  await m.orders.updateOrderStatus(id, 'confirmed', actor)
  await m.orders.updateOrderStatus(id, 'shipped', actor)
  await m.del.deleteOrders([id], actor)
  const b = await order()
  await m.orders.cancelOrder(b.id, actor, 'سبب')
  const c = await order()
  const s = await m.settings.getSetting('checkout')
  await m.settings.setSetting('checkout', { ...s, autoCancelAfterExpiryHours: 1 })
  m.settings.clearSettingsCache()
  await d().prepare("UPDATE orders SET stock_state='released', reservation_released_at='2020-01-01 00:00:00' WHERE id=?").run(c.id)
  await m.inv.releaseExpiredReservations()
  await m.settings.setSetting('checkout', s)
  m.settings.clearSettingsCache()
  await m.sh.deliverDue()
  const seen = (id: number) => calls.filter((x) => x.body.order.id === String(id)).map((x) => `${x.body.event}:${x.body.order.status}`)
  assert.deepEqual(seen(id), ['order.created:payment_pending', 'order.updated:under_review', 'order.updated:in_progress', 'order.updated:shipped', 'order.deleted:shipped'])
  assert.equal(calls.find((x) => x.body.event === 'order.deleted')!.body.order.items.length, 1)
  assert.deepEqual(seen(b.id), ['order.created:payment_pending', 'order.updated:canceled'])
  assert.deepEqual(seen(c.id), ['order.created:payment_pending', 'order.updated:canceled'])
})

test('تحويل الحالات', () => {
  const f = m.sh.mapStatus
  assert.equal(f('pending', 'partially_paid'), 'payment_pending')
  assert.equal(f('pending', 'needs_review'), 'under_review')
  assert.equal(f('pending', 'paid'), 'under_review')
  assert.equal(f('preparing', 'paid'), 'in_progress')
  assert.equal(f('completed', 'paid'), 'completed')
  assert.equal(f('cancelled', 'paid'), 'canceled')
  assert.equal(f('cancelled', 'refunded'), 'refunded')
  assert.equal(f('completed', 'partially_refunded'), 'completed')
})

test('الفشل: إعادة بنفس event_id بفواصل متزايدة حتى 24 ساعة، والترتيب محفوظ', async () => {
  reply = () => new Response(`bad ${KEY}`, { status: 503 })
  const { id } = await order()
  await m.orders.updateOrderStatus(id, 'confirmed', actor)
  assert.equal(await m.sh.deliverDue(), 1, 'التحديث ينتظر حدث الإنشاء')
  const gaps: number[] = []
  let r = (await rows())[0]
  for (let i = 0; i < 40 && r.status === 'pending'; i++) {
    const gap = Math.round((Date.parse(r.next_attempt_at + 'Z') - Date.parse(r.last_attempt_at + 'Z')) / 60000)
    gaps.push(gap)
    assert.equal(await m.sh.deliverDue(), 0, 'لا إعادة قبل الموعد')
    // تقديم الساعة: نُرجع كل الأوقات للخلف
    await d().prepare('UPDATE webhook_deliveries SET first_attempt_at=datetime(first_attempt_at, ?), next_attempt_at=datetime(next_attempt_at, ?) WHERE id=?').run(`-${gap} minutes`, `-${gap + 1} minutes`, r.id)
    await m.sh.deliverDue()
    r = (await rows())[0]
  }
  assert.deepEqual(gaps.slice(0, 5), [1, 5, 30, 120, 120])
  assert.equal(r.status, 'failed')
  const hours = gaps.reduce((a, b) => a + b, 0) / 60
  assert.ok(hours > 21 && hours <= 24, String(hours))
  assert.ok(!r.result.includes(KEY), 'المفتاح لا يظهر في السجل')
  const first = calls.filter((x) => x.body.event === 'order.created')
  assert.equal(new Set(first.map((x) => x.body.event_id)).size, 1)
  assert.ok(calls.some((x) => x.body.event === 'order.updated'), 'بعد انتهاء الأول يُرسل التالي')
})

test('انقطاع الشبكة يُعاد، وحفظ مفتاح جديد يعيد المحاولة فوراً، والإيقاف يلغي المنتظر', async () => {
  reply = () => { throw new TypeError('fetch failed') }
  await order()
  await m.sh.deliverDue()
  assert.deepEqual([(await rows())[0].status, (await rows())[0].http_status], ['pending', null])
  reply = () => new Response(null, { status: 204 })
  await m.sh.saveKey(KEY)
  assert.equal(await m.sh.deliverDue(), 1)
  assert.equal((await rows())[0].status, 'sent')
  await order()
  await m.sh.removeKey()
  assert.equal((await rows())[1].status, 'failed')
  await assert.rejects(() => m.sh.sendTest(), (e: Error) => /المفتاح/.test(e.message))
})

test('الإرسال المتزامن لا يكرر الحدث، والسجل 20 صفاً', async () => {
  await m.sh.saveKey(KEY)
  await order()
  await Promise.all([m.sh.deliverDue(), m.sh.deliverDue(), m.sh.deliverDue()])
  assert.equal(calls.length, 1)
  for (let i = 0; i < 22; i++) await m.sh.sendTest()
  const log = await m.sh.recentDeliveries()
  assert.equal(log.length, 20)
  reply = () => new Response('{"error":{"code":"x","message":"مفتاح خاطئ"}}', { status: 401 })
  assert.deepEqual(await m.sh.sendTest(), { ok: false, status: 401, result: 'مفتاح خاطئ' })
  assert.ok(!('payload' in log[0]))
})

// ===== المنتجات =====
const events = () => calls.filter((c) => c.body.product).map((c) => c.body)

test('المنتجات: تُرسل مرة واحدة، ثم ما تغيّر فقط، ثم الإخفاء والحذف', async () => {
  const a = { id: 1, name: 'المالك' }
  await m.sh.saveKey(KEY)
  const draft = await m.products.saveProduct({ type: 'simple', name: 'مسودة', status: 'draft', price: 1000, trackStock: true, stock: 5 }, a)
  const id = await m.products.saveProduct({ type: 'simple', name: 'عطر العود', status: 'published', price: 12050, trackStock: true, stock: 3 }, a)
  await m.sh.deliverQuietly()
  const first = events().find((e) => e.product.id === String(id))!
  assert.equal(first.event, 'product.created')
  assert.match(first.event_id, /^[0-9a-f-]{36}$/)
  assert.deepEqual(first.product, {
    id: String(id), name: 'عطر العود', url: `https://zuhr.test/product/${encodeURIComponent('عطر-العود')}`, image_url: null, price: 120.5, currency: 'SAR', quantity: 3, in_stock: true, status: 'active',
  })
  assert.ok(!events().some((e) => e.product.id === String(draft)), 'المسودة لا تُرسل')
  assert.ok((await m.sh.productSync()).synced >= 2)
  assert.equal((await m.sh.recentDeliveries()).length, 0, 'المنتجات لا تزاحم سجل الطلبات')

  calls = []
  await m.sh.deliverQuietly()
  assert.equal(calls.length, 0, 'لا تغيير فلا إرسال')

  await m.inv.setStock({ productId: id, variantId: null, value: 0, reason: 'manual', actor: a })
  await m.sh.deliverQuietly()
  assert.deepEqual(events().map((e) => [e.event, e.product.id, e.product.quantity, e.product.in_stock]), [['product.updated', String(id), 0, false]])

  calls = []
  await m.products.bulkUpdateProducts([id], { status: 'draft' })
  await m.sh.deliverQuietly()
  assert.deepEqual(events().map((e) => e.product), [{ id: String(id), in_stock: false, status: 'hidden' }])

  calls = []
  await d().prepare('DELETE FROM products WHERE id=?').run(id)
  await m.sh.deliverQuietly()
  assert.deepEqual(events().map((e) => [e.event, e.product.id]), [['product.deleted', String(id)]])
  calls = []
  await m.sh.deliverQuietly()
  assert.equal(calls.length, 0)
})

test('طلب جديد يرسل كمية المنتج الجديدة، والطلب قبل المنتج', async () => {
  await m.sh.deliverQuietly()
  calls = []
  await order()
  await m.sh.deliverQuietly()
  assert.deepEqual(calls.map((c) => c.body.event), ['order.created', 'product.updated'])
  assert.match(calls[0].body.order.number, /^\d{5,}$/, 'رقم الطلب أرقام فقط')
})

test('تعذر الإرسال: أحدث حالة للمنتج فقط تنتظر، وبعد الفشل النهائي يُعاد إرساله', async () => {
  const a = { id: 1, name: 'المالك' }
  await m.sh.deliverQuietly()
  reply = () => new Response('x', { status: 500 })
  const set = (value: number) => m.inv.setStock({ productId, variantId: null, value, reason: 'manual', actor: a })
  await set(50); await m.sh.syncProducts()
  await set(51); await m.sh.syncProducts()
  assert.equal((await rows()).filter((r) => r.status === 'pending').length, 1)
  await m.sh.deliverDue()
  await set(52); await m.sh.deliverQuietly()
  assert.equal((await m.sh.productSync()).pending, 1)
  assert.equal((await m.sh.productSync()).problem!.http_status, 500)
  await d().prepare("UPDATE webhook_deliveries SET first_attempt_at=datetime('now','-24 hours'), next_attempt_at=datetime('now','-1 minutes') WHERE status='pending' AND attempts>0").run()
  await m.sh.deliverDue()
  reply = () => new Response('{}', { status: 200 })
  calls = []
  await d().prepare("UPDATE webhook_deliveries SET next_attempt_at=datetime('now','-1 minutes') WHERE status='pending'").run()
  await m.sh.deliverQuietly()
  assert.equal(events().at(-1)!.product.quantity, 52)
  assert.equal((await m.sh.productSync()).pending, 0)
})

test('إيقاف الربط ينسى المنتجات، وإعادة الإرسال تحتاج مفتاحاً', async () => {
  await m.sh.removeKey()
  await assert.rejects(() => m.sh.resendProducts(), (e: Error) => /المفتاح/.test(e.message))
  assert.equal(await m.sh.syncProducts(), 0)
  await m.sh.saveKey(KEY)
  const n = await m.sh.syncProducts()
  assert.ok(n > 0)
  assert.equal(await m.sh.resendProducts(), n)
})

test('رمز رابط الحملة: ساري أو منتهٍ أو غير موجود', async () => {
  const { couponState } = await import('../lib/server/pricing')
  await d().prepare("INSERT INTO coupons(code,type,value,ends_at) VALUES('REEL18','percent',1000,NULL),('OLD1','percent',1000,'2020-01-01 00:00:00')").run()
  assert.equal((await couponState('reel18')).problem, null)
  assert.match((await couponState('OLD1')).problem!, /انتهت/)
  assert.match((await couponState('NOPE')).problem!, /غير صحيح/)
})

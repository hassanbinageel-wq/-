// اختبارات حذف الطلبات والعملاء بكلمة سر، وعدّاد الزيارات
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

process.env.PGLITE_DIR = 'memory://'

type M = {
  db: typeof import('../lib/server/db')
  products: typeof import('../lib/server/products')
  orders: typeof import('../lib/server/orders')
  accounts: typeof import('../lib/server/customer-auth')
  security: typeof import('../lib/server/security')
  del: typeof import('../lib/server/deletion')
  visits: typeof import('../lib/server/visits')
  settings: typeof import('../lib/server/settings')
}
let m: M
const actor = { id: 1, name: 'المالك' }
let productId = 0
let n = 0
const num = async (sql: string, ...a: unknown[]) => Number((await m.db.db().prepare(sql).get<{ n: number }>(...a))!.n)
const stock = () => num('SELECT stock n FROM products WHERE id=?', productId)
const msg = (re: RegExp) => (e: { message?: string }) => re.test(e.message || '')

before(async () => {
  m = {
    db: await import('../lib/server/db'),
    products: await import('../lib/server/products'),
    orders: await import('../lib/server/orders'),
    accounts: await import('../lib/server/customer-auth'),
    security: await import('../lib/server/security'),
    del: await import('../lib/server/deletion'),
    visits: await import('../lib/server/visits'),
    settings: await import('../lib/server/settings'),
  }
  await (await import('../lib/server/appearance')).ensureAppearance()
  await m.db.db().prepare("INSERT INTO admin_users(id,username,name,password_hash,permissions) VALUES(1,'owner','المالك',?,'[\"owner\"]')").run(m.security.hashPassword('Account12345'))
  productId = await m.products.saveProduct({ type: 'simple', name: 'عطر', status: 'published', price: 10000, trackStock: true, stock: 20 }, actor)
  await m.db.db().prepare("INSERT INTO shipping_zones(name,country,cities,fee,free_shipping_eligible) VALUES('صنعاء','اليمن','[\"صنعاء\"]',1500,1)").run()
})

async function order(phone: string, qty = 2) {
  const base = {
    idempotencyKey: `del-key-${Date.now()}-${++n}-abcdef`,
    lines: [{ key: `k${n}`, productId, variantId: null, qty, bundle: [], personalization: null }],
    fulfillment: 'delivery' as const,
    customer: { name: 'سارة أحمد', phoneCode: '967', phone, country: 'اليمن', city: 'صنعاء', area: 'حدة', address: 'شارع حدة بجوار المسجد' },
    expectedTotal: 0,
  }
  base.expectedTotal = (await m.orders.quoteForOrder(base, null)).total
  return (await m.orders.createOrder(base, { ipHash: 'x' })).id
}

test('كلمة سر الحذف: لا حذف قبل تعيينها، وتعيينها بكلمة مرور الحساب، وتُقفل بعد محاولات خاطئة', async () => {
  assert.equal(await m.del.hasDeletePassword(), false)
  await assert.rejects(() => m.del.checkDeletePassword(1, 'x'), msg(/عيّن كلمة سر/))
  await assert.rejects(() => m.del.setDeletePassword(1, 'Account12345', '123'), msg(/6 أحرف/))
  await assert.rejects(() => m.del.setDeletePassword(1, 'wrong', 'del-1234'), msg(/حسابك غير صحيحة/))
  await assert.rejects(() => m.del.setDeletePassword(1, 'Account12345', 'Account12345'), msg(/مختلفة/))
  await m.del.setDeletePassword(1, 'Account12345', 'del-1234')
  assert.equal(await m.del.hasDeletePassword(), true)
  assert.equal(await num("SELECT COUNT(*) n FROM meta WHERE value LIKE '%del-1234%'"), 0)
  for (let i = 0; i < 8; i++) await m.del.checkDeletePassword(1, 'del-1234')
  for (let i = 0; i < 5; i++) await assert.rejects(() => m.del.checkDeletePassword(1, 'no'), msg(/غير صحيحة/))
  await assert.rejects(() => m.del.checkDeletePassword(1, 'del-1234'), msg(/محاولات/))
})

test('حذف طلب: يزول مع سنداته وإشعاراته، وتعود كميته مرة واحدة فقط إن لم يُشحن', async () => {
  const d = m.db.db()
  const start = await stock()
  const a = await order('775600001')
  const shipped = await order('775600001')
  await d.prepare("UPDATE orders SET status='shipped' WHERE id=?").run(shipped)
  assert.equal(await stock(), start - 4)
  const media = Number((await d.prepare("INSERT INTO media(kind,path,ext,mime) VALUES('private','x','webp','image/webp')").run()).lastInsertRowid)
  await d.prepare('INSERT INTO order_attachments(order_id,media_id) VALUES(?,?)').run(a, media)
  await d.prepare("INSERT INTO notifications(type,title,link) VALUES('order','طلب',?)").run(`/admin/orders/${a}`)

  assert.equal((await m.del.deleteOrders([a, a, 9999], actor)).length, 1)
  assert.equal(await stock(), start - 2)
  assert.equal(await num('SELECT COUNT(*) n FROM orders WHERE id=?', a), 0)
  assert.equal(await num('SELECT COUNT(*) n FROM order_items WHERE order_id=?', a), 0)
  assert.equal(await num('SELECT COUNT(*) n FROM media WHERE id=?', media), 0)
  assert.equal(await num('SELECT COUNT(*) n FROM notifications WHERE link=?', `/admin/orders/${a}`), 0)
  assert.equal(await num('SELECT COUNT(*) n FROM stock_movements WHERE order_id=?', a), 0)

  await m.del.deleteOrders([shipped], actor)
  assert.equal(await stock(), start - 2)
  assert.equal(await num('SELECT COUNT(*) n FROM customers WHERE last_order_at IS NULL'), 1)
})

test('حذف عميل: طلباته تبقى افتراضياً، وتُحذف معه عند الاختيار، ويُحذف حسابه', async () => {
  const cid = (id: number) => num('SELECT customer_id n FROM orders WHERE id=?', id)
  const keep = await order('775600002')
  await m.accounts.registerAccount({ name: 'سارة', phoneCode: '967', phone: '775600002', password: 'ward-7788', email: 'sara@gmail.com' }, '1.1.1.1')
  await m.del.deleteCustomers([await cid(keep)], false, actor)
  assert.equal(await num('SELECT COUNT(*) n FROM orders WHERE id=? AND customer_id IS NULL', keep), 1)
  assert.equal(await num("SELECT COUNT(*) n FROM customer_accounts WHERE phone='967775600002'"), 0)

  const before = await stock()
  const gone = await order('775600003')
  const r = await m.del.deleteCustomers([await cid(gone)], true, actor)
  assert.equal(r.orders.length, 1)
  assert.equal(await num('SELECT COUNT(*) n FROM orders WHERE id=?', gone), 0)
  assert.equal(await stock(), before)
})

test('حذف طلب لمنتج محذوف لا يتعطل', async () => {
  const id = await order('775600004')
  await m.db.db().prepare('UPDATE order_stock_lines SET product_id=99999 WHERE order_id=?').run(id)
  assert.equal((await m.del.deleteOrders([id], actor)).length, 1)
})

test('عدّاد الزيارات: الزائر يُحسب مرة في اليوم، والروبوتات لا تُحسب', async () => {
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1'
  const v = (visitor: string | null, u = ua, ip = '1.1.1.1') => m.visits.recordVisit({ visitor, ip, ua: u })
  await v('a'.repeat(24)); await v('a'.repeat(24)); await v('b'.repeat(24)); await v(null); await v(null)
  assert.equal(await v('c'.repeat(24), 'Googlebot/2.1'), false)
  assert.equal(await v(null, ''), false)
  await m.db.db().prepare("INSERT INTO visits(day,visitor,views,last_at) VALUES('2020-01-01',?,7,'2020-01-01 10:00:00')").run('a'.repeat(24))
  const { localDay } = await import('../lib/server/admin/queries')
  const day = localDay((await m.settings.getSetting('store')).timezone, new Date())
  assert.deepEqual({ ...(await m.visits.visitStats({ from: day, to: day })) }, { today: 3, visitors: 3, views: 5, online: 3, total: 3, since: '2020-01-01' })
  await m.visits.cleanupVisits()
  assert.equal((await m.visits.visitStats({ from: '2020-01-01', to: '2020-01-02' })).visitors, 0)
})

test('الطلبات مجمعة حسب العميل: مجموعه والباقي من كل طلباته، والتصفية تحدد المعروض فقط', async () => {
  const { ordersByCustomer } = await import('../lib/server/admin/queries')
  const add = (no: string, phone: string, total: number, status: string, pay: string) =>
    num("INSERT INTO orders(number,token,customer_name,customer_phone,total,subtotal,status,payment_status,fulfillment,currency,currency_symbol) VALUES(?,?,?,?,?,?,?,?,'delivery','SAR','ر.س') RETURNING id n", no, 'tk' + no, 'مجمّع ' + no, phone, total, total, status, pay)
  const a1 = await add('G1', '967700000901', 10000, 'confirmed', 'paid')
  await add('G2', '967700000902', 7000, 'pending', 'awaiting_transfer')
  await add('G3', '967700000901', 4000, 'pending', 'awaiting_transfer')
  await add('G4', '967700000901', 9000, 'cancelled', 'awaiting_transfer')
  await m.db.db().prepare('INSERT INTO payments(order_id,amount) VALUES(?,?)').run(a1, 10000)
  const all = await ordersByCustomer({ q: 'مجمّع' })
  assert.deepEqual([all.total, all.peopleTotal, all.people.map((x) => x.phone)], [4, 2, ['967700000901', '967700000902']])
  assert.deepEqual(all.rows.map((x) => x.number), ['G4', 'G3', 'G1'])
  assert.deepEqual([all.person!.orders, all.person!.active, all.person!.spent, all.person!.paid, all.person!.remaining], [3, 2, 14000, 10000, 4000])
  const paid = await ordersByCustomer({ q: 'مجمّع', payment: 'paid' })
  assert.deepEqual([paid.rows.map((x) => x.number), paid.person!.orders, paid.person!.remaining], [['G1'], 3, 4000])
  assert.deepEqual((await ordersByCustomer({ q: 'مجمّع' }, '967700000902')).rows.map((x) => x.number), ['G2'])
  assert.equal((await ordersByCustomer({ q: 'مجمّع' }, '967700000999')).person, null)
})

test('رحلة الزائر: كل خطوة تشمل ما قبلها، والأيام قبل بدء العدّ لا تُحسب', async () => {
  await m.db.db().prepare('DELETE FROM visits').run()
  const go = (visitor: string, step?: 'product' | 'cart' | 'checkout' | 'order', view = true) => m.visits.recordVisit({ visitor, ip: '1.1.1.1', ua: 'Mozilla/5.0 (iPhone)', step, view })
  await go('a')
  await go('b', 'product')
  await go('b')
  await go('c', 'product')
  await go('c', 'cart', false)
  await go('d', 'order', false)
  await m.db.db().prepare("INSERT INTO visits(day,visitor,step) SELECT day,'old',NULL FROM visits LIMIT 1").run()
  const r = { from: '2000-01-01', to: '2999-01-01' }
  assert.deepEqual({ ...(await m.visits.visitFunnel(r)) }, { visitors: 4, product: 3, cart: 2, checkout: 1, order: 1 })
  assert.equal((await m.visits.visitStats(r)).visitors, 5)
})

test('كلمات البحث: تُجمع بلا فرق إملائي، ولا يُحفظ رقم جوال أو إيميل', async () => {
  for (const q of ['عطر', 'عطر ', 'لطافة', 'لطافه', 'لطافة']) assert.equal(await m.visits.recordSearch(q), true)
  for (const q of ['771234567', '٧٧١٢٣٤٥٦٧', 'a@b.com', 'ع', '  ']) assert.equal(await m.visits.recordSearch(q), false, q)
  const s = await m.visits.searchStats({ from: '2000-01-01', to: '2999-01-01' })
  assert.deepEqual(s.missing.map((x) => [x.term, x.hits]), [['لطافة', 3]])
  assert.deepEqual(s.top.map((x) => [x.term, x.hits]), [['عطر', 2]])
})

test('الفترة السابقة: نفس الطول، والسنة تُقارن بنفس أيام السنة الماضية', async () => {
  const { previousRange, resolveRange } = await import('../lib/server/admin/stats')
  const p = await previousRange(await resolveRange({ range: 'custom', from: '2026-03-01', to: '2026-03-07' }))
  assert.deepEqual([p.from, p.to, p.label], ['2026-02-22', '2026-02-28', 'بالـ 7 أيام قبلها'])
  const y = await resolveRange({ range: 'year' })
  assert.equal((await previousRange(y)).from, `${Number(y.from.slice(0, 4)) - 1}-01-01`)
})

test('آراء العملاء: لمن اكتمل طلبه فقط، مرة واحدة، ولا تظهر قبل موافقة المالك، وتُحذف مع الطلب', async () => {
  const reviews = await import('../lib/server/reviews')
  const { listAdminProducts } = await import('../lib/server/admin/queries')
  const id = await order('771239876')
  const { token } = (await m.db.db().prepare('SELECT token FROM orders WHERE id=?').get<{ token: string }>(id))!
  const v = { productId, rating: 5, body: ' ثابت ورائحته حلوة ' }
  await assert.rejects(reviews.addReview(token, v), msg(/بعد اكتمال/))
  await m.db.db().prepare("UPDATE orders SET status='completed' WHERE id=?").run(id)
  await assert.rejects(reviews.addReview('wrong', v), msg(/غير موجود/))
  await assert.rejects(reviews.addReview(token, { ...v, productId: 999 }))
  await reviews.addReview(token, v)
  await assert.rejects(reviews.addReview(token, v), msg(/سابقاً/))
  assert.equal(await reviews.pendingReviews(), 1)
  assert.equal((await reviews.productReviews(productId)).count, 0)
  const [r] = await reviews.listReviews()
  await reviews.setReviewStatus(r.id, 'approved')
  const shown = await reviews.productReviews(productId)
  assert.deepEqual([shown.count, shown.average, shown.items[0].name, shown.items[0].body], [1, 5, 'سارة', 'ثابت ورائحته حلوة'])
  assert.ok(!JSON.stringify(shown).includes('771239876'))
  await m.del.deleteOrders([id], actor)
  assert.equal((await reviews.productReviews(productId)).count, 0)
  // ترتيب الجدول: عمود غير معروف يُتجاهل
  await m.products.saveProduct({ type: 'simple', name: 'أرخص', status: 'published', price: 500, trackStock: true, stock: 90 }, actor)
  const first = async (sort?: string) => (await listAdminProducts({ sort })).rows[0].name
  assert.deepEqual([await first('stock'), await first('price'), await first('price-desc'), await first('x; DROP')], ['عطر', 'أرخص', 'عطر', 'أرخص'])
})

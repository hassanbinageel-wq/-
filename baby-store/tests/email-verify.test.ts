// اختبارات: رمز تأكيد الإيميل، إيميل واحد لكل حساب، ورفض الإيميلات المؤقتة
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import nodemailer from 'nodemailer'

process.env.PGLITE_DIR = 'memory://'

const sent: { to: string; text: string }[] = []
let broken = false
;(nodemailer as { createTransport: unknown }).createTransport = () => ({
  verify: async () => true,
  sendMail: async (x: { to: string; text: string }) => {
    if (broken) throw Object.assign(new Error('down'), { code: 'ECONNECTION' })
    sent.push(x)
  },
})

let a: typeof import('../lib/server/customer-auth')
let mail: typeof import('../lib/server/mail')
let chk: typeof import('../lib/server/email-check')
let db: typeof import('../lib/server/db')
before(async () => {
  db = await import('../lib/server/db')
  a = await import('../lib/server/customer-auth')
  mail = await import('../lib/server/mail')
  chk = await import('../lib/server/email-check')
  await (await import('../lib/server/appearance')).ensureAppearance()
})

let n = 0
const person = (email: string, over: object = {}) => ({ name: 'منى علي', phoneCode: '967', phone: `7711000${String(++n).padStart(2, '0')}`, password: 'ward-7788', email, ...over })
const ip = () => `9.9.9.${++n}`
const code = () => /\d{6}/.exec(sent[sent.length - 1].text)![0]
const bad = () => (code() === '000000' ? '111111' : '000000')
const start = async (email: string, over: object = {}) => {
  const r = await a.registerAccount(person(email, over), ip())
  assert.ok(r.step === 'verify')
  return r.id
}
const count = async (sql: string) => (await db.db().prepare(sql).get<{ n: number }>())!.n
const fails = (p: Promise<unknown>, status: number, field?: string) =>
  assert.rejects(p, (e: { status: number; extra?: { fieldErrors?: Record<string, string> } }) => e.status === status && (!field || JSON.stringify(e).includes(field)))

test('الإيميل: الصيغة، الأخطاء الشائعة، والخدمات المؤقتة', async () => {
  for (const e of ['', 'x', 'a@b', 'a b@gmail.com', 'a@gmail.com\nBcc: z@z.com', '<a@gmail.com>', 'a..b@gmail.com', 'منى@gmail.com']) assert.equal(chk.parseEmail(e).ok, false, e)
  for (const d of ['mailinator.com', 'yopmail.com', 'x.mailinator.com', 'temp-mail.org', 'guerrillamail.com', 'tempmail.com']) assert.equal(chk.parseEmail(`a@${d}`).ok, false, d)
  for (const d of ['gmail.com', 'outlook.sa', 'icloud.com', 'yahoo.com', 'zohr.com.sa']) assert.equal(chk.parseEmail(`a@${d}`).ok, true, d)
  const typo = chk.parseEmail('mona@gmial.com')
  assert.ok(!typo.ok && typo.error.includes('mona@gmail.com'))
  const k = chk.parseEmail('Mo.Na+shop@GoogleMail.com')
  assert.ok(k.ok && k.key === 'mona@gmail.com')
  const err = (c: string) => async () => { throw Object.assign(new Error(c), { code: c }) }
  assert.equal(await chk.domainProblem('nope.com', err('ENOTFOUND')), null, 'خدمة الأسماء كلها معطلة: لا يُمنع أحد')
  assert.ok(await chk.domainProblem('nope.com', async (d) => (d === 'gmail.com' ? [{ exchange: 'gmail-smtp-in.l.google.com' }] : err('ENOTFOUND')())))
  assert.equal(await chk.domainProblem('x.com', err('ESERVFAIL')), null)
  assert.equal(await chk.domainProblem('new-fake.com', async () => [{ exchange: 'mx.mailinator.com' }]), chk.FAKE_EMAIL)
  assert.equal(await chk.domainProblem('ok.com', async () => [{ exchange: 'aspmx.l.google.com' }]), null)
})

test('بدون بريد مضبوط: الحساب يُنشأ مباشرة بإيميل غير مؤكد، والإيميل لا يتكرر', async () => {
  const r = await a.registerAccount(person('first@gmail.com'), ip())
  assert.ok(r.step === 'done')
  assert.equal(r.account.email_verified, 0)
  await fails(a.registerAccount(person('f.irst+2@gmail.com'), ip()), 409)
})

test('كلمات المرور السهلة والروبوتات مرفوضة', async () => {
  for (const password of ['1234567', '12345678', '87654321', 'aaaaaaaa', 'password', 'weakpw@gmail.com']) await fails(a.registerAccount(person('weakpw@gmail.com', { password }), ip()), 422)
  await fails(a.registerAccount(person('p@gmail.com', { phone: '771999888', password: '771999888' }), ip()), 422)
  await fails(a.registerAccount(person('bot@gmail.com', { website: 'http://x' }), ip()), 400)
})

test('مع البريد: لا حساب قبل الرمز، والرمز لمرة واحدة، ويُستعاد الإيميل غير المؤكد لصاحبه', async () => {
  await mail.saveMail({ host: 'smtp.gmail.com', port: 465, user: 'store@gmail.com', pass: 'topsecretpass' })
  const raw = (await db.db().prepare("SELECT value FROM meta WHERE key='mail_smtp'").get<{ value: string }>())!.value
  assert.ok(!raw.includes('topsecretpass') && !JSON.stringify(await mail.mailState()).includes('topsecretpass'))
  const before = await count('SELECT COUNT(*) n FROM customer_accounts')
  const id = await start('first@gmail.com')
  const c = code()
  assert.equal(await count('SELECT COUNT(*) n FROM customer_accounts'), before)
  const row = JSON.stringify(await db.db().prepare('SELECT * FROM pending_accounts').get())
  assert.ok(!row.includes(c) && !row.includes('ward-7788') && !row.includes(id))
  await fails(a.verifyRegistration(id, bad(), ip()), 422)
  const r = await a.verifyRegistration(id, c, ip())
  assert.equal(r.account.email_verified, 1)
  assert.ok(await a.accountFromToken(r.token))
  await fails(a.verifyRegistration(id, c, ip()), 410)
  assert.equal(await count("SELECT COUNT(*) n FROM customer_accounts WHERE email_key='first@gmail.com'"), 1)
  await fails(a.registerAccount(person('first@gmail.com'), ip()), 409)
})

test('خمس محاولات فقط حتى لو تزامنت، ثم رمز جديد', async () => {
  const id = await start('guess@gmail.com')
  const good = code()
  const res = await Promise.allSettled(Array.from({ length: 12 }, () => a.verifyRegistration(id, bad(), ip())))
  assert.equal(res.filter((x) => x.status === 'rejected' && (x.reason as { code?: string }).code === 'FIELDS').length, 4)
  await fails(a.verifyRegistration(id, good, ip()), 410)
  await fails(a.resendCode(id, ip()), 429)
  await db.db().prepare("UPDATE pending_accounts SET sent_at='2020-01-01 00:00:00'").run()
  const two = await Promise.allSettled([a.resendCode(id, ip()), a.resendCode(id, ip())])
  assert.equal(two.filter((x) => x.status === 'fulfilled').length, 1)
  await a.verifyRegistration(id, code(), ip())
})

test('رمز منتهٍ، وتسجيلان لنفس الإيميل، وحد الإرسال، وتعطل البريد', async () => {
  const old = await start('late@gmail.com')
  await db.db().prepare("UPDATE pending_accounts SET expires_at='2020-01-01 00:00:00'").run()
  await fails(a.verifyRegistration(old, code(), ip()), 410)
  const one = await start('twin@gmail.com')
  const c1 = code()
  const two = await start('t.win@gmail.com')
  const c2 = code()
  const both = await Promise.allSettled([a.verifyRegistration(one, c1, ip()), a.verifyRegistration(two, c2, ip())])
  assert.equal(both.filter((x) => x.status === 'fulfilled').length, 1)
  for (let i = 0; i < 5; i++) await start('spam@gmail.com')
  await fails(a.registerAccount(person('spam@gmail.com'), ip()), 429)
  broken = true
  const pend = await count('SELECT COUNT(*) n FROM pending_accounts')
  await fails(a.registerAccount(person('down@gmail.com'), ip()), 503)
  assert.equal(await count('SELECT COUNT(*) n FROM pending_accounts'), pend)
})

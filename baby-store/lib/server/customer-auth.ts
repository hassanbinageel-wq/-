import { getSetting } from './settings'
import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { db, hmac, nowSql, tx } from './db'
import { domainProblem, parseEmail } from './email-check'
import { mailEnabled, sendCode } from './mail'
import { hashPassword, verifyPassword, randomToken, sha256, rateLimit } from './security'
import { ApiError } from './errors'
import { cookieSecure } from './auth'
import { validatePhone } from '../shared/phone'
import { syncOrderPoints } from './loyalty'

// حسابات العملاء: الدخول برقم الجوال وكلمة مرور، والإيميل يُؤكد برمز عند التسجيل. لا يوجد تحقق من الرقم برسائل SMS،
// لذلك لا تُربط بالحساب إلا الطلبات التي أُنشئت وهو مسجل، أو التي أنشأها نفس المتصفح بنفس الرقم.
export const CUSTOMER_COOKIE = cookieSecure() ? '__Host-gh_acct' : 'gh_acct'
const SESSION_DAYS = 90

export type Account = {
  id: number
  phone: string
  name: string
  country: string | null
  city: string | null
  area: string | null
  address: string | null
  landmark: string | null
  map_url: string | null
  email: string | null
  email_verified: number
  created_at: string
}

type Row = Account & { password_hash: string; active: number; failed_logins: number; locked_until: string | null }

const PUBLIC_COLS = 'a.id, a.phone, a.name, a.country, a.city, a.area, a.address, a.landmark, a.map_url, a.email, a.email_verified, a.created_at'

const COMMON = new Set(['password', 'passw0rd', 'password1', 'qwertyui', 'qwerty123', 'iloveyou', 'abcd1234', 'abc12345', '1q2w3e4r', 'a1234567', '12341234', '11223344', '12344321', '123123123', '147258369', '987654321'])
/** own: رقم العميل وإيميله، فلا يكونان كلمة المرور */
export function customerPasswordProblem(pw: string, own: string[] = []): string | null {
  if (pw.length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف أو أرقام على الأقل'
  const low = pw.toLowerCase()
  const seq = '0123456789012345678909876543210987654321'
  if (new Set(low).size < 3 || seq.includes(low) || COMMON.has(low)) return 'كلمة المرور سهلة التخمين. اختر غيرها'
  const digits = (s: string) => s.replace(/\D/g, '').replace(/^0+/, '')
  if (own.some((o) => o && (o.toLowerCase() === low || o.toLowerCase().split('@')[0] === low || (/^\+?\d+$/.test(pw) && digits(o).length > 6 && digits(pw).endsWith(digits(o)))))) return 'لا تجعل رقمك أو إيميلك كلمة المرور'
  if (pw.length > 200) return 'كلمة المرور طويلة جداً'
  return null
}

export function sessionCookie(token: string) {
  return { name: CUSTOMER_COOKIE, value: token, httpOnly: true, sameSite: 'lax' as const, secure: cookieSecure(), path: '/', maxAge: SESSION_DAYS * 86400 }
}

async function newSession(accountId: number): Promise<string> {
  const token = randomToken(32)
  await db()
    .prepare('INSERT INTO customer_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)')
    .run(sha256(token), accountId, nowSql(new Date(Date.now() + SESSION_DAYS * 864e5)))
  await db().prepare("UPDATE customer_accounts SET last_login_at=datetime('now'), failed_logins=0, locked_until=NULL WHERE id=?").run(accountId)
  return token
}

const clean = (s: string | null | undefined, max = 300) =>
  (s || '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max)

export type Profile = { name: string; country?: string | null; city?: string | null; area?: string | null; address?: string | null; landmark?: string | null; mapUrl?: string | null }

type Registration = { phone: string; name: string; email: string; emailKey: string; passwordHash: string; country: string | null; city: string | null; source?: 'popup' | null }
export type RegisterResult = { step: 'done'; token: string; account: Account } | { step: 'verify'; id: string; email: string }

const CODE_MINUTES = 10
const CODE_TRIES = 5
const RESEND_SECONDS = 60
const codeHash = (idHash: string, code: string) => hmac(`email-code:${idHash}:${code}`)
const minutesFromNow = (m: number) => nowSql(new Date(Date.now() + m * 60_000))
const EMAIL_TAKEN = 'هذا الإيميل مسجل مسبقاً'

/** الرقم والإيميل لحساب واحد فقط. الإيميل غير المؤكد لا يُحجز على صاحبه الحقيقي متى صار التأكيد مفعّلاً */
async function assertFree(phone: string, emailKey: string, verifying: boolean) {
  const d = db()
  if (await d.prepare('SELECT 1 FROM customer_accounts WHERE phone=?').get(phone)) {
    throw new ApiError(409, 'يوجد حساب مسجل بهذا الرقم. سجّل الدخول بكلمة المرور، أو تواصل معنا عبر واتساب إن نسيتها', 'EXISTS', {
      fieldErrors: { phone: 'هذا الرقم مسجل مسبقاً' },
    })
  }
  if (await d.prepare(`SELECT 1 FROM customer_accounts WHERE email_key=?${verifying ? ' AND email_verified=1' : ''}`).get(emailKey)) {
    throw new ApiError(409, 'يوجد حساب مسجل بهذا الإيميل. سجّل الدخول برقمك وكلمة المرور', 'EXISTS', { fieldErrors: { email: EMAIL_TAKEN } })
  }
}

async function insertAccount(r: Registration, verified: boolean): Promise<{ token: string; account: Account }> {
  const id = await tx(async () => {
    const d = db()
    if (verified) await d.prepare('UPDATE customer_accounts SET email=NULL, email_key=NULL WHERE email_key=? AND email_verified=0').run(r.emailKey)
    // القيود الفريدة في القاعدة هي الحَكَم عند تسجيلين في اللحظة نفسها
    const row = await d
      .prepare('INSERT INTO customer_accounts(phone,name,password_hash,country,city,email,email_key,email_verified,source) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id')
      .get<{ id: number }>(r.phone, r.name, r.passwordHash, r.country, r.city, r.email, r.emailKey, verified ? 1 : 0, r.source || null)
    if (!row) throw new ApiError(409, 'يوجد حساب مسجل بهذا الرقم أو الإيميل. سجّل الدخول بكلمة المرور', 'EXISTS')
    if (r.source === 'popup') {
      const w = await getSetting('welcome')
      if (w.enabled && w.amount > 0) await d.prepare("INSERT INTO loyalty_points(account_id,points,kind) VALUES(?,?,'welcome')").run(row.id, w.amount)
    }
    return row.id
  })
  return { token: await newSession(id), account: (await getAccount(id))! }
}

/** حدود الإرسال: لكل إيميل، ولكل جهاز، وسقف يومي للمتجر كله حتى لا يستهلك روبوت حصة البريد */
async function issueCode(idHash: string, email: string, emailKey: string, ip: string): Promise<string> {
  const day = 24 * 60 * 60
  for (const [key, max, sec] of [[`code-mail:${sha256(emailKey)}`, 5, 3600], [`code-ip:${ip}`, 15, 3600], ['code-all', 400, day]] as const) {
    if (!(await rateLimit(key, max, sec)).ok) throw new ApiError(429, 'أُرسلت رموز كثيرة. حاول بعد ساعة، ويمكنك إكمال طلبك كزائر')
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
  try {
    await sendCode(email, code, CODE_MINUTES)
  } catch (e) {
    console.error('[mail] تعذر إرسال رمز التأكيد', (e as { code?: string }).code || '')
    throw new ApiError(503, 'تعذر إرسال رمز التأكيد الآن. حاول بعد قليل، ويمكنك إكمال طلبك كزائر')
  }
  return codeHash(idHash, code)
}

/**
 * التسجيل: إن كان البريد مضبوطاً يُرسل رمز ولا يُنشأ الحساب إلا بعد إدخاله،
 * وإلا يُنشأ الحساب مباشرة ويبقى إيميله «غير مؤكد».
 */
export async function registerAccount(
  input: { phoneCode: string; phone: string; password: string; email: string; website?: string | null; source?: 'popup' | null } & Profile,
  ip: string,
): Promise<RegisterResult> {
  const lim = await rateLimit(`acct-reg:${ip}`, 10, 60 * 60)
  if (!lim.ok) throw new ApiError(429, 'محاولات كثيرة من هذا الجهاز. حاول لاحقاً')
  // حقل مخفي لا يراه الإنسان: من يملؤه روبوت
  if (input.website) throw new ApiError(400, 'تعذر إنشاء الحساب')
  const fieldErrors: Record<string, string> = {}
  const name = clean(input.name, 80)
  if (name.length < 3) fieldErrors.name = 'يرجى كتابة الاسم الكامل'
  const ph = validatePhone(input.phoneCode, input.phone)
  if (!ph.ok) fieldErrors.phone = ph.error
  const mail = parseEmail(input.email)
  if (!mail.ok) fieldErrors.email = mail.error
  const pw = customerPasswordProblem(input.password || '', [input.phone, mail.ok ? mail.email : ''])
  if (pw) fieldErrors.password = pw
  if (ph.ok && mail.ok && !pw && !fieldErrors.name) {
    const bad = await domainProblem(mail.domain)
    if (bad) fieldErrors.email = bad
  }
  if (Object.keys(fieldErrors).length || !ph.ok || !mail.ok) throw new ApiError(422, 'يرجى مراجعة البيانات', 'FIELDS', { fieldErrors })
  const verifying = await mailEnabled()
  await assertFree(ph.intl, mail.key, verifying)
  const reg: Registration = {
    phone: ph.intl, name, email: mail.email, emailKey: mail.key, passwordHash: hashPassword(input.password),
    country: clean(input.country, 60) || null, city: clean(input.city, 60) || null,
    source: input.source || null,
  }
  if (!verifying) return { step: 'done', ...(await insertAccount(reg, false)) }
  const id = randomToken(24)
  const idHash = sha256(id)
  const hash = await issueCode(idHash, reg.email, reg.emailKey, ip)
  await db()
    .prepare('INSERT INTO pending_accounts(id_hash,code_hash,data,sent_at,expires_at) VALUES(?,?,?,?,?)')
    .run(idHash, hash, JSON.stringify(reg), nowSql(), minutesFromNow(CODE_MINUTES))
  return { step: 'verify', id, email: reg.email }
}

export async function verifyRegistration(id: string, code: string, ip: string): Promise<{ token: string; account: Account }> {
  if (!(await rateLimit(`code-try:${ip}`, 40, 15 * 60)).ok) throw new ApiError(429, 'محاولات كثيرة. حاول بعد ربع ساعة')
  const d = db()
  const idHash = sha256(id)
  // تُحسب المحاولة قبل المقارنة وفي عملية واحدة: طلبات متزامنة لا تتجاوز الحد
  const p = await d
    .prepare('UPDATE pending_accounts SET attempts=attempts+1 WHERE id_hash=? AND expires_at>? AND attempts<? RETURNING code_hash, data, attempts')
    .get<{ code_hash: string; data: string; attempts: number }>(idHash, nowSql(), CODE_TRIES)
  if (!p) throw new ApiError(410, 'انتهت صلاحية الرمز. اطلب رمزاً جديداً', 'CODE_EXPIRED')
  const given = Buffer.from(await codeHash(idHash, code))
  const saved = Buffer.from(p.code_hash)
  if (given.length !== saved.length || !crypto.timingSafeEqual(given, saved)) {
    const left = CODE_TRIES - p.attempts
    throw left > 0
      ? new ApiError(422, 'الرمز غير صحيح', 'FIELDS', { fieldErrors: { code: `الرمز غير صحيح. باقي لك ${left === 1 ? 'محاولة واحدة' : left === 2 ? 'محاولتان' : `${left} محاولات`}` } })
      : new ApiError(410, 'أدخلت رمزاً خاطئاً عدة مرات. اطلب رمزاً جديداً', 'CODE_EXPIRED')
  }
  // الرمز يُستخدم مرة واحدة
  if (!(await d.prepare('DELETE FROM pending_accounts WHERE id_hash=? RETURNING id_hash').get(idHash))) throw new ApiError(410, 'استُخدم هذا الرمز', 'CODE_EXPIRED')
  const reg = JSON.parse(p.data) as Registration
  await assertFree(reg.phone, reg.emailKey, true)
  return insertAccount(reg, true)
}

export async function resendCode(id: string, ip: string): Promise<void> {
  const d = db()
  const idHash = sha256(id)
  // يُحجز الإرسال أولاً: ضغطتان متتاليتان لا ترسلان رمزين
  const p = await d
    .prepare('UPDATE pending_accounts SET sent_at=? WHERE id_hash=? AND sent_at<=? AND created_at>? RETURNING data')
    .get<{ data: string }>(nowSql(), idHash, nowSql(new Date(Date.now() - RESEND_SECONDS * 1000)), nowSql(new Date(Date.now() - 60 * 60_000)))
  if (!p) {
    const alive = await d.prepare('SELECT 1 FROM pending_accounts WHERE id_hash=? AND created_at>?').get(idHash, nowSql(new Date(Date.now() - 60 * 60_000)))
    throw alive ? new ApiError(429, 'انتظر دقيقة قبل طلب رمز آخر') : new ApiError(410, 'انتهت مهلة التسجيل. ابدأ من جديد', 'RESTART')
  }
  const reg = JSON.parse(p.data) as Registration
  const hash = await issueCode(idHash, reg.email, reg.emailKey, ip)
  await d.prepare('UPDATE pending_accounts SET code_hash=?, attempts=0, expires_at=? WHERE id_hash=?').run(hash, minutesFromNow(CODE_MINUTES), idHash)
}

/** تُحذف التسجيلات التي لم تكتمل خلال ساعة */
export async function cleanupPendingAccounts() {
  await db().prepare("DELETE FROM pending_accounts WHERE created_at < datetime('now','-1 hours')").run()
}

export async function loginAccount(phoneCode: string, phoneLocal: string, password: string, ip: string): Promise<{ token: string; account: Account }> {
  const lim = await rateLimit(`acct-login:${ip}`, 20, 15 * 60)
  if (!lim.ok) throw new ApiError(429, `محاولات كثيرة. حاول بعد ${Math.ceil(lim.retryAfter / 60)} دقيقة`)
  const generic = 'رقم الجوال أو كلمة المرور غير صحيحة'
  const ph = validatePhone(phoneCode, phoneLocal)
  if (!ph.ok) throw new ApiError(422, ph.error, 'FIELDS', { fieldErrors: { phone: ph.error } })
  const d = db()
  const row = await d.prepare('SELECT * FROM customer_accounts WHERE phone=?').get<Row>(ph.intl)
  if (!row) {
    verifyPassword(password, 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==')
    throw new ApiError(401, generic)
  }
  if (row.locked_until && new Date(row.locked_until + 'Z') > new Date()) {
    throw new ApiError(429, 'تم إيقاف الدخول مؤقتاً بسبب محاولات خاطئة متكررة. حاول بعد 15 دقيقة')
  }
  if (!verifyPassword(password, row.password_hash)) {
    const r = await d.prepare('UPDATE customer_accounts SET failed_logins=failed_logins+1 WHERE id=? RETURNING failed_logins').get<{ failed_logins: number }>(row.id)
    if (r && r.failed_logins >= 8) {
      await d.prepare('UPDATE customer_accounts SET failed_logins=0, locked_until=? WHERE id=?').run(nowSql(new Date(Date.now() + 15 * 60 * 1000)), row.id)
    }
    throw new ApiError(401, generic)
  }
  if (!row.active) throw new ApiError(403, 'هذا الحساب موقوف. تواصل معنا عبر واتساب')
  return { token: await newSession(row.id), account: (await getAccount(row.id))! }
}

export async function getAccount(id: number): Promise<Account | null> {
  return (await db().prepare(`SELECT ${PUBLIC_COLS} FROM customer_accounts a WHERE a.id=?`).get<Account>(id)) || null
}

export async function accountFromToken(token: string | undefined | null): Promise<Account | null> {
  if (!token || token.length < 20) return null
  const row = await db()
    .prepare(
      `SELECT ${PUBLIC_COLS} FROM customer_sessions s JOIN customer_accounts a ON a.id=s.account_id
       WHERE s.token_hash=? AND s.expires_at > datetime('now') AND a.active=1`,
    )
    .get<Account>(sha256(token))
  return row || null
}

/** الحساب الحالي في صفحات الخادم */
export async function currentAccount(): Promise<Account | null> {
  return accountFromToken((await cookies()).get(CUSTOMER_COOKIE)?.value)
}

export async function logoutAccount(token: string | undefined | null) {
  if (token) await db().prepare('DELETE FROM customer_sessions WHERE token_hash=?').run(sha256(token))
}

export async function updateProfile(id: number, p: Profile) {
  const name = clean(p.name, 80)
  if (name.length < 3) throw new ApiError(422, 'يرجى كتابة الاسم الكامل', 'FIELDS', { fieldErrors: { name: 'يرجى كتابة الاسم الكامل' } })
  await db()
    .prepare("UPDATE customer_accounts SET name=?, country=?, city=?, area=?, address=?, landmark=?, map_url=?, updated_at=datetime('now') WHERE id=?")
    .run(name, clean(p.country, 60) || null, clean(p.city, 60) || null, clean(p.area, 120) || null, clean(p.address, 500) || null, clean(p.landmark, 200) || null, clean(p.mapUrl, 500) || null, id)
}

/** حفظ آخر عنوان استُخدم في طلب (لا يمسح الحقول المحفوظة إن تُركت فارغة) */
export async function rememberAddress(id: number, p: Profile) {
  await db()
    .prepare(
      `UPDATE customer_accounts SET name=COALESCE(NULLIF(?,''),name), country=COALESCE(NULLIF(?,''),country), city=COALESCE(NULLIF(?,''),city),
       area=COALESCE(NULLIF(?,''),area), address=COALESCE(NULLIF(?,''),address), landmark=COALESCE(NULLIF(?,''),landmark),
       map_url=COALESCE(NULLIF(?,''),map_url), updated_at=datetime('now') WHERE id=?`,
    )
    .run(clean(p.name, 80), clean(p.country, 60), clean(p.city, 60), clean(p.area, 120), clean(p.address, 500), clean(p.landmark, 200), clean(p.mapUrl, 500), id)
}

export async function changeAccountPassword(id: number, current: string, next: string, keepToken?: string) {
  const row = await db().prepare('SELECT password_hash FROM customer_accounts WHERE id=?').get<{ password_hash: string }>(id)
  if (!row || !verifyPassword(current, row.password_hash)) throw new ApiError(400, 'كلمة المرور الحالية غير صحيحة')
  const p = customerPasswordProblem(next)
  if (p) throw new ApiError(400, p)
  await db().prepare("UPDATE customer_accounts SET password_hash=?, updated_at=datetime('now') WHERE id=?").run(hashPassword(next), id)
  if (keepToken) await db().prepare('DELETE FROM customer_sessions WHERE account_id=? AND token_hash<>?').run(id, sha256(keepToken))
}

/** يعيّن المالك كلمة مرور مؤقتة للعميل (مثلاً بعد التحقق منه عبر واتساب) ويُخرج جميع جلساته */
export async function adminResetAccountPassword(id: number, next: string) {
  const p = customerPasswordProblem(next)
  if (p) throw new ApiError(400, p)
  await db().prepare("UPDATE customer_accounts SET password_hash=?, failed_logins=0, locked_until=NULL, updated_at=datetime('now') WHERE id=?").run(hashPassword(next), id)
  await db().prepare('DELETE FROM customer_sessions WHERE account_id=?').run(id)
}

/** ربط طلبات أنشأها هذا المتصفح بنفس رقم الحساب (إثبات الحيازة عبر ملف التعريف الموقّع) */
export async function claimOwnedOrders(account: Pick<Account, 'id' | 'phone'>, ownedIds: number[]) {
  if (!ownedIds.length) return
  const ph = ownedIds.map(() => '?').join(',')
  const rows = await db().prepare(`UPDATE orders SET account_id=? WHERE account_id IS NULL AND customer_phone=? AND id IN (${ph}) RETURNING id`).all<{ id: number }>(account.id, account.phone, ...ownedIds)
  for (const r of rows) await syncOrderPoints(r.id)
}

export type AccountOrder = { id: number; number: string; token: string; total: number; status: string; payment_status: string; created_at: string; items: number; display_currency: string | null; display_rate: number | null; display_symbol: string | null; display_label: string | null; display_decimals: number | null; display_round_to: number | null; currency: string; currency_symbol: string }

export async function accountOrders(id: number): Promise<AccountOrder[]> {
  return db()
    .prepare(
      `SELECT o.id, o.number, o.token, o.total, o.status, o.payment_status, o.created_at, o.currency, o.currency_symbol,
        o.display_currency, o.display_rate, o.display_symbol, o.display_label, o.display_decimals, o.display_round_to,
        (SELECT COALESCE(SUM(qty),0) FROM order_items i WHERE i.order_id=o.id) AS items
       FROM orders o WHERE o.account_id=? ORDER BY o.id DESC LIMIT 100`,
    )
    .all<AccountOrder>(id)
}

import crypto from 'node:crypto'
import nodemailer from 'nodemailer'
import { appSecret, db } from './db'
import { ApiError } from './errors'
import { getPublishedAppearance } from './appearance'

// إرسال البريد عبر SMTP: حساب Gmail الآن، أو بريد دومين المتجر لاحقاً، دون تغيير في الكود.
// الإعدادات (وفيها كلمة المرور) تُحفظ مشفّرة في جدول meta: لا تُرسل للمتصفح ولا تدخل النسخ الاحتياطية.
const KEY = 'mail_smtp'
export type MailConfig = { host: string; port: 465 | 587; user: string; pass: string }
type Message = { to: string; subject: string; text: string; html: string }

const cipherKey = async () => crypto.createHash('sha256').update(`mail:${await appSecret()}`).digest()

async function config(): Promise<MailConfig | null> {
  const v = (await db().prepare('SELECT value FROM meta WHERE key=?').get<{ value: string }>(KEY))?.value
  if (!v) return null
  try {
    const [iv, tag, data] = v.split('.').map((x) => Buffer.from(x, 'base64url'))
    const d = crypto.createDecipheriv('aes-256-gcm', await cipherKey(), iv)
    d.setAuthTag(tag)
    return JSON.parse(Buffer.concat([d.update(data), d.final()]).toString('utf8'))
  } catch {
    console.error('[mail] تعذر فك تشفير إعدادات البريد')
    return null
  }
}

/** هل حُفظ بريد للإرسال؟ يحدد ما إذا كان رمز التأكيد مطلوباً. (إعدادات تالفة لا تلغي طلب الرمز) */
export const mailEnabled = async () => !!(await db().prepare('SELECT 1 FROM meta WHERE key=?').get(KEY))

/** للعرض في لوحة التحكم: دون كلمة المرور */
export async function mailState(): Promise<{ on: boolean; host: string; port: number; user: string }> {
  const c = await config()
  return { on: await mailEnabled(), host: c?.host || '', port: c?.port || 465, user: c?.user || '' }
}

const transport = (c: MailConfig) =>
  nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.port === 465, requireTLS: true, auth: { user: c.user, pass: c.pass },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
  })

function reason(e: unknown): string {
  const code = (e as { code?: string }).code
  if (code === 'EAUTH') return 'رفض مزود البريد الدخول. تأكد من الإيميل وكلمة المرور (في Gmail استخدم «كلمة مرور التطبيقات» لا كلمة مرور حسابك)'
  if (code === 'EDNS' || code === 'ENOTFOUND') return 'عنوان الخادم غير صحيح'
  if (code === 'ECONNECTION' || code === 'ESOCKET' || code === 'ETIMEDOUT') return 'تعذر الاتصال بخادم البريد. تأكد من العنوان والمنفذ'
  return 'تعذر الإرسال من هذا البريد'
}

/** يُجرَّب الدخول أولاً: لا تُحفظ إعدادات لا تعمل، حتى لا يتوقف تسجيل العملاء */
export async function saveMail(c: MailConfig) {
  try {
    await transport(c).verify()
  } catch (e) {
    throw new ApiError(400, reason(e))
  }
  const iv = crypto.randomBytes(12)
  const x = crypto.createCipheriv('aes-256-gcm', await cipherKey(), iv)
  const data = Buffer.concat([x.update(JSON.stringify(c), 'utf8'), x.final()])
  const value = [iv, x.getAuthTag(), data].map((b) => b.toString('base64url')).join('.')
  await db().prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(KEY, value)
}

export const removeMail = () => db().prepare('DELETE FROM meta WHERE key=?').run(KEY)

async function send(m: Message) {
  const c = await config()
  if (!c) throw new ApiError(503, 'البريد غير مضبوط')
  await transport(c).sendMail({ from: { name: await storeName(), address: c.user }, ...m })
}

const storeName = async () => (await getPublishedAppearance()).brand.name || 'زهر'

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)

function layout(store: string, title: string, body: string) {
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#faf6f3;padding:28px 12px;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif;color:#35121c">
<table role="presentation" align="center" width="100%" style="max-width:460px;background:#fff;border:1px solid #eadfd9;border-radius:16px;border-collapse:separate"><tr><td style="background:#6b1c34;color:#fff;border-radius:15px 15px 0 0;padding:18px 24px;font-size:20px;font-weight:700;text-align:right">${esc(store)}</td></tr>
<tr><td style="padding:24px;text-align:right;font-size:16px;line-height:1.8"><h1 style="font-size:19px;margin:0 0 8px">${esc(title)}</h1>${body}</td></tr></table></body></html>`
}

export async function sendCode(to: string, code: string, minutes: number) {
  const store = await storeName()
  await send({
    to,
    subject: `رمز التأكيد في ${store}`,
    text: `رمز التأكيد: ${code}\nصالح ${minutes} دقائق. لا تعطه لأحد، ولن نطلبه منك في أي محادثة.\nإن لم تطلبه فتجاهل الرسالة.`,
    html: layout(store, 'رمز تأكيد حسابك', `اكتب هذا الرمز في صفحة التسجيل:<div dir="ltr" style="margin:16px 0;padding:14px;background:#f7e9e6;border-radius:12px;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px">${code}</div>صالح ${minutes} دقائق. لا تعطه لأحد، ولن نطلبه منك في أي محادثة.<br><span style="color:#6f565c;font-size:14px">إن لم تطلبه فتجاهل الرسالة.</span>`),
  })
}

export async function sendMailTest(to: string) {
  const store = await storeName()
  try {
    await send({ to, subject: `رسالة تجربة من ${store}`, text: 'البريد يعمل، ورموز التأكيد ستصل لعملائك.', html: layout(store, 'البريد يعمل', 'رموز التأكيد ستصل لعملائك من هذا الإيميل.') })
  } catch (e) {
    throw e instanceof ApiError ? e : new ApiError(400, reason(e))
  }
}

import dns from 'node:dns/promises'
import MailChecker from 'mailchecker'

// فحص الإيميل عند التسجيل: الصيغة، ثم الخدمات المؤقتة/الوهمية، ثم هل النطاق يستقبل بريداً أصلاً.

/** خدمات مؤقتة ظهرت حديثاً أو غير موجودة في القائمة الجاهزة */
const EXTRA = new Set(['tempmail.com', 'tempmail.net', 'temp-mail.io', 'tempmailo.com', 'tempmail.plus', 'fakemail.net', 'emailfake.com', 'minuteinbox.com'])
const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmil.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmil.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com',
}

export const FAKE_EMAIL = 'هذا إيميل مؤقت. استخدم إيميلك الدائم مثل Gmail أو Outlook أو iCloud'

const parents = (d: string) => d.split('.').map((_, i, a) => a.slice(i).join('.')).filter((x) => x.includes('.'))
export const isDisposableDomain = (domain: string) => parents(domain.toLowerCase()).some((d) => EXTRA.has(d)) || !MailChecker.isValid(`a@${domain.toLowerCase()}`)

export function parseEmail(raw: string): { ok: true; email: string; key: string; domain: string } | { ok: false; error: string } {
  const email = (raw || '').trim().toLowerCase()
  if (!email) return { ok: false, error: 'اكتب إيميلك' }
  if (email.length > 120 || !/^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9_])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(email) || email.includes('..')) {
    return { ok: false, error: 'الإيميل غير صحيح. مثال: name@gmail.com' }
  }
  const [local, domain] = email.split('@')
  if (TYPOS[domain]) return { ok: false, error: `هل تقصد ${local}@${TYPOS[domain]}؟` }
  if (isDisposableDomain(domain)) return { ok: false, error: FAKE_EMAIL }
  // name+1@ و n.a.m.e@ في Gmail صندوق واحد: يُحسبان إيميلاً واحداً حتى لا يُفتح بهما أكثر من حساب
  const google = domain === 'gmail.com' || domain === 'googlemail.com'
  const base = local.split('+')[0]
  return { ok: true, email, domain, key: google ? `${base.replace(/\./g, '')}@gmail.com` : `${base}@${domain}` }
}

type Mx = (domain: string) => Promise<{ exchange: string }[]>
const lookup: Mx = (d) =>
  Promise.race([dns.resolveMx(d), new Promise<never>((_, no) => setTimeout(() => no(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), 3000))])

/** يرجع نص المشكلة، أو null إن كان النطاق سليماً. تعطل خدمة الأسماء لا يمنع العميل من التسجيل */
export async function domainProblem(domain: string, mx: Mx = lookup): Promise<string | null> {
  try {
    const hosts = (await mx(domain)).map((r) => r.exchange.toLowerCase().replace(/\.$/, '')).filter(Boolean)
    if (!hosts.length) return 'هذا الإيميل لا يستقبل رسائل. تأكد من كتابته'
    // نطاقات مؤقتة كثيرة تتغير أسماؤها ويبقى خادم بريدها نفسه
    return hosts.some(isDisposableDomain) ? FAKE_EMAIL : null
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code !== 'ENOTFOUND' && code !== 'ENODATA') return null
    // قبل الرفض نتأكد أن خدمة الأسماء نفسها تعمل: عطلها يجعل كل النطاقات «غير موجودة»
    const working = await mx('gmail.com').then((r) => r.length > 0, () => false)
    return working ? 'هذا الإيميل لا يستقبل رسائل. تأكد من كتابته' : null
  }
}

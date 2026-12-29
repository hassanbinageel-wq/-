import { toLatinDigits } from './arabic'

export function digitsOnly(s: string): string {
  return toLatinDigits(s || '').replace(/\D/g, '')
}

/** يبني الرقم الدولي (أرقام فقط بدون +) من مفتاح الدولة والرقم المحلي */
export function buildIntlNumber(countryCode: string, local: string): string {
  const cc = digitsOnly(countryCode)
  let n = digitsOnly(local)
  if (cc && n.startsWith('00' + cc)) n = n.slice(2 + cc.length)
  else if (cc && n.startsWith(cc) && n.length > cc.length + 6) n = n.slice(cc.length)
  n = n.replace(/^0+/, '')
  return cc + n
}

export type PhoneCheck = { ok: true; intl: string } | { ok: false; error: string }

const digits = (n: number) => (n === 1 ? 'رقم واحد' : n === 2 ? 'رقمان' : `${n} أرقام`)
const lacking = (n: number) => `ناقص ${digits(n)}`
const extra = (n: number) => `زائد ${digits(n)}`

/** تحقق من رقم واتساب العميل. الخطأ يقول ما الناقص بالضبط. لليمن: 9 أرقام تبدأ بـ 7 */
export function validatePhone(countryCode: string, local: string): PhoneCheck {
  const cc = digitsOnly(countryCode)
  if (!cc || cc.length > 4) return { ok: false, error: 'مفتاح الدولة غير صحيح' }
  const intl = buildIntlNumber(cc, local)
  const nat = intl.slice(cc.length)
  if (!nat) return { ok: false, error: 'يرجى إدخال رقم واتساب' }
  if (cc === '967') {
    if (!nat.startsWith('7')) return { ok: false, error: 'رقم الجوال اليمني يبدأ بـ 7، مثل 771234567' }
    if (nat.length < 9) return { ok: false, error: `${lacking(9 - nat.length)}. الرقم اليمني 9 أرقام، مثل 771234567` }
    if (nat.length > 9) return { ok: false, error: `${extra(nat.length - 9)}. الرقم اليمني 9 أرقام، مثل 771234567` }
  } else if (nat.length < 6 || nat.length > 13) {
    return { ok: false, error: 'رقم واتساب غير صحيح' }
  }
  return { ok: true, intl }
}

/** عرض الرقم الدولي بشكل مقروء: +967 784 385 655 */
export function formatIntl(intl: string, cc?: string): string {
  const d = digitsOnly(intl)
  if (!d) return ''
  const code = cc && d.startsWith(cc) ? cc : d.startsWith('967') ? '967' : d.slice(0, Math.min(3, d.length - 6))
  const rest = d.slice(code.length)
  const groups = rest.replace(/(\d{3})(?=\d)/g, '$1 ')
  return `+${code} ${groups}`.trim()
}

/** إخفاء جزئي للرقم: +967 77*****00 */
export function maskPhone(intl: string): string {
  const d = digitsOnly(intl)
  if (d.length < 6) return '***'
  const cc = d.startsWith('967') ? '967' : d.slice(0, 3)
  const rest = d.slice(cc.length)
  return `+${cc} ${rest.slice(0, 2)}${'*'.repeat(Math.max(1, rest.length - 4))}${rest.slice(-2)}`
}

export function maskName(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '***'
  const first = parts[0]
  const rest = parts.slice(1).map((p) => p[0] + '***')
  return [first, ...rest].join(' ')
}

export function waLink(intlNumber: string, text?: string): string {
  const n = digitsOnly(intlNumber)
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export const PHONE_CODES: [string, string][] = [
  ['967', 'اليمن'], ['966', 'السعودية'], ['971', 'الإمارات'], ['968', 'عُمان'], ['974', 'قطر'], ['965', 'الكويت'], ['973', 'البحرين'],
  ['20', 'مصر'], ['962', 'الأردن'], ['964', 'العراق'], ['249', 'السودان'], ['90', 'تركيا'], ['60', 'ماليزيا'], ['44', 'بريطانيا'], ['1', 'أمريكا/كندا'],
]

/** يفصل الرقم الدولي المحفوظ إلى مفتاح دولة ورقم محلي */
export function splitIntl(intl: string): { code: string; local: string } {
  const codes = PHONE_CODES.map(([c]) => c).sort((a, b) => b.length - a.length)
  const code = codes.find((c) => intl.startsWith(c)) || ''
  return { code, local: code ? intl.slice(code.length) : intl }
}

/** مفتاح الدولة إن كُتب الرقم بصيغته الدولية (+966… أو 00966…)، وإلا فارغ */
export function dialCodeOf(raw: string): string {
  const t = toLatinDigits(raw || '').trim()
  if (!/^(\+|00)/.test(t)) return ''
  const { code, local } = splitIntl(digitsOnly(t).replace(/^00/, ''))
  return local.length >= 6 ? code : ''
}

/** رقم مكتوب كاملاً بصيغة دولة غير المختارة: الدول المحتملة له (05 للسعودية والإمارات، 7 بتسعة أرقام لليمن) */
export function phoneMismatch(countryCode: string, local: string): string[] {
  const cc = digitsOnly(countryCode)
  if (dialCodeOf(local)) return []
  const n = digitsOnly(local)
  if (cc === '967' && /^0?5\d{8}$/.test(n)) return ['966', '971']
  if (['966', '971'].includes(cc) && /^0?7\d{8}$/.test(n)) return ['967']
  return []
}

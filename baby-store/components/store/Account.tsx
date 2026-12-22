'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AlertCircle, LogOut, MailCheck } from 'lucide-react'
import { useStore } from './StoreProvider'
import { formatIntl, PHONE_CODES } from '@/lib/shared/phone'

async function post(path: string, body: unknown) {
  const r = await fetch(`/api/account/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(d.error || 'تعذر إتمام العملية'), { code: d.code as string | undefined, fieldErrors: (d.fieldErrors || {}) as Record<string, string> })
  return d
}

function Err({ text }: { text?: string }) {
  return text ? (
    <span className="err" role="alert">
      {text}
    </span>
  ) : null
}

type Pending = { id: string; email: string }
const WAIT = 60

/** إدخال رمز التأكيد الواصل على الإيميل. لا يُنشأ الحساب قبله */
function VerifyCode({ pending, onDone, onBack }: { pending: Pending; onDone: () => void; onBack: () => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [wait, setWait] = useState(WAIT)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [])
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const send = async (value: string) => {
    if (busy || value.length !== 6) return
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await post('verify', { id: pending.id, code: value })
      onDone()
    } catch (err) {
      const e = err as Error & { fieldErrors?: Record<string, string> }
      setError(e.fieldErrors?.code || e.message)
      setCode('')
      setBusy(false)
      setTimeout(() => input.current?.focus(), 30)
    }
  }
  const resend = async () => {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await post('resend', { id: pending.id })
      setInfo('أرسلنا رمزاً جديداً. الرمز السابق لم يعد صالحاً')
      setWait(WAIT)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="card stack verify"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        send(code)
      }}
    >
      <span className="verify__icon"><MailCheck size={26} /></span>
      <div>
        <h2>اكتب رمز التأكيد</h2>
        <p className="muted">
          أرسلنا رمزاً من 6 أرقام إلى <bdi dir="ltr">{pending.email}</bdi>
        </p>
      </div>
      <div className="field">
        <label htmlFor="acc-code" className="sr-only">رمز التأكيد</label>
        <input
          ref={input}
          id="acc-code"
          className="input verify__code num"
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={12}
          placeholder="••••••"
          value={code}
          aria-invalid={!!error}
          onChange={(e) => {
            const v = e.target.value.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '').slice(0, 6)
            setCode(v)
            if (v.length === 6) send(v)
          }}
        />
        <Err text={error || undefined} />
        {info && <span className="hint" role="status">{info}</span>}
      </div>
      <button type="submit" className="btn btn--lg btn--block" disabled={busy || code.length !== 6}>
        {busy ? <span className="spinner" style={{ width: 18, height: 18 }} /> : 'تأكيد وإنشاء الحساب'}
      </button>
      <div className="verify__more">
        <button type="button" className="btn btn--ghost btn--sm" disabled={busy || wait > 0} onClick={resend}>
          {wait > 0 ? <>إعادة الإرسال بعد <span className="num">{wait}</span> ثانية</> : 'أرسل رمزاً جديداً'}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={onBack}>
          تعديل بياناتي
        </button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>لم يصلك؟ تأكد من مجلد الرسائل غير المرغوبة (Spam).</p>
    </form>
  )
}

export function AccountAuth({ next, defaultPhoneCode }: { next: string | null; defaultPhoneCode: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [phoneCode, setPhoneCode] = useState(defaultPhoneCode)
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const finish = () => {
    router.replace(next || '/account')
    router.refresh()
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setFieldErrors({})
    try {
      if (mode === 'login') await post('login', { phoneCode, phone, password })
      else {
        const r = await post('register', { phoneCode, phone, password, name, email, website })
        if (r.step === 'verify') {
          setPending({ id: r.id, email: r.email })
          setBusy(false)
          return
        }
      }
      finish()
    } catch (err) {
      setError((err as Error).message)
      setFieldErrors((err as { fieldErrors?: Record<string, string> }).fieldErrors || {})
      setBusy(false)
    }
  }

  if (pending) return <VerifyCode pending={pending} onDone={finish} onBack={() => setPending(null)} />

  return (
    <div className="card stack">
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-on' : ''} onClick={() => setMode('login')}>
          تسجيل الدخول
        </button>
        <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'is-on' : ''} onClick={() => setMode('register')}>
          حساب جديد
        </button>
      </div>
      {error && (
        <div className="notice notice--danger" role="alert">
          <AlertCircle size={18} /> <span>{error}</span>
        </div>
      )}
      <form className="stack" onSubmit={submit} noValidate>
        {mode === 'register' && (
          <div className="field">
            <label htmlFor="acc-name">الاسم الكامل</label>
            <input id="acc-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            <Err text={fieldErrors.name} />
          </div>
        )}
        <div className="field">
          <label htmlFor="acc-phone">رقم واتساب</label>
          <div className="phone-input">
            <select className="select" aria-label="مفتاح الدولة" value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)}>
              {PHONE_CODES.map(([c, n]) => (
                <option key={c} value={c}>
                  +{c} {n}
                </option>
              ))}
            </select>
            <input id="acc-phone" className="input" dir="ltr" inputMode="tel" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="7XXXXXXXX" />
          </div>
          <Err text={fieldErrors.phone} />
        </div>
        {mode === 'register' && (
          <div className="field">
            <label htmlFor="acc-email">الإيميل</label>
            <input id="acc-email" className="input" type="email" dir="ltr" autoComplete="email" placeholder="name@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Err text={fieldErrors.email} />
          </div>
        )}
        {mode === 'register' && (
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="acc-website">اترك هذا الحقل فارغاً</label>
            <input id="acc-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
        )}
        <div className="field">
          <label htmlFor="acc-pass">كلمة المرور</label>
          <input
            id="acc-pass"
            className="input"
            type="password"
            dir="ltr"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === 'register' && !fieldErrors.password && <span className="hint">8 أحرف أو أرقام على الأقل</span>}
          <Err text={fieldErrors.password} />
        </div>
        <button type="submit" className="btn btn--lg btn--block" disabled={busy}>
          {busy ? <span className="spinner" style={{ width: 18, height: 18 }} /> : mode === 'login' ? 'دخول' : 'إنشاء الحساب'}
        </button>
        {mode === 'login' ? (
          <p className="small muted" style={{ marginBottom: 0 }}>
            نسيت كلمة المرور؟ تواصل معنا عبر واتساب من نفس الرقم وسنساعدك في تعيين كلمة جديدة.
          </p>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            سنحفظ اسمك وعنوانك بعد أول طلب، وتظهر طلباتك في حسابك. يمكنك أيضاً الطلب كزائر بدون حساب.
          </p>
        )}
      </form>
    </div>
  )
}

type Profile = { name: string; phone: string; email: string; emailVerified: boolean; country: string; city: string }

export function AccountProfile({ account, countries }: { account: Profile; countries: string[] }) {
  const router = useRouter()
  const { toast } = useStore()
  const [p, setP] = useState(account)
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ current: '', next: '' })
  const set = (k: 'name' | 'country' | 'city', v: string) => setP((x) => ({ ...x, [k]: v }))

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      toast(ok)
      router.refresh()
    } catch (e) {
      toast((e as Error).message, { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const input = (k: 'name' | 'country' | 'city', label: string) => (
    <div className="field">
      <label htmlFor={`p-${k}`}>{label}</label>
      <input id={`p-${k}`} className="input" value={p[k]} onChange={(e) => set(k, e.target.value)} />
    </div>
  )

  return (
    <div className="stack">
      <section className="card stack">
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>بياناتي</h2>
        <p className="small muted" style={{ margin: 0 }}>
          رقم واتساب: <b dir="ltr">{formatIntl(p.phone)}</b>
          {p.email && (
            <span style={{ display: 'block', overflowWrap: 'anywhere' }}>
              الإيميل: <b dir="ltr">{p.email}</b>{p.emailVerified && ' (مؤكد)'}
            </span>
          )}
        </p>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => post('profile', { name: p.name, country: p.country, city: p.city }), 'تم حفظ بياناتك')
          }}
        >
          {input('name', 'الاسم الكامل')}
          <div className="field">
            <label htmlFor="p-country">الدولة</label>
            {countries.length ? (
              <select id="p-country" className="select" value={p.country} onChange={(e) => set('country', e.target.value)}>
                <option value="">—</option>
                {Array.from(new Set([...countries, ...(p.country ? [p.country] : [])])).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <input id="p-country" className="input" value={p.country} onChange={(e) => set('country', e.target.value)} />
            )}
          </div>
          {input('city', 'المدينة')}
          <button type="submit" className="btn" disabled={busy}>
            حفظ البيانات
          </button>
        </form>
      </section>
      <section className="card stack">
        <h2 style={{ fontSize: '1.05rem', margin: 0 }}>تغيير كلمة المرور</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              await post('password', pw)
              setPw({ current: '', next: '' })
            }, 'تم تغيير كلمة المرور')
          }}
        >
          <input className="input" type="password" dir="ltr" placeholder="كلمة المرور الحالية" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <input className="input" type="password" dir="ltr" placeholder="كلمة المرور الجديدة" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <button type="submit" className="btn btn--ghost" disabled={busy || !pw.current || !pw.next}>
            تغيير
          </button>
        </form>
      </section>
      <button
        type="button"
        className="btn btn--ghost"
        onClick={() =>
          run(async () => {
            await post('logout', {})
            router.replace('/')
          }, 'تم تسجيل الخروج')
        }
      >
        <LogOut size={18} /> تسجيل الخروج
      </button>
    </div>
  )
}

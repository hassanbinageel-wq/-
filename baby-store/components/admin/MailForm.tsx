'use client'

import { useState } from 'react'
import { Send } from 'lucide-react'
import { api, confirmAction, Field, useAction } from './ui'

export type MailState = { on: boolean; host: string; port: number; user: string }
const GMAIL = 'smtp.gmail.com'

/** البريد الذي تُرسل منه رموز تأكيد حسابات العملاء */
export function MailForm({ state }: { state: MailState }) {
  const [kind, setKind] = useState<'gmail' | 'domain'>(state.on && state.host !== GMAIL ? 'domain' : 'gmail')
  const [f, setF] = useState({ host: state.host === GMAIL ? '' : state.host, port: state.port === 587 ? 587 : 465, user: state.user, pass: '' })
  const [to, setTo] = useState('')
  const { run, busy } = useAction()
  const gmail = kind === 'gmail'
  return (
    <div className="a-card a-form" style={{ maxWidth: 640 }}>
      <div className="a-row">
        <h2 style={{ margin: 0 }}>إيميل رموز التأكيد</h2>
        <span className={`a-badge ${state.on ? 'a-badge--ok' : 'a-badge--warn'}`}>{state.on ? 'يعمل' : 'غير مضبوط'}</span>
      </div>
      <p style={{ margin: 0 }}>
        {state.on ? (
          <>كل عميل جديد يصله رمز من <bdi dir="ltr">{state.user}</bdi>، ولا يُنشأ حسابه إلا بعد كتابته.</>
        ) : (
          'عند ضبطه يصل كل عميل جديد رمز على إيميله، ولا يُنشأ حسابه إلا بعد كتابته. وحتى تضبطه يُنشأ الحساب مباشرة بدون رمز.'
        )}
      </p>
      <form
        className="a-form"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => api('PUT', 'mail', { host: gmail ? GMAIL : f.host, port: gmail ? 465 : f.port, user: f.user, pass: f.pass }).then(() => setF((x) => ({ ...x, pass: '' }))), 'تم حفظ البريد، ورمز التأكيد مفعّل')
        }}
      >
        <Field label="نوع البريد">
          <select className="a-select" value={kind} onChange={(e) => setKind(e.target.value as 'gmail' | 'domain')}>
            <option value="gmail">Gmail</option>
            <option value="domain">بريد دومين المتجر</option>
          </select>
        </Field>
        {!gmail && (
          <div className="a-form a-form--2">
            <Field label="عنوان الخادم (SMTP)" hint="تجده عند شركة الدومين">
              <input className="a-input" dir="ltr" placeholder="smtp.example.com" value={f.host} onChange={(e) => setF({ ...f, host: e.target.value })} />
            </Field>
            <Field label="المنفذ">
              <select className="a-select" dir="ltr" value={f.port} onChange={(e) => setF({ ...f, port: Number(e.target.value) })}>
                <option value={465}>465</option>
                <option value={587}>587</option>
              </select>
            </Field>
          </div>
        )}
        <Field label="الإيميل">
          <input className="a-input" dir="ltr" type="email" autoComplete="off" value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} />
        </Field>
        <Field
          label={gmail ? 'كلمة مرور التطبيقات' : 'كلمة مرور البريد'}
          hint={gmail ? 'ليست كلمة مرور حسابك. أنشئها من myaccount.google.com/apppasswords بعد تفعيل التحقق بخطوتين' : 'تُحفظ مشفّرة في الخادم ولا تُعرض هنا مرة أخرى'}
        >
          <input className="a-input" dir="ltr" type="password" autoComplete="new-password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} />
        </Field>
        <div className="a-row">
          <button type="submit" className="a-btn" disabled={busy || !f.user || !f.pass || (!gmail && !f.host)}>
            حفظ
          </button>
          {state.on && (
            <button type="button" className="a-btn a-btn--ghost a-btn--del" disabled={busy} onClick={() => confirmAction('إيقاف البريد؟ ستُنشأ الحسابات الجديدة بدون رمز تأكيد.') && run(() => api('DELETE', 'mail'), 'أُوقف البريد')}>
              إيقاف
            </button>
          )}
        </div>
      </form>
      {state.on && (
        <form
          className="a-form"
          style={{ borderTop: '1px solid var(--a-border)', paddingTop: '1rem' }}
          onSubmit={(e) => {
            e.preventDefault()
            run(() => api('POST', 'mail/test', { to }), 'أُرسلت الرسالة. افتح إيميلك')
          }}
        >
          <Field label="أرسل رسالة تجربة إلى">
            <input className="a-input" dir="ltr" type="email" placeholder="name@gmail.com" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="a-row">
            <button type="submit" className="a-btn a-btn--soft" disabled={busy || !to}>
              <Send size={16} /> إرسال تجربة
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

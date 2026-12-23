'use client'

import { useState } from 'react'
import { api, useAction, useAdmin, confirmAction, Field, MoneyInput } from './ui'
import { POINTS_LABELS } from '@/lib/shared/constants'

export function CustomerNotes({ id, notes }: { id: number; notes: string }) {
  const [v, setV] = useState(notes)
  const { run, busy } = useAction()
  return (
    <div className="a-card a-form">
      <h2 style={{ margin: 0 }}>ملاحظات داخلية عن العميل</h2>
      <textarea className="a-textarea" aria-label="ملاحظات داخلية عن العميل" value={v} onChange={(e) => setV(e.target.value)} />
      <button type="button" className="a-btn a-btn--soft" disabled={busy || v === notes} onClick={() => run(() => api('POST', `customers/${id}/notes`, { notes: v }), 'تم الحفظ')}>
        حفظ
      </button>
    </div>
  )
}

export function CustomerAccountBox({ account }: { account: { id: number; email: string | null; verified: boolean; created: string; lastLogin: string | null } | null }) {
  const [pw, setPw] = useState('')
  const { run, busy } = useAction()
  if (!account) {
    return (
      <div className="a-card">
        <h2 style={{ margin: 0 }}>حساب العميل</h2>
        <p className="small muted" style={{ marginBottom: 0 }}>لم ينشئ العميل حساباً في المتجر بهذا الرقم.</p>
      </div>
    )
  }
  return (
    <div className="a-card a-form">
      <h2 style={{ margin: 0 }}>حساب العميل</h2>
      <p className="small" style={{ margin: 0 }}>
        أُنشئ في {account.created}
        {account.lastLogin ? ` — آخر دخول ${account.lastLogin}` : ''}
        {account.email && (
          <span style={{ display: 'block', overflowWrap: 'anywhere' }}>
            الإيميل: <bdi dir="ltr">{account.email}</bdi> <span className={`a-badge ${account.verified ? 'a-badge--ok' : 'a-badge--warn'}`}>{account.verified ? 'مؤكد' : 'غير مؤكد'}</span>
          </span>
        )}
      </p>
      <p className="small muted" style={{ margin: 0 }}>
        إذا نسي العميل كلمة المرور: تأكد أنه يراسلك من نفس رقم الحساب عبر واتساب، ثم اكتب له كلمة مؤقتة وأرسلها له ليغيّرها من صفحة حسابه.
      </p>
      <input className="a-input" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="كلمة مرور جديدة (8 أحرف على الأقل)" autoComplete="off" />
      <button
        type="button"
        className="a-btn a-btn--soft"
        disabled={busy || pw.length < 8}
        onClick={() => confirmAction('تعيين كلمة مرور جديدة وإخراج العميل من أجهزته؟') && run(() => api('POST', `customer-accounts/${account.id}/password`, { password: pw }).then(() => setPw('')), 'تم تعيين كلمة المرور')}
      >
        تعيين كلمة مرور جديدة
      </button>
    </div>
  )
}

export function CustomerPoints({ accountId, balance, history, editable }: {
  accountId: number
  balance: number
  history: { id: number; points: number; kind: keyof typeof POINTS_LABELS; order_number: string | null; note: string | null; at: string }[]
  editable: boolean
}) {
  const { money } = useAdmin()
  const [n, setN] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const { run, busy } = useAction()
  const send = (points: number) =>
    run(() => api('POST', `customer-accounts/${accountId}/points`, { points, note }).then(() => {
      setN(null)
      setNote('')
    }), points > 0 ? 'أُضيف الرصيد' : 'خُصم من الرصيد')
  return (
    <div className="a-card a-form">
      <h2 style={{ margin: 0 }}>
        الرصيد: <span className="num">{money(balance)}</span>
      </h2>
      {history.length > 0 && (
        <ul className="small" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {history.map((h) => (
            <li key={h.id} style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
              <span>
                {POINTS_LABELS[h.kind]}{h.order_number && <bdi> {h.order_number}</bdi>}
                {h.note && `: ${h.note}`} <span className="muted" style={{ display: 'block' }}>{h.at}</span>
              </span>
              <b className="num">{h.points > 0 ? '+' : ''}{money(h.points)}</b>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <>
          <Field label="المبلغ">
            <MoneyInput value={n} allowEmpty onChange={setN} />
          </Field>
          <Field label="السبب (اختياري)">
            <input className="a-input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="a-row">
            <button type="button" className="a-btn a-btn--soft" disabled={busy || !n} onClick={() => send(n!)}>
              إضافة
            </button>
            <button type="button" className="a-btn a-btn--ghost" disabled={busy || !n} onClick={() => send(-n!)}>
              خصم
            </button>
          </div>
        </>
      )}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { Store } from 'lucide-react'
import { api, Field, Modal, MoneyInput, useAction, useAdmin } from './ui'

/** العميل اشترى من المحل واستخدم رصيده: يُخصم ويُسجل باليوم والوقت */
export function SpendBalance({ accountId, name, balance }: { accountId: number; name?: string; balance: number }) {
  const { money } = useAdmin()
  const { run, busy } = useAction()
  const [open, setOpen] = useState(false)
  const [n, setN] = useState<number | null>(balance)
  const [note, setNote] = useState('')
  if (balance <= 0) return null
  const over = !!n && n > balance
  return (
    <>
      <button type="button" className="a-btn a-btn--soft a-btn--sm" onClick={() => { setN(balance); setNote(''); setOpen(true) }}>
        <Store size={15} /> استخدمه في المحل
      </button>
      {open && (
        <Modal title="استخدام الرصيد في المحل" onClose={() => setOpen(false)}>
          <div className="a-form">
            <p style={{ margin: 0 }}>
              {name ? <><b>{name}</b> — </> : null}رصيده الحين <b className="num">{money(balance)}</b>
            </p>
            <Field label="كم استخدم؟">
              <MoneyInput value={n} allowEmpty onChange={setN} />
            </Field>
            <Field label="ملاحظة (اختياري)">
              <input className="a-input" value={note} maxLength={200} placeholder="مثال: عطر ورد من المحل" onChange={(e) => setNote(e.target.value)} />
            </Field>
            {over ? (
              <div className="a-notice a-notice--warn small"><div>المبلغ أكبر من رصيده</div></div>
            ) : (
              <div className="a-notice small"><div>يبقى له {money(balance - (n || 0))}. ويُسجل اليوم والوقت تلقائياً.</div></div>
            )}
            <button
              type="button"
              className="a-btn"
              disabled={busy || !n || over}
              onClick={() => run(() => api('POST', `customer-accounts/${accountId}/spend`, { amount: n, note }).then(() => setOpen(false)), 'سُجّل استخدام الرصيد')}
            >
              تأكيد الاستخدام
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

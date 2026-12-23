'use client'

import { useEffect, useState } from 'react'
import { Ban, Check, ChevronDown, Lock, Plus, RefreshCw } from 'lucide-react'
import { api, OrderStatusBadge, useAction, useAdmin } from './ui'
import { ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, STOCK_STATE_LABELS, type OrderStatus } from '@/lib/shared/constants'
import type { Props as OrderProps } from './OrderDetail'

type Step = { label: string; done: boolean; button: string; hint: string; allowed: boolean; denied: string; act: () => void; needsTransfer?: boolean }

/** بطاقة واحدة لحالة الطلب: زر للخطوة التالية فقط، والتغيير اليدوي مطوي تحته */
export function NextStep({ p, onPayment, onShip, onCancel, onRereserve, busyOuter }: { p: OrderProps; onPayment: () => void; onShip: () => void; onCancel: () => void; onRereserve: () => void; busyOuter: boolean }) {
  const { o, perms, summary } = p
  const { money } = useAdmin()
  const { run, busy: busyInner } = useAction()
  const busy = busyInner || busyOuter
  const [manual, setManual] = useState(false)
  const [status, setStatus] = useState(o.status)
  const [note, setNote] = useState('')
  useEffect(() => setStatus(o.status), [o.status])

  if (o.status === 'cancelled') {
    return (
      <section className="a-card">
        <h2>حالة الطلب</h2>
        <p style={{ margin: 0 }}>
          <OrderStatusBadge status={o.status} /> {o.cancel_reason && <span className="small muted">— {o.cancel_reason}</span>}
        </p>
      </section>
    )
  }

  const setTo = (to: OrderStatus, ok: string) => run(() => api('POST', `orders/${o.id}/status`, { status: to }), ok)
  const at = ORDER_STATUSES.indexOf(o.status)
  const reached = (s: OrderStatus) => at >= ORDER_STATUSES.indexOf(s)
  const due = Math.max(0, summary.balance)
  const refunded = o.payment_status === 'refunded'
  const paid = o.payment_status === 'paid' || o.payment_status === 'partially_refunded' || refunded
  const noOrders = 'هذه الخطوة من صلاحية موظف الطلبات'

  const steps: Step[] = [
    {
      label: 'التحويل',
      // مدفوع لكن لم يؤكَّد بعد (أكد الدفع من لا يملك صلاحية الطلبات)
      done: paid && reached('confirmed'),
      ...(paid
        ? { button: 'تأكيد الطلب', hint: 'التحويل مسجل، والطلب ينتظر التأكيد', allowed: perms.orders, denied: noOrders, act: () => setTo('confirmed', 'تم تأكيد الطلب') }
        : {
            // لا يُضغط إلا بعد تسجيل التحويل كاملاً، كي يبقى لكل تأكيد تحويل مسجل
            needsTransfer: due > 0,
            button: `استلمت التحويل — ${money(due > 0 ? due : o.total)}`,
            hint:
              due > 0
                ? summary.received > 0
                  ? `مسجل ${money(summary.received)}، وباقي ${money(due)}. سجّل الباقي ليُفتح الزر`
                  : 'سجّل التحويل أولاً ليُفتح الزر'
                : `المبلغ مسجل كاملاً، ويصير ${perms.orders && o.status === 'pending' ? 'الطلب مؤكداً ومدفوعاً' : 'الدفع مدفوعاً بالكامل'}`,
            allowed: perms.payments,
            denied: 'بانتظار تأكيد التحويل من مراجع المدفوعات',
            act: () => run(() => api('POST', `orders/${o.id}/confirm-transfer`), 'تم تأكيد الدفع'),
          }),
    },
    { label: 'التجهيز', done: reached('preparing'), button: 'بدأت التجهيز', hint: 'يشوف العميل: قيد التجهيز', allowed: perms.orders, denied: noOrders, act: () => setTo('preparing', 'الطلب قيد التجهيز') },
    ...(o.fulfillment === 'pickup'
      ? []
      : [{ label: 'الشحن', done: reached('shipped'), button: 'شحنته', hint: 'وتكتب رقم التتبع إن وُجد', allowed: perms.orders, denied: noOrders, act: onShip }]),
    {
      label: 'التسليم',
      done: reached('completed'),
      button: o.fulfillment === 'pickup' ? 'استلمه العميل' : 'وصل للعميل',
      hint: 'يصير الطلب مكتملاً',
      allowed: perms.orders,
      denied: noOrders,
      act: () => setTo('completed', 'اكتمل الطلب'),
    },
  ]
  const current = refunded ? -1 : steps.findIndex((s) => !s.done)
  const step = steps[current]
  const released = o.stock_state === 'released'

  const saveManual = () =>
    run(async () => {
      await api('POST', `orders/${o.id}/status`, { status, note: note || undefined })
      setNote('')
      setManual(false)
    }, 'تم تحديث حالة الطلب')

  return (
    <section className="a-card a-next" aria-label="حالة الطلب">
      <ol className="a-steps">
        {steps.map((s, i) => (
          <li key={s.label} data-done={s.done || undefined} aria-current={i === current ? 'step' : undefined}>
            <i>{s.done ? <Check size={15} strokeWidth={3} aria-label="تم" /> : i + 1}</i>
            {s.label}
          </li>
        ))}
      </ol>
      {!step ? (
        <p className="a-next__hint">{refunded ? 'المبلغ مسترد بالكامل' : 'اكتمل الطلب'}</p>
      ) : released ? (
        <>
          <button type="button" className="a-btn a-next__go" disabled={busy} onClick={onRereserve}>
            <RefreshCw size={17} /> إعادة حجز المنتجات
          </button>
          <p className="a-next__hint">انتهى الحجز. نتأكد من توفر الكمية أولاً، ثم تكمل الطلب</p>
        </>
      ) : step.allowed ? (
        <>
          {step.needsTransfer && (
            <button type="button" className="a-btn a-btn--ok a-next__go" disabled={busy} onClick={onPayment}>
              <Plus size={18} /> تسجيل تحويل مستلم
            </button>
          )}
          <button type="button" className="a-btn a-next__go" disabled={busy || step.needsTransfer} aria-describedby="next-hint" onClick={step.act}>
            {step.needsTransfer && <Lock size={16} />} {step.button}
          </button>
          <p className="a-next__hint" id="next-hint">{step.hint}</p>
        </>
      ) : (
        <p className="a-next__hint">{step.denied}</p>
      )}
      {perms.orders && (
        <>
          <button type="button" className="a-next__more" aria-expanded={manual} onClick={() => setManual(!manual)}>
            {o.status === 'completed' ? 'تغيير يدوي' : 'تغيير يدوي أو إلغاء الطلب'} <ChevronDown size={15} />
          </button>
          {manual && (
            <div className="a-form">
              <select className="a-select" aria-label="حالة الطلب" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                {ORDER_STATUSES.filter((s) => s !== 'cancelled').map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <input className="a-input" aria-label="ملاحظة داخلية" placeholder="ملاحظة داخلية (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
              {status !== 'pending' && !paid && status !== o.status && (
                <div className="a-notice a-notice--warn small">تنبيه: لم يتم تأكيد الدفع بعد ({PAYMENT_STATUS_LABELS[o.payment_status]}).</div>
              )}
              <div className="a-row">
                <button type="button" className="a-btn a-btn--soft a-grow" disabled={busy || status === o.status} onClick={saveManual}>
                  حفظ الحالة
                </button>
                {o.status !== 'completed' && (
                  <button type="button" className="a-btn a-btn--ghost a-btn--del" onClick={onCancel}>
                    <Ban size={15} /> إلغاء الطلب
                  </button>
                )}
              </div>
              <p className="small muted" style={{ margin: 0 }}>المخزون: {STOCK_STATE_LABELS[o.stock_state]}</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}

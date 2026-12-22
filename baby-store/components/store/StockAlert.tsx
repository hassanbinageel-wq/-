'use client'

import { useState } from 'react'
import { BellRing, Check } from 'lucide-react'
import { useStore } from './StoreProvider'
import { PHONE_CODES } from '@/lib/shared/phone'

/** «أعلمني إذا توفّر»: يظهر مكان الشراء عندما ينفد المنتج أو الخيار المحدد */
export function StockAlert({ productId, variantId, optionText }: { productId: number; variantId: number | null; optionText: string }) {
  const { config } = useStore()
  const [code, setCode] = useState(config.defaultPhoneCode)
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [doneFor, setDoneFor] = useState<string | null>(null)
  const id = `alert-${productId}`
  const target = `${productId}:${variantId ?? 0}`

  if (doneFor === target) {
    return (
      <div className="notice notice--ok stock-alert" role="status">
        <Check size={18} /> <span>سجّلنا رقمك. سنراسلك على واتساب عند توفره{optionText ? ` (${optionText})` : ''}.</span>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const r = await fetch('/api/stock-alert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, variantId, phoneCode: code, phone }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'تعذر التسجيل، حاول مرة أخرى')
      setDoneFor(target)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stock-alert card stack" onSubmit={submit} noValidate>
      <b className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <BellRing size={18} aria-hidden /> <span>أعلمني إذا توفّر{optionText ? ` (${optionText})` : ''}</span>
      </b>
      <div className="field">
        <label htmlFor={id}>رقم واتساب</label>
        <div className="phone-input">
          <select className="select" aria-label="مفتاح الدولة" value={code} onChange={(e) => setCode(e.target.value)}>
            {PHONE_CODES.map(([c, n]) => (
              <option key={c} value={c}>
                +{c} {n}
              </option>
            ))}
          </select>
          <input id={id} className="input" dir="ltr" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!error} aria-describedby={`${id}-hint`} />
        </div>
        {error ? (
          <span className="err" role="alert" id={`${id}-hint`}>
            {error}
          </span>
        ) : (
          <span className="hint" id={`${id}-hint`}>
            نستخدم رقمك لهذا التنبيه فقط، ثم نحذفه.
          </span>
        )}
      </div>
      <button type="submit" className="btn btn--block" disabled={busy || !phone.trim()}>
        {busy ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <BellRing size={18} aria-hidden />} أعلمني
      </button>
    </form>
  )
}

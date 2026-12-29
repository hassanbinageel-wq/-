'use client'

import { useState } from 'react'
import { AlertCircle, Check } from 'lucide-react'
import { digitsOnly, dialCodeOf, PHONE_CODES, phoneMismatch, splitIntl, validatePhone } from '@/lib/shared/phone'

/**
 * رقم واتساب مع مفتاح الدولة. إن كان الرقم لا يطابق الدولة المختارة ينبه العميل فوراً ويعرض تصحيحها بضغطة،
 * لأن الرقم الخاطئ يعني أن المتجر لن يصل إليه (ولن تُحفظ سلته).
 */
export function PhoneInput({
  id, code, phone, onChange, error, hint, placeholder,
}: {
  id: string
  code: string
  phone: string
  onChange: (v: { code: string; phone: string }) => void
  /** خطأ من النموذج نفسه (عند الإرسال) */
  error?: string | null
  hint?: string
  placeholder?: string
}) {
  const [left, setLeft] = useState(false)
  const suggest = phoneMismatch(code, phone)
  const check = validatePhone(code, phone)
  const message = suggest.length ? null : error || (left && digitsOnly(phone) && !check.ok ? check.error : null)
  const name = (c: string) => PHONE_CODES.find(([x]) => x === c)?.[1] || ''
  const type = (v: string) => {
    setLeft(false)
    onChange({ code, phone: v })
  }
  const leave = () => {
    setLeft(true)
    // رقم كُتب أو لُصق بصيغته الدولية: نأخذ دولته منه
    const full = dialCodeOf(phone)
    if (full) onChange({ code: full, phone: splitIntl(digitsOnly(phone).replace(/^00/, '')).local })
  }
  return (
    <>
      <div className={`phone-input ${check.ok && !message && !suggest.length ? 'is-ok' : ''}`}>
        <select className="select" aria-label="مفتاح الدولة" value={code} onChange={(e) => onChange({ code: e.target.value, phone })}>
          {PHONE_CODES.map(([c, n]) => (
            <option key={c} value={c}>
              +{c} {n}
            </option>
          ))}
        </select>
        <input
          id={id} className="input" dir="ltr" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} placeholder={placeholder}
          onChange={(e) => type(e.target.value)} onBlur={leave} aria-invalid={!!(message || suggest.length)} aria-describedby={`${id}-msg`}
        />
        {check.ok && !message && !suggest.length && <Check size={18} className="phone-input__ok" aria-hidden="true" />}
      </div>
      <div id={`${id}-msg`} className="phone-msg" role={message || suggest.length ? 'alert' : undefined}>
        {suggest.length > 0 ? (
          <>
            <span className="err">هذا الرقم ليس من {name(code)}. اختر دولته:</span>
            <span className="phone-msg__fix">
              {suggest.map((c) => (
                <button key={c} type="button" className="btn btn--soft btn--sm" onClick={() => onChange({ code: c, phone })}>
                  {name(c)} <bdi className="num" dir="ltr">+{c}</bdi>
                </button>
              ))}
            </span>
          </>
        ) : message ? (
          <span className="err">
            <AlertCircle size={16} aria-hidden="true" /> {message}
          </span>
        ) : (
          hint && <span className="hint">{hint}</span>
        )}
      </div>
    </>
  )
}

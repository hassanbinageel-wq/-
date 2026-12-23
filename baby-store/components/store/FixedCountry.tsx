import { COUNTRY } from '@/lib/shared/constants'

/** الدولة ثابتة: تُعرض للعميل ولا تُختار */
export function FixedCountry() {
  return (
    <div className="field">
      <span className="field__name">الدولة</span>
      <span className="input input--fixed">{COUNTRY}</span>
    </div>
  )
}

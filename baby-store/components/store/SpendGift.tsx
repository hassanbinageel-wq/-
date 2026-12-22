'use client'

import { Gift } from 'lucide-react'
import { useStore } from './StoreProvider'
import type { Quote } from '@/lib/shared/types'

/** شريط هدية المشتريات: كم بقي لها، ثم اسمها عند بلوغها */
export function SpendGiftBar({ gift }: { gift: Quote['spendGift'] | undefined }) {
  const { money } = useStore()
  if (!gift) return null
  const pct = gift.earned ? 100 : Math.max(4, Math.min(100, ((gift.threshold - gift.remaining) / gift.threshold) * 100))
  return (
    <div className="spend-gift" role="status">
      <div className="spend-gift__row">
        {gift.image ? <img src={gift.image} alt="" /> : <span className="spend-gift__icon"><Gift size={18} aria-hidden /></span>}
        <span className="small">
          {gift.earned ? (
            <>
              <b>هديتك معك: {gift.name}</b>
              <span className="muted">أُضيفت إلى طلبك مجاناً</span>
            </>
          ) : (
            <>
              <span>أضف <b className="num">{money(gift.remaining)}</b> وتصلك هدية مجانية</span>
              <span className="muted">{gift.name}</span>
            </>
          )}
        </span>
      </div>
      {!gift.earned && (
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}

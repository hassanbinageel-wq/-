'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useStore } from './StoreProvider'
import { useQuote } from './useQuote'
import { GiftBox } from './SpendGift'

const KEY = 'zh_gift_seen'
const SHOW_MS = 3000

/** يظهر لحظة بلوغ السلة مبلغ الهدية، ويختفي وحده بعد 3 ثوانٍ. مرة لكل بلوغ */
export function GiftPop() {
  const { cart, coupon, config, hydrated } = useStore()
  const { quote } = useQuote(cart, { coupon }, config.spendGift && hydrated)
  const [gift, setGift] = useState<{ name: string | null; image: string | null } | null>(null)
  const g = quote?.spendGift
  const earned = !!g?.earned
  const waiting = !cart.length || (!!g && !g.earned)

  useEffect(() => {
    try {
      if (waiting && hydrated) sessionStorage.removeItem(KEY)
      if (!earned || sessionStorage.getItem(KEY)) return
      sessionStorage.setItem(KEY, '1')
    } catch {
      if (!earned) return
    }
    setGift({ name: g!.name, image: g!.image })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earned, waiting, hydrated])

  useEffect(() => {
    if (!gift) return
    const t = setTimeout(() => setGift(null), SHOW_MS)
    return () => clearTimeout(t)
  }, [gift])

  if (!gift) return null
  return (
    <div className="gift-pop" onClick={() => setGift(null)}>
      <div className="gift-pop__card" role="status">
        <button type="button" className="icon-btn gift-pop__x" aria-label="إخفاء" onClick={() => setGift(null)}>
          <X size={20} />
        </button>
        {gift.image ? <img src={gift.image} alt="" /> : <GiftBox open />}
        <b className="gift-pop__t">مبروك، حصلت على هدية</b>
        <span>
          {gift.name || 'هدية مفاجأة منّا لك'} <b className="free">مجاناً</b>
        </span>
        <span className="small muted">أضفناها إلى طلبك</span>
        <span className="gift-pop__bar" aria-hidden="true" />
      </div>
    </div>
  )
}

'use client'

import Link from 'next/link'
import { Coins } from 'lucide-react'
import { useStore } from './StoreProvider'
import type { Quote } from '@/lib/shared/types'

const Bow = () => (
  <g fill="none" stroke="#d0a07c" strokeWidth="3.2" strokeLinejoin="round">
    <path d="M32 19c-3-9-15-11-15-4 0 5 9 5 15 4z" />
    <path d="M32 19c3-9 15-11 15-4 0 5-9 5-15 4z" />
    <circle cx="32" cy="19" r="1.4" />
  </g>
)

/** بوكس الهدية: مغلق، ثم ينفتح عند بلوغ المبلغ */
export function GiftBox({ open }: { open: boolean }) {
  return (
    <svg className="spend-gift__box" viewBox="0 0 64 64" aria-hidden="true">
      {open ? (
        <>
          <g transform="rotate(-14 32 20) translate(-3 -5)">
            <Bow />
            <rect className="lid" x="8" y="20" width="48" height="10" rx="3" />
            <rect className="rib" x="27.5" y="20" width="9" height="10" />
          </g>
          <path className="rib" d="M50 14l1.6 3.6 3.6 1.6-3.6 1.6-1.6 3.6-1.6-3.6-3.6-1.6 3.6-1.6z" />
          <circle className="rib" cx="58" cy="29" r="1.6" />
          <rect x="12" y="35" width="40" height="24" rx="4" />
          <rect className="rib" x="27.5" y="35" width="9" height="24" />
        </>
      ) : (
        <>
          <Bow />
          <rect x="12" y="29" width="40" height="29" rx="4" />
          <rect className="lid" x="8" y="20" width="48" height="11" rx="3" />
          <rect className="rib" x="27.5" y="20" width="9" height="38" />
        </>
      )}
    </svg>
  )
}

/**
 * بطاقة مكافآت السلة: هدية المبلغ (صورة المنتج إن اختاره المالك، وإلا بوكس الهدية)،
 * ثم الرصيد الذي يرجع للعميل من هذا الطلب.
 */
export function CartRewards({ quote, next = '/cart', onNavigate }: { quote: Quote | null | undefined; next?: string; onNavigate?: () => void }) {
  const { money } = useStore()
  const gift = quote?.spendGift
  const points = quote?.points?.earn ? quote.points : null
  if (!gift && !points) return null
  const pct = gift ? Math.max(4, Math.min(100, ((gift.threshold - gift.remaining) / gift.threshold) * 100)) : 0
  return (
    <div className="spend-gift" role="status">
      {gift && (
        <div className="spend-gift__row">
          {gift.image ? <img className="spend-gift__img" src={gift.image} alt="" /> : <GiftBox open={gift.earned} />}
          <span className="small">
            {gift.earned ? (
              <>
                <b>مبروك، هديتك معك</b>
                <span className="muted">{gift.name ? `${gift.name} —` : 'أُضيفت إلى طلبك'} <b className="free">مجاناً</b></span>
              </>
            ) : (
              <>
                <span>أضف <b className="num">{money(gift.remaining)}</b> وتصلك هدية <b className="free">مجانية</b></span>
                <span className="muted">{gift.name || 'هدية مفاجأة منّا لك'}</span>
              </>
            )}
          </span>
        </div>
      )}
      {gift && !gift.earned && (
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
      )}
      {points && (
        <div className="spend-gift__row spend-gift__points">
          <Coins size={20} aria-hidden="true" />
          <span className="small">
            <span>ويرجع لك <b className="num free">{money(points.earn)}</b> رصيداً</span>
            <span className="muted">تستخدمه خصماً في طلبك القادم</span>
            {!points.loggedIn && (
              <span className="muted">
                <Link className="link" href={`/account?next=${next}`} onClick={onNavigate}>سجّل دخولك</Link> ليُحفظ لك
              </span>
            )}
          </span>
        </div>
      )}
    </div>
  )
}

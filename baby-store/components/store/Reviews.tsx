import { BadgeCheck, Star } from 'lucide-react'
import type { Review } from '@/lib/server/reviews'

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value} من 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'is-on' : ''} aria-hidden="true" />
      ))}
    </span>
  )
}

const count = (n: number) => (n === 1 ? 'من رأي واحد' : n === 2 ? 'من رأيين' : `من ${n} ${n <= 10 ? 'آراء' : 'رأياً'}`)

const Item = ({ r }: { r: Review }) => (
  <li>
    <div className="review__head">
      <b>
        {r.name}
        {r.city && <span className="muted"> · {r.city}</span>}
      </b>
      <Stars value={r.rating} />
    </div>
    {r.body && <p>{r.body}</p>}
    <span className="review__ok">
      <BadgeCheck size={15} aria-hidden="true" /> اشترى المنتج فعلاً
    </span>
  </li>
)

/** آراء من اشترى المنتج. القسم لا يظهر قبل أول رأي معتمد */
export function Reviews({ data }: { data: { count: number; average: number; items: Review[] } }) {
  if (!data.count) return null
  return (
    <section className="reviews" aria-labelledby="reviews-t">
      <div className="reviews__top">
        <h2 id="reviews-t">آراء العملاء</h2>
        <span className="row" style={{ gap: 6 }}>
          <b className="num">{data.average.toFixed(1)}</b>
          <Star size={18} className="star-one" aria-hidden="true" />
          <span className="small muted">{count(data.count)}</span>
        </span>
      </div>
      <ul>
        {data.items.slice(0, 3).map((r) => (
          <Item key={r.id} r={r} />
        ))}
      </ul>
      {data.items.length > 3 && (
        <details>
          <summary className="btn btn--ghost btn--block">كل الآراء</summary>
          <ul>
            {data.items.slice(3).map((r) => (
              <Item key={r.id} r={r} />
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

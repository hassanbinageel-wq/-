'use client'

import { useState } from 'react'
import { Check, Star } from 'lucide-react'

type Item = { id: number; name: string; rating: number | null }

/** تقييم منتجات الطلب بعد اكتماله، من صفحة متابعة الطلب */
export function ReviewForm({ token, items }: { token: string; items: Item[] }) {
  return (
    <section className="card">
      <h2 style={{ fontSize: '1.1rem' }}>ايش رأيك في المنتجات؟</h2>
      <p className="small muted">يظهر مع رأيك اسمك الأول ومدينتك فقط.</p>
      {items.map((i) => (
        <One key={i.id} token={token} item={i} />
      ))}
    </section>
  )
}

const WORDS = ['', 'ما أعجبني', 'مقبول', 'جيد', 'جيد جداً', 'ممتاز']

function One({ token, item }: { token: string; item: Item }) {
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(!!item.rating)
  const [error, setError] = useState('')

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const r = await fetch(`/api/orders/${token}/review`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: item.id, rating, body }) })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error)
      setDone(true)
    } catch (err) {
      setError((err as Error).message || 'تعذر الإرسال، حاول مرة أخرى')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="rate" onSubmit={send}>
      <b>{item.name}</b>
      {done ? (
        <span className="review__ok" role="status">
          <Check size={16} aria-hidden="true" /> وصلنا رأيك، شكراً لك
        </span>
      ) : (
        <>
          <div className="rate__stars" role="radiogroup" aria-label={`تقييم ${item.name}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} من 5`} className={n <= rating ? 'is-on' : ''} onClick={() => setRating(n)}>
                <Star size={28} aria-hidden="true" />
              </button>
            ))}
            {rating > 0 && <span className="small muted">{WORDS[rating]}</span>}
          </div>
          {rating > 0 && (
            <>
              <textarea className="textarea" rows={2} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} placeholder="اكتب رأيك (اختياري)" aria-label="رأيك" />
              <button type="submit" className="btn btn--sm" disabled={busy}>
                إرسال الرأي
              </button>
            </>
          )}
          {error && <span className="err" role="alert">{error}</span>}
        </>
      )}
    </form>
  )
}

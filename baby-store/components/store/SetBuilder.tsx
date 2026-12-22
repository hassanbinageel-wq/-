'use client'

import { Check, Gift, ShoppingBag, Shuffle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { defaultPick, pickPrice, setTotal, type SetPick, type SetShelf, type SetWrap } from '@/lib/shared/set-builder'
import { useStore } from './StoreProvider'
import { Carousel } from './Carousel'
import { Bloom } from './Deco'
import { presetGiftWrap } from './checkout-storage'

export function SetBuilder({ shelves, wraps }: { shelves: SetShelf[]; wraps: SetWrap[] }) {
  const { money, addToCart, setCartOpen } = useStore()
  const [picks, setPicks] = useState<Record<string, SetPick>>({})
  const [wrapId, setWrapId] = useState<number | null>(null)
  const wrap = wraps.find((w) => w.id === wrapId) || null
  const [suggested, setSuggested] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  // بعد الاقتراح نمرر كل رف حتى تظهر القطعة المختارة
  useEffect(() => {
    if (!suggested) return
    root.current?.querySelectorAll<HTMLElement>('.set-card.is-on').forEach((card) => {
      const track = card.parentElement!
      const c = card.getBoundingClientRect()
      const t = track.getBoundingClientRect()
      if (c.left < t.left || c.right > t.right) track.scrollBy({ left: c.left + c.width / 2 - (t.left + t.width / 2), behavior: 'smooth' })
    })
  }, [suggested])
  const total = setTotal(shelves, picks, wrap?.price)
  const chosen = shelves.flatMap((s) => {
    const p = picks[s.key]
    const item = p && s.items.find((i) => i.id === p.itemId)
    return item ? [{ shelf: s, item, choice: item.choices.find((c) => c.variantId === p.variantId) || null, price: pickPrice(item, p.variantId) }] : []
  })

  const drop = (key: string) => setPicks((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== key)))
  const suggest = () => {
    setSuggested((n) => n + 1)
    setPicks((prev) =>
      Object.fromEntries(
        shelves.map((s) => {
          const others = s.items.filter((i) => i.id !== prev[s.key]?.itemId)
          const from = others.length ? others : s.items
          return [s.key, defaultPick(from[Math.floor(Math.random() * from.length)])]
        }),
      ),
    )
  }

  const addAll = () => {
    if (!chosen.length) return
    for (const { item, choice, price } of chosen)
      addToCart(
        {
          productId: item.id, variantId: choice?.variantId ?? null, qty: 1, bundle: [], personalization: null, name: item.name,
          image: item.image?.url || null, unitPrice: price, sku: choice?.sku || item.sku, optionsText: choice?.optionsText || '', slug: item.slug,
        },
        { silent: true },
      )
    if (wrap) presetGiftWrap(wrap.id)
    setPicks({})
    setWrapId(null)
    setCartOpen(true)
  }

  return (
    <div className="setb" ref={root}>
      <div className="setb__shelves">
        <button type="button" className="btn btn--ghost setb__suggest" onClick={suggest}>
          <Shuffle size={18} /> اقترح لي طقماً
        </button>
        {shelves.map((s) => (
          <section key={s.key} className="setb__shelf" aria-labelledby={`shelf-${s.key}`}>
            <h2 id={`shelf-${s.key}`}>{s.title}</h2>
            <Carousel label={s.title}>
              {s.items.map((i) => {
                const pick = picks[s.key]
                const on = pick?.itemId === i.id
                return (
                  <div key={i.id} className={`set-card ${on ? 'is-on' : ''}`}>
                    <button type="button" className="set-card__pick" aria-pressed={on} onClick={() => (on ? drop(s.key) : setPicks((x) => ({ ...x, [s.key]: defaultPick(i) })))}>
                      <span className="set-card__img">
                        {i.image ? <img src={i.image.url} srcSet={i.image.srcset} sizes="(min-width:960px) 200px, 42vw" alt="" loading="lazy" /> : <Bloom size={56} />}
                        {on && <span className="set-card__check"><Check size={18} /></span>}
                      </span>
                      <span className="set-card__name">{i.name}</span>
                      <span className="set-card__price num">{money(on ? pickPrice(i, pick.variantId) : i.price)}</span>
                    </button>
                    {on && i.choices.length > 1 && (
                      <select
                        className="select set-card__opt"
                        aria-label={`خيارات ${i.name}`}
                        value={pick.variantId ?? ''}
                        onChange={(e) => setPicks((x) => ({ ...x, [s.key]: { itemId: i.id, variantId: Number(e.target.value) } }))}
                      >
                        {i.choices.map((c) => (
                          <option key={c.variantId} value={c.variantId}>{c.label}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )
              })}
            </Carousel>
          </section>
        ))}
        {wraps.length > 0 && (
          <section className="setb__shelf" aria-labelledby="shelf-wrap">
            <h2 id="shelf-wrap">التغليف</h2>
            <div className="setb__wraps">
              {wraps.map((w) => (
                <button key={w.id} type="button" className="set-wrap" aria-pressed={wrapId === w.id} onClick={() => setWrapId(wrapId === w.id ? null : w.id)}>
                  <span className="set-wrap__img">{w.image ? <img src={w.image} alt="" loading="lazy" /> : <Gift size={24} />}</span>
                  <span className="set-wrap__text">
                    <b>{w.name}</b>
                    {w.description && <small>{w.description}</small>}
                    <span className="num">{w.price ? money(w.price) : 'مجاناً'}</span>
                  </span>
                  {wrapId === w.id && <Check size={20} className="set-wrap__check" />}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="set-tray" aria-label="طقمك">
        <h2>طقمك</h2>
        <ul>
          {shelves.map((s) => {
            const c = chosen.find((x) => x.shelf.key === s.key)
            return (
              <li key={s.key}>
                <span className="set-tray__img">{c?.item.image ? <img src={c.item.image.url} alt="" /> : <Bloom size={22} />}</span>
                <span className="set-tray__text">
                  <b>{c ? c.item.name : s.title}</b>
                  <small>{c ? <><span className="num">{money(c.price)}</span>{c.choice && ` · ${c.choice.label}`}</> : 'لم تختر بعد'}</small>
                </span>
                {c && (
                  <button type="button" className="icon-btn" aria-label={`إزالة ${c.item.name} من الطقم`} onClick={() => drop(s.key)}>
                    <X size={18} />
                  </button>
                )}
              </li>
            )
          })}
          {wrap && (
            <li>
              <span className="set-tray__img"><Gift size={20} /></span>
              <span className="set-tray__text">
                <b>{wrap.name}</b>
                <small><span className="num">{wrap.price ? money(wrap.price) : 'مجاناً'}</span> · يُضاف في صفحة إتمام الطلب</small>
              </span>
              <button type="button" className="icon-btn" aria-label={`إزالة ${wrap.name}`} onClick={() => setWrapId(null)}>
                <X size={18} />
              </button>
            </li>
          )}
        </ul>
        <div className="set-tray__buy">
          <div className="set-tray__total" aria-live="polite">
            <span>المجموع</span>
            <b className="num">{money(total)}</b>
          </div>
          <button type="button" className="btn btn--lg" disabled={!chosen.length} onClick={addAll}>
            <ShoppingBag size={20} /> أضف الطقم للسلة
          </button>
        </div>
      </aside>
    </div>
  )
}

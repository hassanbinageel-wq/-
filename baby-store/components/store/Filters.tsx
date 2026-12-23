'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import type { Facets } from '@/lib/server/catalog'
import type { ProductCard as Card } from '@/lib/shared/types'
import { useStore } from './StoreProvider'
import { ProductCard } from './ProductCard'

type Cat = { name: string; slug: string; count: number }

function useParamsState() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const [pending, start] = useTransition()
  const list = (k: string) => (sp.get(k) || '').split(',').filter(Boolean)
  const push = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString())
    mut(p)
    p.delete('page')
    const qs = p.toString()
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }))
  }
  const toggle = (k: string, v: string) =>
    push((p) => {
      const cur = (p.get(k) || '').split(',').filter(Boolean)
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
      if (next.length) p.set(k, next.join(','))
      else p.delete(k)
    })
  const set = (k: string, v: string | null) => push((p) => (v ? p.set(k, v) : p.delete(k)))
  return { sp, list, toggle, set, push, pending }
}

/** شريط السعر بمقبضين. القيم بالعملة الأساسية وتُعرض بعملة العميل، والتصفية تحدث عند ترك المقبض */
function PriceSlider({ floor, ceil, min, max, onPick }: { floor: number; ceil: number; min: string | null; max: string | null; onPick: (lo: number | null, hi: number | null) => void }) {
  const { money } = useStore()
  const clamp = (v: string | null, d: number) => (v && Number.isFinite(Number(v)) ? Math.min(ceil, Math.max(floor, Math.round(Number(v)))) : d)
  const lo0 = clamp(min, floor)
  const hi0 = Math.max(lo0, clamp(max, ceil))
  const [val, setVal] = useState({ lo: lo0, hi: hi0 })
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef({ val, onPick })
  latest.current = { val, onPick }
  useEffect(() => setVal({ lo: lo0, hi: hi0 }), [lo0, hi0])
  // حدث change الأصلي يصل مرة واحدة عند ترك المقبض، بخلاف onChange في React
  useEffect(() => {
    const el = root.current
    if (!el) return
    const done = () => {
      const { val: v, onPick: pick } = latest.current
      pick(v.lo > floor ? v.lo : null, v.hi < ceil ? v.hi : null)
    }
    el.addEventListener('change', done)
    return () => el.removeEventListener('change', done)
  }, [floor, ceil])
  const pct = (v: number) => ((v - floor) / (ceil - floor)) * 100
  const thumb = (k: 'lo' | 'hi', label: string) => (
    <input
      type="range"
      min={floor}
      max={ceil}
      step={1}
      value={val[k]}
      aria-label={label}
      aria-valuetext={money(val[k] * 100)}
      // عند تلاقي المقبضين في النهاية يبقى «من» في الأعلى حتى يمكن إرجاعه
      style={k === 'lo' && pct(val.lo) > 50 ? { zIndex: 2 } : undefined}
      onChange={(e) => {
        const n = Number(e.target.value)
        setVal((v) => (k === 'lo' ? { ...v, lo: Math.min(n, v.hi) } : { ...v, hi: Math.max(n, v.lo) }))
      }}
    />
  )
  return (
    <div className="price-slider">
      <div className="price-slider__values num">
        <span>{money(val.lo * 100)}</span>
        <span>{money(val.hi * 100)}</span>
      </div>
      <div ref={root} className="price-slider__bar">
        <i style={{ insetInlineStart: `${pct(val.lo)}%`, insetInlineEnd: `${100 - pct(val.hi)}%` }} />
        {thumb('lo', 'أقل سعر')}
        {thumb('hi', 'أعلى سعر')}
      </div>
    </div>
  )
}

function FilterBody({ facets, categories, showCategories }: { facets: Facets; categories: Cat[]; showCategories: boolean }) {
  const { sp, list, toggle, set, push } = useParamsState()
  const hidden = new Set(facets.hidden)
  const sizes = list('size')
  const colors = list('color')

  return (
    <>
      {showCategories && categories.length > 0 && (
        <details className="filter-group" open>
          <summary>
            الأقسام <ChevronDown size={18} />
          </summary>
          <div className="filter-opts">
            {categories.map((c) => (
              <Link key={c.slug} className="chip" href={`/category/${encodeURIComponent(c.slug)}`}>
                {c.name} <span className="count num">{c.count}</span>
              </Link>
            ))}
          </div>
        </details>
      )}
      {/* قبل الحجم واللون: هما يتغيران مع التصفية فيتحرك الشريط من تحت الإصبع لو كان بعدهما */}
      {!hidden.has('price') && facets.price && facets.price.max > facets.price.min && (
        <details className="filter-group" open>
          <summary>
            السعر <ChevronDown size={18} />
          </summary>
          <PriceSlider
            floor={Math.floor(facets.price.min / 100)}
            ceil={Math.ceil(facets.price.max / 100)}
            min={sp.get('min')}
            max={sp.get('max')}
            onPick={(lo, hi) =>
              push((p) => {
                lo != null ? p.set('min', String(lo)) : p.delete('min')
                hi != null ? p.set('max', String(hi)) : p.delete('max')
              })
            }
          />
        </details>
      )}
      {!hidden.has('size') && facets.sizes.length > 0 && (
        <details className="filter-group" open>
          <summary>
            الحجم <ChevronDown size={18} />
          </summary>
          <div className="filter-opts">
            {facets.sizes.map((s) => (
              <button type="button" key={s} className="chip" aria-pressed={sizes.includes(s)} onClick={() => toggle('size', s)}>
                {s}
              </button>
            ))}
          </div>
        </details>
      )}
      {!hidden.has('color') && facets.colors.length > 0 && (
        <details className="filter-group" open>
          <summary>
            اللون <ChevronDown size={18} />
          </summary>
          <div className="filter-opts">
            {facets.colors.map((c) => (
              <button type="button" key={c.value} className="chip chip--swatch" aria-pressed={colors.includes(c.value)} onClick={() => toggle('color', c.value)}>
                <i style={{ background: c.color || 'var(--c-soft)' }} /> {c.value}
              </button>
            ))}
          </div>
        </details>
      )}
      {!hidden.has('stock') && (
        <div className="filter-group">
          <label className="check">
            <input type="checkbox" checked={sp.get('stock') === '1'} onChange={(e) => set('stock', e.target.checked ? '1' : null)} />
            <span>المتوفر فقط</span>
          </label>
          <label className="check" style={{ marginTop: 8 }}>
            <input type="checkbox" checked={sp.get('sale') === '1'} onChange={(e) => set('sale', e.target.checked ? '1' : null)} />
            <span>العروض والتخفيضات فقط</span>
          </label>
        </div>
      )}
    </>
  )
}

export function ActiveFilters({ facets }: { facets: Facets }) {
  const { sp, toggle, set, push } = useParamsState()
  const { money } = useStore()
  const chips: { label: string; remove: () => void }[] = []
  const q = sp.get('q')
  if (q) chips.push({ label: `بحث: ${q}`, remove: () => set('q', null) })
  for (const s of (sp.get('size') || '').split(',').filter(Boolean)) chips.push({ label: `الحجم: ${s}`, remove: () => toggle('size', s) })
  for (const c of (sp.get('color') || '').split(',').filter(Boolean)) chips.push({ label: `اللون: ${c}`, remove: () => toggle('color', c) })
  const min = sp.get('min')
  const max = sp.get('max')
  if (min || max)
    chips.push({
      label: `السعر: ${min ? money(Number(min) * 100) : '…'} - ${max ? money(Number(max) * 100) : '…'}`,
      remove: () =>
        push((p) => {
          p.delete('min')
          p.delete('max')
        }),
    })
  if (sp.get('stock') === '1') chips.push({ label: 'المتوفر فقط', remove: () => set('stock', null) })
  if (sp.get('sale') === '1') chips.push({ label: 'العروض فقط', remove: () => set('sale', null) })
  if (sp.get('type') === 'bundle') chips.push({ label: 'المجموعات فقط', remove: () => set('type', null) })
  if (!chips.length) return null
  return (
    <div className="active-filters" aria-label="الفلاتر المستخدمة">
      {chips.map((c) => (
        <button key={c.label} type="button" className="chip" onClick={c.remove} aria-label={`إزالة ${c.label}`}>
          {c.label} <X size={14} />
        </button>
      ))}
      <button
        type="button"
        className="link small"
        onClick={() =>
          push((p) => {
            for (const k of ['q', 't', 'size', 'color', 'min', 'max', 'stock', 'sale', 'type']) p.delete(k)
          })
        }
      >
        مسح الكل
      </button>
    </div>
  )
}

export function Toolbar({ total, facets, categories, showCategories }: { total: number; facets: Facets; categories: Cat[]; showCategories: boolean }) {
  const { sp, set, pending } = useParamsState()
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="toolbar">
        <span className="muted small" aria-live="polite">
          {pending ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <span className="num">{total}</span>} منتج
        </span>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn--ghost btn--sm mobile-only" onClick={() => setOpen(true)}>
            <SlidersHorizontal size={17} /> تصفية
          </button>
          <label className="sr-only" htmlFor="sort">
            ترتيب حسب
          </label>
          <select id="sort" className="select" value={sp.get('sort') || 'default'} onChange={(e) => set('sort', e.target.value === 'default' ? null : e.target.value)}>
            <option value="default">الترتيب المقترح</option>
            <option value="newest">الأحدث</option>
            <option value="price_asc">السعر: من الأقل</option>
            <option value="price_desc">السعر: من الأعلى</option>
          </select>
        </div>
      </div>
      {open && (
        <>
          <div className="drawer-backdrop" onClick={() => setOpen(false)} />
          <aside className="drawer drawer--start" role="dialog" aria-modal="true" aria-label="تصفية المنتجات">
            <div className="drawer__head">
              <b>تصفية المنتجات</b>
              <button type="button" className="icon-btn" aria-label="إغلاق" onClick={() => setOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <div className="drawer__body">
              <FilterBody facets={facets} categories={categories} showCategories={showCategories} />
            </div>
            <div className="drawer__foot">
              <button type="button" className="btn btn--block" onClick={() => setOpen(false)}>
                {total === 0 ? 'لا توجد نتائج' : <>عرض <span className="num">{total}</span> {total === 1 ? 'منتج' : total === 2 ? 'منتجين' : total <= 10 ? 'منتجات' : 'منتجاً'}</>}
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  )
}

export function FilterSidebar({ facets, categories, showCategories }: { facets: Facets; categories: Cat[]; showCategories: boolean }) {
  return (
    <aside className="filters desktop-only" aria-label="تصفية المنتجات" style={{ display: 'block' }}>
      <FilterBody facets={facets} categories={categories} showCategories={showCategories} />
    </aside>
  )
}

export function LoadMore({ initial, page, pages, query }: { initial: Card[]; page: number; pages: number; query: string }) {
  const [items, setItems] = useState(initial)
  const [cur, setCur] = useState(page)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    setItems(initial)
    setCur(page)
  }, [initial, page])
  const more = async () => {
    setLoading(true)
    setErr(null)
    try {
      const r = await fetch(`/api/products?${query}${query ? '&' : ''}page=${cur + 1}`)
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setItems((x) => [...x, ...d.items])
      setCur(d.page)
    } catch {
      setErr('تعذر تحميل المزيد. حاول مرة أخرى')
    } finally {
      setLoading(false)
    }
  }
  return (
    <>
      <div className="grid-products">
        {items.map((p, i) => (
          <ProductCard key={p.id} p={p} index={i} priority={i < 4} />
        ))}
      </div>
      {cur < pages && (
        <div className="load-more">
          <button type="button" className="btn btn--ghost" onClick={more} disabled={loading}>
            {loading ? <span className="spinner" /> : null} عرض المزيد
          </button>
          <noscript>
            <a href={`?${query}${query ? '&' : ''}page=${cur + 1}`}>الصفحة التالية</a>
          </noscript>
          {err && <span className="small" style={{ color: 'var(--c-danger)' }}>{err}</span>}
        </div>
      )}
    </>
  )
}

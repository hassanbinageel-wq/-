'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Check, Eye, Heart, Plus } from 'lucide-react'
import type { ProductCard as Card } from '@/lib/shared/types'
import { useStore } from './StoreProvider'

export function Price({ price, compareAt, from, className = '' }: { price: number; compareAt?: number | null; from?: boolean; className?: string }) {
  const { money } = useStore()
  const sale = compareAt != null && compareAt > price
  return (
    <span className={`price ${sale ? 'price--sale' : ''} ${className}`}>
      {from && <span className="price__from">يبدأ من</span>}
      <span className="price__now num">{money(price)}</span>
      {sale && (
        <s className="price__was num" aria-label={`السعر قبل التخفيض ${money(compareAt!)}`}>
          {money(compareAt!)}
        </s>
      )}
    </span>
  )
}

export function ProductCard({ p, index = 0, priority = false }: { p: Card; index?: number; priority?: boolean }) {
  const { config, isFavorite, toggleFavorite, openQuickView, hydrated, addToCart, toast } = useStore()
  const [added, setAdded] = useState(false)
  const L = config.labels
  const main = p.images[0]
  const alt = config.productCard.hoverSecondImage ? p.images[1] : undefined
  const fav = hydrated && isFavorite(p.id)
  const discount = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0
  // «+» يضيف مباشرة، وما له خيارات يُضاف بأرخص خيار متوفر. وما يحتاج كتابة من العميل يفتح نافذته
  const q = p.quickAdd
  const quickAdd = () => {
    if (!q) return openQuickView(p.id)
    addToCart(
      { productId: p.id, variantId: q.variantId, qty: 1, bundle: q.bundle, personalization: null, name: p.name, image: main?.url || null, unitPrice: q.price, sku: q.sku, optionsText: q.optionsText, slug: p.slug },
      { silent: true },
    )
    toast(`أُضيف «${p.name}»${q.variantId ? ` (${q.optionsText})` : ''} إلى السلة`, { action: { label: 'عرض السلة', href: '/cart' } })
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }
  return (
    <article className={`pcard reveal ${alt ? 'has-alt' : ''} ${p.available ? '' : 'is-out'}`} style={{ ['--d' as string]: `${(index % 4) * 70}ms` }}>
      <div className="pcard__top">
        <Link href={`/product/${encodeURIComponent(p.slug)}`} className="pcard__media" tabIndex={-1} aria-hidden="true">
          {main ? (
            <img
              className="img-main"
              src={main.url}
              srcSet={main.srcset}
              sizes="(min-width:1100px) 25vw, (min-width:700px) 33vw, 50vw"
              alt={main.alt || p.name}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              width={main.w || undefined}
              height={main.h || undefined}
            />
          ) : (
            <span className="center muted" style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
              لا توجد صورة
            </span>
          )}
          {alt && <img className="img-alt" src={alt.url} srcSet={alt.srcset} sizes="(min-width:1100px) 25vw, 50vw" alt="" loading="lazy" decoding="async" />}
        </Link>
        {config.productCard.quickView && (
          <button type="button" className="btn btn--white btn--sm pcard__quick" onClick={() => openQuickView(p.id)}>
            <Eye size={17} /> {L.quickView || 'نظرة سريعة'}
          </button>
        )}
      </div>
      <div className="pcard__badges">
        {!p.available && <span className="badge badge--out">{L.outOfStock || 'غير متوفر'}</span>}
        {p.available && discount > 0 && <span className="badge badge--sale">{L.saleBadge || 'عرض'} ‎-{discount}%</span>}
        {p.type === 'bundle' && <span className="badge badge--bundle">{L.bundleBadge || 'مجموعة'}</span>}
        {p.isNew && p.available && !discount && p.type !== 'bundle' && <span className="badge badge--new">{L.newBadge || 'جديد'}</span>}
      </div>
      <button
        type="button"
        className="icon-btn pcard__fav"
        aria-pressed={fav}
        aria-label={fav ? `إزالة ${p.name} من المفضلة` : `إضافة ${p.name} إلى المفضلة`}
        onClick={() => toggleFavorite(p.id, p.name)}
      >
        <Heart size={20} />
      </button>
      <div className="pcard__body">
        <span className="pcard__cat">
          {p.categoryName}
          {p.isDemo && <span className="demo-tag">تجريبي</span>}
        </span>
        <h3 className="pcard__name">
          <Link href={`/product/${encodeURIComponent(p.slug)}`}>{p.name}</Link>
        </h3>
        {p.colors.length > 1 && (
          <span className="swatches" aria-label={`الألوان المتاحة: ${p.colors.map((c) => c.value).join('، ')}`}>
            {p.colors.slice(0, 4).map((c) => (
              <i key={c.value} className="swatch-dot" style={{ background: c.color || 'var(--c-soft)' }} title={c.value} />
            ))}
          </span>
        )}
        {p.lowStock != null && <span className="low-stock">متبقٍ {p.lowStock} فقط</span>}
        <div className="pcard__foot">
          <Price price={p.price} compareAt={p.compareAt} from={p.priceFrom} />
          {p.available && (
            <button type="button" className="pcard__add" aria-label={q ? `أضف ${p.name} إلى السلة` : `اختر خيارات ${p.name}`} onClick={quickAdd}>
              {added ? <Check size={20} /> : <Plus size={20} />}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

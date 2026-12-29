'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Clock } from 'lucide-react'
import type { ProductCard } from '@/lib/shared/types'
import { useStore } from './StoreProvider'

const KEY = 'zuhr_searches'

export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

export function rememberSearch(q: string) {
  const t = q.trim().slice(0, 40)
  if (t.length < 2) return
  try {
    localStorage.setItem(KEY, JSON.stringify([t, ...recentSearches().filter((x) => x !== t)].slice(0, 5)))
  } catch {}
}

/** الأكثر طلباً من الخادم */
export function usePopular() {
  const [items, setItems] = useState<ProductCard[]>([])
  useEffect(() => {
    const c = new AbortController()
    fetch('/api/products?popular=1', { signal: c.signal })
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .catch(() => {})
    return () => c.abort()
  }, [])
  return items
}

/** ما يظهر عند فتح البحث قبل الكتابة: آخر ما بحث عنه الزائر، والأكثر طلباً، والأقسام */
export function SearchDiscover({ categories, onNavigate }: { categories: { name: string; slug: string }[]; onNavigate: () => void }) {
  const { money } = useStore()
  const [recent, setRecent] = useState<string[]>([])
  const popular = usePopular()
  useEffect(() => setRecent(recentSearches()), [])
  const clear = () => {
    setRecent([])
    try {
      localStorage.removeItem(KEY)
    } catch {}
  }
  return (
    <div className="discover">
      {recent.length > 0 && (
        <section>
          <div className="discover__head">
            <h2>آخر ما بحثت عنه</h2>
            <button type="button" className="link small" onClick={clear}>
              مسح
            </button>
          </div>
          <div className="suggest__chips">
            {recent.map((q) => (
              <Link key={q} className="chip" href={`/products?q=${encodeURIComponent(q)}`} onClick={onNavigate}>
                <Clock size={15} aria-hidden="true" /> {q}
              </Link>
            ))}
          </div>
        </section>
      )}
      {popular.length > 0 && (
        <section>
          <h2>الأكثر طلباً الآن</h2>
          <ul>
            {popular.map((p) => (
              <li key={p.id}>
                <Link href={`/product/${encodeURIComponent(p.slug)}`} onClick={onNavigate}>
                  {p.images[0] ? <img src={p.images[0].url} alt="" loading="lazy" /> : <span className="skeleton" />}
                  <span className="grow">{p.name}</span>
                  <b className="num">{money(p.price)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>تصفح الأقسام</h2>
        <div className="suggest__chips">
          {categories.map((c) => (
            <Link key={c.slug} className="chip" href={`/category/${encodeURIComponent(c.slug)}`} onClick={onNavigate}>
              {c.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

'use client'

import { useEffect, useRef } from 'react'
import { useStore } from './StoreProvider'
import type { CartLineSnapshot } from '@/lib/shared/types'

/** رابط التذكير: ‎/cart?restore=TOKEN يعيد منتجات السلة على أي جهاز، دون مساس بما أضافه الزائر */
export function RestoreCart() {
  const { hydrated, cart, coupon, addToCart, setCoupon, toast } = useStore()
  const done = useRef(false)
  useEffect(() => {
    if (!hydrated || done.current) return
    done.current = true
    const url = new URL(window.location.href)
    const token = url.searchParams.get('restore')
    if (!token) return
    url.searchParams.delete('restore')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    const have = new Set(cart.map((l) => l.key))
    fetch(`/api/cart/restore/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = (await r.json()) as { lines: CartLineSnapshot[]; coupon: string | null; error?: string }
        if (!r.ok) throw new Error(d.error)
        for (const { key, ...line } of d.lines) if (!have.has(key)) addToCart(line, { silent: true })
        if (d.coupon && !coupon) setCoupon(d.coupon)
        toast(d.lines.length ? 'أعدنا منتجاتك إلى السلة' : 'منتجات هذه السلة لم تعد متوفرة', d.lines.length ? {} : { type: 'error' })
      })
      .catch((e: Error) => {
        if (!have.size) toast(e.message || 'تعذر استعادة السلة', { type: 'error' })
      })
  }, [hydrated, cart, coupon, addToCart, setCoupon, toast])
  return null
}

'use client'

import { useEffect, useRef } from 'react'
import { useStore } from './StoreProvider'

/** رابط الحملة: ‎?coupon=CODE على أي صفحة يضع الرمز في سلة الزائر، ثم يُزال من العنوان */
export function CouponLink() {
  const { hydrated, setCoupon, toast, money } = useStore()
  const done = useRef(false)
  useEffect(() => {
    if (!hydrated || done.current) return
    done.current = true
    const url = new URL(window.location.href)
    const code = url.searchParams.get('coupon')?.trim().toUpperCase()
    if (!code) return
    url.searchParams.delete('coupon')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return
    fetch('/api/coupon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error()
        if (!d.valid) return toast(`${d.message}: ${code}`, { type: 'error' })
        setCoupon(code)
        toast(d.minOrder ? `فُعّل رمز الخصم ${code} للطلبات من ${money(d.minOrder)}` : `فُعّل رمز الخصم ${code}`)
      })
      // تعذر التحقق: يوضع الرمز، والسلة تتحقق منه عند الحساب
      .catch(() => setCoupon(code))
  }, [hydrated, setCoupon, toast, money])
  return null
}

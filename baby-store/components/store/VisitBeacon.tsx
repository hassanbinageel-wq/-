'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { TRACK, type TrackEvent } from '@/lib/client/track'

const KEY = 'zuhr_visitor'

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    return null
  }
}

const send = (body: TrackEvent & { view?: boolean }) => {
  fetch('/api/visit', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: visitorId(), ...body }) }).then((r) => r.text()).catch(() => {})
}

/** يسجل مشاهدة الصفحة وخطوات الشراء وكلمات البحث في عدّاد المتجر (لا يُعرض للمالك أثناء تصفحه) */
export function VisitBeacon() {
  const path = usePathname()
  useEffect(() => {
    send({ step: path.startsWith('/product/') ? 'product' : undefined })
  }, [path])
  useEffect(() => {
    const seen = new Set<string>()
    const on = (e: Event) => {
      const d = (e as CustomEvent<TrackEvent>).detail
      const q = d.q?.trim()
      if (d.q !== undefined && (!q || seen.has(q))) return
      if (q) seen.add(q)
      send({ ...d, view: false })
    }
    window.addEventListener(TRACK, on)
    return () => window.removeEventListener(TRACK, on)
  }, [])
  return null
}

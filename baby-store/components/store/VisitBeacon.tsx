'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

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

/** يسجل مشاهدة الصفحة في عدّاد المتجر (لا يُعرض للمالك أثناء تصفحه) */
export function VisitBeacon() {
  const path = usePathname()
  useEffect(() => {
    fetch('/api/visit', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: visitorId() }) }).then((r) => r.text()).catch(() => {})
  }, [path])
  return null
}

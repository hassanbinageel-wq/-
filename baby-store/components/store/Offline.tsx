'use client'

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

/** ينبه عند انقطاع الإنترنت، ويسجّل العامل الذي يُبقي الصفحات التي زارها العميل مفتوحة */
export function Offline({ cache }: { cache: boolean }) {
  const [off, setOff] = useState(false)
  useEffect(() => {
    const on = () => setOff(!navigator.onLine)
    on()
    window.addEventListener('online', on)
    window.addEventListener('offline', on)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', on)
    }
  }, [])
  useEffect(() => {
    if (cache && process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => {})
  }, [cache])
  if (!off) return null
  return (
    <div className="offline no-print" role="status">
      <WifiOff size={20} aria-hidden="true" />
      <span className="grow">
        <b>الإنترنت مقطوع.</b> سلتك محفوظة، ونكمل أول ما يرجع.
      </span>
      <button type="button" onClick={() => location.reload()}>
        أعد المحاولة
      </button>
    </div>
  )
}

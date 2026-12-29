'use client'

import { signOf } from '@/lib/shared/money'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useStore } from './StoreProvider'

/** أول حرفين من رمز العملة هما رمز الدولة (SAR ← sa) */
const FLAGS = ['sa', 'ye', 'ae', 'kw', 'qa', 'bh', 'om', 'us', 'eu', 'gb', 'eg', 'jo']
function Flag({ code }: { code: string }) {
  const f = code.slice(0, 2).toLowerCase()
  return FLAGS.includes(f) ? <img className="flag" src={`/flags/${f}.svg`} alt="" width={24} height={18} /> : null
}

/** اختيار عملة عرض الأسعار مع علمها. يُحفظ في ملف تعريف ويُعاد عرض الصفحة من الخادم بالعملة الجديدة */
export function CurrencySwitch({ floating }: { floating?: boolean }) {
  const { config } = useStore()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const down = useScrollingDown()
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  if (config.currencies.length < 2) return null
  const current = config.currencies.find((c) => c.id === (config.currency.id || 'base')) || config.currencies[0]

  const choose = (id: string) => {
    setOpen(false)
    btn.current?.focus({ preventScroll: true })
    if (id === current.id) return
    document.cookie = `gh_cur=${encodeURIComponent(id)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    start(() => router.refresh())
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      btn.current?.focus({ preventScroll: true })
    } else if (e.key === 'Tab') setOpen(false)
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') || [])
      const at = items.indexOf(document.activeElement as HTMLElement)
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    }
  }

  return (
    <div ref={root} className={`cur-switch ${floating ? `cur-switch--float no-print ${down && !open ? 'is-away' : ''}` : ''}`} aria-busy={pending} onKeyDown={onKeyDown}>
      <button ref={btn} type="button" className="cur-switch__btn" disabled={pending} aria-haspopup="menu" aria-expanded={open} aria-label={`عملة عرض الأسعار: ${current.label}`} onClick={() => setOpen((x) => !x)}>
        <Flag code={current.code} />
        <span>{floating ? signOf(current) : current.label}</span>
        <ChevronDown size={15} strokeWidth={2.4} aria-hidden="true" />
      </button>
      {open && (
        <div className="cur-menu" role="menu" aria-label="عملة عرض الأسعار">
          {config.currencies.map((c) => (
            <button key={c.id} type="button" role="menuitemradio" aria-checked={c.id === current.id} onClick={() => choose(c.id)}>
              <Flag code={c.code} />
              <span>{c.label}</span>
              {c.id === current.id && <Check size={18} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** يختفي أثناء النزول حتى لا يغطي أزرار المنتجات، ويعود عند الصعود. */
function useScrollingDown() {
  const [down, setDown] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const on = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 6) return
      setDown(y > last && y > 60)
      last = y
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return down
}

/** زر العملة العائم على الجوال والتابلت. صفحتا المنتج والسلة فيهما اختيار العملة بجانب السعر، وصفحات الدفع تثبت عملة الطلب */
export function FloatingCurrency() {
  return /^\/(product|cart|checkout|order)(\/|$)/.test(usePathname()) ? null : <CurrencySwitch floating />
}

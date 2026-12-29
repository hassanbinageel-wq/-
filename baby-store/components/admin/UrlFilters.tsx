'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, ListFilter, Search } from 'lucide-react'
import { DateInput } from './ui'
import { ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_STATUSES, PAYMENT_STATUS_LABELS } from '@/lib/shared/constants'

/** شريط فلاتر يعتمد على معاملات الرابط */
export function useUrlParams() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const set = (patch: Record<string, string | null>, { keepPage = false, replace = false } = {}) => {
    const p = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) (v ? p.set(k, v) : p.delete(k))
    if (!keepPage) p.delete('page')
    router[replace ? 'replace' : 'push'](`${pathname}${p.toString() ? `?${p}` : ''}`, { scroll: !replace })
  }
  return { sp, set }
}

/** النتائج تتصفّى مع الكتابة. reset: معامل يُمسح مع كل تغيير */
export function SearchInput({ placeholder, param = 'q', reset }: { placeholder: string; param?: string; reset?: string }) {
  const { sp, set } = useUrlParams()
  const [v, setV] = useState(sp.get(param) || '')
  const input = useRef<HTMLInputElement>(null)
  const search = () => {
    const q = v.trim()
    if (q !== (sp.get(param) || '')) set({ ...(reset ? { [reset]: null } : {}), [param]: q || null }, { replace: true })
  }
  const latest = useRef(search)
  latest.current = search
  useEffect(() => {
    const t = setTimeout(() => latest.current(), 250)
    return () => clearTimeout(t)
  }, [v])
  // من خارج الحقل فقط (مسح التصفية): وصول نتيجة أقدم لا يمحو ما يُكتب الآن
  useEffect(() => {
    if (document.activeElement !== input.current) setV(sp.get(param) || '')
  }, [sp, param])
  return (
    <form
      className="a-row a-grow"
      style={{ minWidth: 220, flexWrap: 'nowrap' }}
      onSubmit={(e) => {
        e.preventDefault()
        search()
      }}
    >
      <input ref={input} type="text" enterKeyHint="search" autoComplete="off" className="a-input" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button className="a-btn a-btn--ghost a-btn--icon" aria-label="بحث">
        <Search size={17} />
      </button>
    </form>
  )
}

export function SelectFilter({ param, options, label, reset }: { param: string; options: { value: string; label: string }[]; label: string; reset?: string }) {
  const { sp, set } = useUrlParams()
  return (
    <select className="a-select" style={{ width: 'auto' }} aria-label={label} value={sp.get(param) || ''} onChange={(e) => set({ ...(reset ? { [reset]: null } : {}), [param]: e.target.value || null })}>
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

/** عنوان عمود يرتّب الجدول بضغطة، والضغطة الثانية تعكسه. desc: يبدأ من الأكبر */
export function SortTh({ k, desc = false, children }: { k: string; desc?: boolean; children: ReactNode }) {
  const { sp, set } = useUrlParams()
  const cur = sp.get('sort') === 'top' ? 'total-desc' : sp.get('sort')
  const dir = cur === k ? 'ascending' : cur === `${k}-desc` ? 'descending' : undefined
  const next = (dir ? dir === 'ascending' : desc) ? `${k}-desc` : k
  return (
    <th aria-sort={dir}>
      <button type="button" className="a-sort" onClick={() => set({ sort: next }, { replace: true })}>
        {children}
        <svg width="11" height="14" viewBox="0 0 11 14" aria-hidden="true">
          <path d="M5.5 0 10 5H1z" data-on={dir === 'ascending' || undefined} />
          <path d="M5.5 14 1 9h9z" data-on={dir === 'descending' || undefined} />
        </svg>
      </button>
    </th>
  )
}

/** أزرار تصفية ظاهرة كلها مع عدد كل واحد */
export function ChipFilter({ param, options, all, total, label }: { param: string; options: { value: string; label: string; count: number }[]; all: string; total: number; label: string }) {
  const { sp, set } = useUrlParams()
  const cur = sp.get(param) || ''
  return (
    <div className="chips" role="group" aria-label={label}>
      {[{ value: '', label: all, count: total }, ...options].map((o) => (
        <button key={o.value} type="button" aria-pressed={cur === o.value} onClick={() => set({ [param]: o.value || null }, { replace: true })}>
          {o.label} <span className="num">{o.count}</span>
        </button>
      ))}
    </div>
  )
}

export function DateFilter({ param, label, reset }: { param: string; label: string; reset?: string }) {
  const { sp, set } = useUrlParams()
  return (
    <div className="a-row small" style={{ gap: 6, flexWrap: 'nowrap' }}>
      <span className="muted" aria-hidden>{label}</span>
      <DateInput label={label} value={sp.get(param) || ''} onChange={(v) => set({ ...(reset ? { [reset]: null } : {}), [param]: v || null })} />
    </div>
  )
}

/** شريط الطلبات في سطر واحد: بحث، وفترة، وتصفية بالحالة تنفتح عند الحاجة. today بتوقيت المتجر */
export function OrderFilterBar({ today }: { today: string }) {
  const { sp, set } = useUrlParams()
  const from = sp.get('from')
  const to = sp.get('to')
  const active = ['status', 'payment', 'flag'].filter((k) => sp.get(k)).length
  const [custom, setCustom] = useState(false)
  const [open, setOpen] = useState(active > 0)
  const back = (n: number) => new Date(new Date(`${today}T00:00:00Z`).getTime() - n * 86400e3).toISOString().slice(0, 10)
  const periods: [string, string, string][] = [['today', 'اليوم', today], ['7', 'آخر 7 أيام', back(6)], ['30', 'آخر 30 يوماً', back(29)]]
  const preset = !from && !to ? 'all' : !to ? periods.find((p) => p[2] === from)?.[0] : undefined
  const period = custom ? 'custom' : preset || 'custom'
  // تغيير التصفية يرجع لأول عميل مطابق
  const apply = (patch: Record<string, string | null>) => set({ c: null, ...patch })
  const any = active > 0 || from || to || sp.get('q')
  return (
    <div className="ofilter">
      <SearchInput placeholder="رقم الطلب، اسم العميل، الجوال، مرجع التحويل" reset="c" />
      <label className="ofilter__pick">
        <CalendarDays size={17} aria-hidden />
        <select
          className="a-select"
          aria-label="الفترة"
          value={period}
          onChange={(e) => {
            const v = e.target.value
            setCustom(v === 'custom')
            if (v !== 'custom') apply({ from: periods.find((p) => p[0] === v)?.[2] || null, to: null })
          }}
        >
          <option value="all">كل الفترات</option>
          {periods.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
          <option value="custom">فترة محددة</option>
        </select>
      </label>
      <button type="button" className="a-btn a-btn--ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ListFilter size={17} /> تصفية {active > 0 && <span className="a-badge a-badge--primary num">{active}</span>}
      </button>
      {(open || period === 'custom' || any) && (
        <div className="ofilter__more">
          {period === 'custom' && (
            <>
              <DateFilter param="from" label="من" reset="c" />
              <DateFilter param="to" label="إلى" reset="c" />
            </>
          )}
          {open && (
            <>
              <SelectFilter param="status" label="كل حالات الطلب" reset="c" options={ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))} />
              <SelectFilter param="payment" label="كل حالات الدفع" reset="c" options={PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABELS[s] }))} />
            </>
          )}
          {any && (
            <button
              type="button"
              className="a-btn a-btn--soft a-btn--sm"
              onClick={() => {
                setCustom(false)
                apply({ q: null, from: null, to: null, status: null, payment: null, flag: null })
              }}
            >
              مسح التصفية
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function RangePicker() {
  const { sp, set } = useUrlParams()
  const r = sp.get('range') || '30d'
  const opts: [string, string][] = [['today', 'اليوم'], ['7d', '7 أيام'], ['30d', '30 يوماً'], ['90d', '90 يوماً'], ['year', 'هذه السنة'], ['custom', 'مخصص']]
  return (
    <div className="a-row">
      <select className="a-select" style={{ width: 'auto' }} value={r} onChange={(e) => set({ range: e.target.value })} aria-label="الفترة">
        {opts.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
      {r === 'custom' && (
        <>
          <DateFilter param="from" label="من" />
          <DateFilter param="to" label="إلى" />
        </>
      )}
    </div>
  )
}

export function PagerLinks({ page, pages }: { page: number; pages: number }) {
  const { set } = useUrlParams()
  if (pages <= 1) return null
  return (
    <div className="a-pager">
      <button type="button" className="a-btn a-btn--ghost a-btn--sm" disabled={page <= 1} onClick={() => set({ page: String(page - 1), c: null }, { keepPage: true })}>
        السابق
      </button>
      <span className="small muted num">
        {page} / {pages}
      </span>
      <button type="button" className="a-btn a-btn--ghost a-btn--sm" disabled={page >= pages} onClick={() => set({ page: String(page + 1), c: null }, { keepPage: true })}>
        التالي
      </button>
    </div>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="a-card" style={{ marginBottom: '1rem', padding: '0.7rem' }}>
      <div className="a-row">{children}</div>
    </div>
  )
}

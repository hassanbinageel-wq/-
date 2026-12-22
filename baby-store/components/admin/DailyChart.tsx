'use client'

import { useState } from 'react'
import { useAdmin } from './ui'

type Point = { date: string; orders: number; value: number; collected: number }

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

const DAY = new Intl.DateTimeFormat('ar-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const dayName = (d: string) => DAY.format(new Date(`${d}T00:00:00Z`))

/** أعمدة يومية لقيمة الطلبات (سلسلة واحدة) — الزمن يتجه من اليمين لليسار بما يناسب RTL */
export function DailyChart({ data }: { data: Point[] }) {
  const { money } = useAdmin()
  const [hover, setHover] = useState<number | null>(null)
  const n = data.length
  const top = Math.max(...data.map((d) => d.value), 0)
  const max = niceMax(top)
  const maxIdx = data.findIndex((d) => d.value === top)
  const h = hover != null ? data[hover] : null
  // حتى 5 تواريخ موزعة بالتساوي، والجوال يعرض الأول والأوسط والأخير
  const marks = n <= 5 ? data.map((_, i) => i) : [0, 1, 2, 3, 4].map((k) => Math.round((k * (n - 1)) / 4))
  /** توسيط نص بعرض w فوق اليوم i دون أن يخرج عن الرسم */
  const at = (i: number, w: number) => ({ width: w, right: `clamp(0px, calc(${((i + 0.5) / n) * 100}% - ${w / 2}px), calc(100% - ${w}px))` })
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setHover(Math.max(0, Math.min(n - 1, Math.floor(((r.right - e.clientX) / r.width) * n))))
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0
    if (!step) return
    e.preventDefault()
    setHover((v) => Math.max(0, Math.min(n - 1, v == null ? 0 : v + step)))
  }
  return (
    <div>
      {top > 0 ? (
        <>
          <div className="dchart__info" aria-live="polite">
            {h ? (
              <>
                <b>{dayName(h.date)}</b>
                <span>القيمة <b>{money(h.value)}</b></span>
                <span>الطلبات <b>{h.orders}</b></span>
                <span>المحصل <b>{money(h.collected)}</b></span>
              </>
            ) : (
              <span className="muted">مرّر على أي يوم أو المسه لعرض تفاصيله</span>
            )}
          </div>
          <div className="dchart">
            <div className="dchart__y" aria-hidden="true">
              {[max, max / 2, 0].map((t) => (
                <span key={t}>{money(t)}</span>
              ))}
            </div>
            <div className="dchart__plot" tabIndex={0} role="group" aria-label="قيمة الطلبات اليومية، تنقل بين الأيام بالأسهم" onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)} onKeyDown={onKey}>
              <i style={{ top: 0 }} />
              <i style={{ top: '50%' }} />
              {data.map((d, i) => (
                <div key={d.date} className={`dchart__day ${hover === i ? 'is-on' : ''}`}>
                  {d.value > 0 && <span style={{ height: `${(d.value / max) * 100}%` }} />}
                </div>
              ))}
              {hover == null && (
                <b className="dchart__peak" style={{ ...at(maxIdx, 88), bottom: `calc(${(top / max) * 100}% + 4px)` }}>
                  {money(top)}
                </b>
              )}
            </div>
            <div className="dchart__x" aria-hidden="true">
              {marks.map((i, k) => (
                <span key={i} className={marks.length === 5 && k % 2 ? 'is-extra' : undefined} style={at(i, 76)}>
                  {dayName(data[i].date)}
                </span>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p className="muted" style={{ margin: '0.5rem 0' }}>لا توجد طلبات في هذه الفترة.</p>
      )}
      <details style={{ marginTop: 8 }}>
        <summary className="small" style={{ cursor: 'pointer' }}>
          عرض البيانات كجدول
        </summary>
        <div className="a-table-wrap" style={{ marginTop: 6, maxHeight: 280, overflow: 'auto' }}>
          <table className="a-table">
            <thead>
              <tr>
                <th>اليوم</th>
                <th>الطلبات</th>
                <th>القيمة</th>
                <th>المحصل</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td className="num">{d.orders}</td>
                  <td className="num">{money(d.value)}</td>
                  <td className="num">{money(d.collected)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export function CsvDownload({ rows, name, label }: { rows: (string | number)[][]; name: string; label: string }) {
  return (
    <button
      type="button"
      className="a-btn a-btn--ghost"
      onClick={() => {
        const csv = '﻿' + rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\r\n')
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
        a.download = name
        a.click()
      }}
    >
      {label}
    </button>
  )
}

import Link from 'next/link'
import { Suspense } from 'react'
import { requirePage } from '@/lib/server/auth'
import { db } from '@/lib/server/db'
import { getSetting } from '@/lib/server/settings'
import { formatMoney } from '@/lib/shared/money'
import { formatDateTime } from '@/lib/shared/dates'
import { MOVEMENT_REASON_LABELS } from '@/lib/shared/constants'
import { stockCategories, stockRows, stockTotals } from '@/lib/server/admin/stock'
import { PdfButton } from '@/components/admin/PdfButton'
import { PageHead } from '@/components/admin/ui'
import { ChipFilter, SearchInput, SelectFilter, PagerLinks, Toolbar } from '@/components/admin/UrlFilters'
import { StockAdjust } from '@/components/admin/StockAdjust'

export const metadata = { title: 'المخزون' }

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePage('products')
  const sp = await searchParams
  const tab = sp.tab === 'log' ? 'log' : 'stock'
  const store = await getSetting('store')
  const d = db()
  let content: React.ReactNode
  if (tab === 'stock') {
    // الأعداد على الأزرار من كل الأقسام، والجدول والإجمالي من القسم المختار
    const { category, ...rest } = sp
    const every = await stockRows(rest)
    const cats = await stockCategories(every)
    const rows = category ? await stockRows(sp) : every
    const t = stockTotals(rows)
    const m = (v: number) => formatMoney(v, store.currency)
    const noCost = rows.length > 0 && t.missing === rows.length
    content = (
      <>
        <Suspense>
          <ChipFilter param="category" label="القسم" all="الكل" total={new Set(every.map((r) => r.product_id)).size} options={cats} />
          <Toolbar>
            <SearchInput placeholder="ابحث باسم المنتج أو رقمه" />
            <SelectFilter param="filter" label="كل الأرصدة" options={[{ value: 'low', label: 'منخفض' }, { value: 'out', label: 'نفد' }]} />
          </Toolbar>
        </Suspense>
        {rows.length ? (
          <>
            <div className="a-table-wrap">
              <table className="a-table inv">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>العدد</th>
                    <th>سعر الشراء</th>
                    <th>سعر البيع</th>
                    <th>إجمالي سعر الشراء</th>
                    <th>إجمالي سعر البيع</th>
                    <th>الربح الصافي</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const cost = r.cost == null ? <Link href={`/admin/products/${r.product_id}`}>أضف السعر</Link> : m(r.cost)
                    const n = Math.max(0, r.stock)
                    const sums = [
                      { k: 'الشراء', v: r.cost == null ? '—' : m(n * r.cost) },
                      { k: 'البيع', v: m(n * r.price) },
                    ]
                    const gain = r.cost == null ? null : n * (r.price - r.cost)
                    const profit = <b className={gain == null ? undefined : gain < 0 ? 'inv__loss' : 'inv__gain'}>{gain == null ? '—' : m(gain)}</b>
                    return (
                      <tr key={`${r.product_id}-${r.variant_id}`}>
                        <td className="inv__p">
                          <div>
                            {r.thumb ? <img src={r.thumb} alt="" loading="lazy" /> : <i />}
                            <span>
                              <Link className="rowlink" href={`/admin/products/${r.product_id}`}>
                                {r.name}{r.label && ` ${r.label}`}
                              </Link>
                              <span className="small muted">{r.category || 'بدون قسم'}</span>
                              <span className="small muted inv__m">
                                <span>شراء {cost}</span>
                                <span>بيع {m(r.price)}</span>
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="inv__q">
                          <span className={`a-badge ${r.stock <= 0 ? 'a-badge--danger' : r.stock <= r.threshold ? 'a-badge--warn' : 'a-badge--ok'}`}>
                            <span className="num">{r.stock}</span>
                          </span>
                        </td>
                        <td className="num inv__d">{cost}</td>
                        <td className="num inv__d">{m(r.price)}</td>
                        {sums.map((s) => (
                          <td key={s.k} className="num inv__d"><b>{s.v}</b></td>
                        ))}
                        <td className="num inv__d">{profit}</td>
                        <td className="inv__e">
                          <StockAdjust productId={r.product_id} variantId={r.variant_id} label={`${r.name}${r.label ? ` (${r.label})` : ''}`} current={r.stock} />
                        </td>
                        <td className="inv__sum">
                          <div>
                            {sums.map((s) => (
                              <span key={s.k}>
                                <span>إجمالي {s.k}</span>
                                <b className="num">{s.v}</b>
                              </span>
                            ))}
                            <span>
                              <span>الربح الصافي</span>
                              {profit}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="a-stats inv-total">
              <div className="a-stat">
                <span>عدد القطع</span>
                <b className="num">{t.qty}</b>
              </div>
              <div className="a-stat">
                <span>إجمالي سعر الشراء</span>
                <b className="num">{noCost ? '—' : m(t.cost)}</b>
              </div>
              <div className="a-stat">
                <span>إجمالي سعر البيع</span>
                <b className="num">{m(t.value)}</b>
              </div>
              <div className="a-stat inv-total__p">
                <span>الربح الصافي</span>
                <b className="num">{noCost ? '—' : m(t.profit)}</b>
              </div>
            </div>
            {t.missing > 0 && (
              <div className="a-notice a-notice--warn small" style={{ marginTop: 10 }}>
                <div>
                  {noCost ? 'لم تكتب أسعار الشراء بعد.' : <>باقي <span className="num">{t.missing}</span> بدون سعر شراء، وهي غير محسوبة في إجمالي سعر الشراء والربح.</>} اضغط «أضف السعر» واكتبه في صفحة المنتج.
                </div>
              </div>
            )}
            <p className="small muted" style={{ marginTop: 10 }}>العدد هو المتاح للبيع. المحجوز لطلبات تنتظر التحويل مخصوم منه، ويرجع إذا انتهت المهلة أو أُلغي الطلب.</p>
          </>
        ) : (
          <p className="a-card a-empty">{category && !sp.q && !sp.filter ? 'لا توجد منتجات في هذا القسم' : 'لا توجد نتائج'}</p>
        )}
      </>
    )
  } else {
    const page = Number(sp.page) || 1
    const where: string[] = []
    const args: unknown[] = []
    if (sp.reason) {
      where.push('reason=?')
      args.push(sp.reason)
    }
    if (sp.product) {
      where.push('product_id=?')
      args.push(Number(sp.product))
    }
    if (sp.q) {
      where.push('(product_name ILIKE ? OR sku ILIKE ?)')
      args.push(`%${sp.q}%`, `%${sp.q.toUpperCase()}%`)
    }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const total = (await d.prepare(`SELECT COUNT(*) n FROM stock_movements ${w}`).get(...args) as { n: number }).n
    const rows = await d.prepare(`SELECT * FROM stock_movements ${w} ORDER BY id DESC LIMIT 50 OFFSET ?`).all(...args, (page - 1) * 50) as {
      id: number; product_id: number; product_name: string; sku: string; change: number; stock_after: number; reason: string; order_id: number | null; user_name: string | null; note: string | null; created_at: string
    }[]
    content = (
      <>
        <Suspense>
          <Toolbar>
            <SearchInput placeholder="اسم المنتج أو الرقم" />
            <SelectFilter param="reason" label="كل الأسباب" options={Object.entries(MOVEMENT_REASON_LABELS).map(([value, label]) => ({ value, label }))} />
          </Toolbar>
        </Suspense>
        <div className="a-table-wrap">
          <table className="a-table a-table--cards">
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>المنتج</th>
                <th>التغيير</th>
                <th>الرصيد بعدها</th>
                <th>السبب</th>
                <th>بواسطة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td data-label="التاريخ" className="small">{formatDateTime(m.created_at, store.timezone)}</td>
                  <td data-label="المنتج">
                    {m.product_name} <bdi className="small muted">{m.sku}</bdi>
                  </td>
                  <td data-label="التغيير" className="num" style={{ color: m.change > 0 ? 'var(--a-ok)' : 'var(--a-danger)', fontWeight: 700 }}>
                    {m.change > 0 ? '+' : ''}
                    {m.change}
                  </td>
                  <td data-label="الرصيد بعدها" className="num">{m.stock_after}</td>
                  <td data-label="السبب" className="small">
                    {MOVEMENT_REASON_LABELS[m.reason] || m.reason}
                    {m.order_id && (
                      <>
                        {' '}
                        — <Link href={`/admin/orders/${m.order_id}`}>الطلب</Link>
                      </>
                    )}
                    {m.note && <div className="muted">{m.note}</div>}
                  </td>
                  <td data-label="بواسطة" className="small">{m.user_name || 'النظام'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="a-empty">لا توجد حركات</p>}
        </div>
        <Suspense>
          <PagerLinks page={page} pages={Math.max(1, Math.ceil(total / 50))} />
        </Suspense>
      </>
    )
  }
  return (
    <>
      <PageHead title="المخزون" subtitle="أرصدة المنتجات والخيارات وسجل كل حركة مع السبب والتاريخ">
        {tab === 'stock' && <PdfButton kind="inventory" />}
      </PageHead>
      <div className="a-tabs">
        <Link href="/admin/inventory" aria-current={tab === 'stock' ? 'page' : undefined}>
          الأرصدة
        </Link>
        <Link href="/admin/inventory?tab=log" aria-current={tab === 'log' ? 'page' : undefined}>
          سجل الحركة
        </Link>
      </div>
      {content}
    </>
  )
}

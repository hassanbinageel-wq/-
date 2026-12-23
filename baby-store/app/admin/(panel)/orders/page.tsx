import Link from 'next/link'
import { Suspense } from 'react'
import { Download, Gift } from 'lucide-react'
import { can, requirePage } from '@/lib/server/auth'
import { listOrders } from '@/lib/server/admin/queries'
import { DeleteZone, PickAll, PickRow } from '@/components/admin/DeleteTools'
import { hasDeletePassword } from '@/lib/server/deletion'
import { getSetting } from '@/lib/server/settings'
import { formatMoney } from '@/lib/shared/money'
import { formatDateTime, formatDay } from '@/lib/shared/dates'
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, ORDER_STATUSES, PAYMENT_STATUSES } from '@/lib/shared/constants'
import { PageHead, OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/ui'
import { SearchInput, SelectFilter, DateFilter, DatePresets, PagerLinks, Toolbar } from '@/components/admin/UrlFilters'

export const metadata = { title: 'الطلبات' }

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requirePage(['orders', 'payments'])
  const sp = await searchParams
  const r = await listOrders({ q: sp.q, status: sp.status, payment: sp.payment, from: sp.from, to: sp.to, flag: sp.flag, page: Number(sp.page) || 1 })
  const store = await getSetting('store')
  const owner = can(user, 'owner')
  const ready = owner && (await hasDeletePassword())
  const qs = new URLSearchParams(Object.entries(sp).filter(([k]) => k !== 'page')).toString()
  return (
    <>
      <PageHead title="الطلبات" subtitle={<span className="num">{r.total} طلب</span>}>
        <a className="a-btn a-btn--ghost" href={`/api/admin/orders/export${qs ? `?${qs}` : ''}`}>
          <Download size={16} /> تصدير CSV
        </a>
      </PageHead>
      <Suspense>
        <Toolbar>
          <SearchInput placeholder="رقم الطلب، اسم العميل، الهاتف، مرجع التحويل" />
          <SelectFilter param="status" label="كل حالات الطلب" options={ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))} />
          <SelectFilter param="payment" label="كل حالات الدفع" options={PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABELS[s] }))} />
          <DatePresets />
          <DateFilter param="from" label="من تاريخ" />
          <DateFilter param="to" label="إلى تاريخ" />
          {Object.keys(sp).length > 0 && (
            <Link className="a-btn a-btn--ghost a-btn--sm" href="/admin/orders">
              مسح الفلاتر
            </Link>
          )}
        </Toolbar>
      </Suspense>
      {sp.flag === 'released' && <div className="a-notice a-notice--warn" style={{ marginBottom: 12 }}>طلبات معلقة انتهت مهلة حجزها وتحررت كمياتها — تحقق من التوفر وأعد الحجز قبل التأكيد.</div>}
      {r.rows.length ? (
        <DeleteZone kind="orders" ready={ready} ids={r.rows.map((x) => x.id)}>
          <div className="a-table-wrap">
            <table className="a-table a-table--cards a-table--orders">
              <thead>
                <tr>
                  {owner && <th><PickAll /></th>}
                  <th>الطلب</th>
                  <th>العميل</th>
                  <th>الإجمالي</th>
                  <th>المستلم</th>
                  <th>حالة الطلب</th>
                  <th>حالة الدفع</th>
                  <th>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((o) => (
                  <tr key={o.id}>
                    {owner && <td className="a-pick-cell"><PickRow id={o.id} label={o.number} /></td>}
                    <td data-label="الطلب" data-m="no">
                      <Link className="rowlink" href={`/admin/orders/${o.id}`}>
                        <bdi>{o.number}</bdi>
                      </Link>
                      <div className="small muted">
                        {o.items_count} منتج {o.is_gift ? <Gift size={13} style={{ display: 'inline' }} /> : null}
                        {o.stock_state === 'released' && o.status === 'pending' && <span className="a-badge a-badge--danger" style={{ marginInlineStart: 4 }}>انتهى الحجز</span>}
                      </div>
                    </td>
                    <td data-label="العميل" data-m="name">
                      <span>{o.customer_name}</span>
                      <div className="small muted" dir="ltr" style={{ textAlign: 'right' }}>+{o.customer_phone}</div>
                    </td>
                    <td className="num" data-label="الإجمالي" data-m="total">{formatMoney(o.total, store.currency)}</td>
                    <td className="num" data-label="المستلم" data-m="hide">{o.received ? formatMoney(o.received, store.currency) : '—'}</td>
                    <td data-label="حالة الطلب" data-m="st"><OrderStatusBadge status={o.status} /></td>
                    <td data-label="حالة الدفع" data-m="pay"><PaymentStatusBadge status={o.payment_status} /></td>
                    <td className="small muted" data-label="التاريخ" data-m="date">
                      <span className="a-only-table">{formatDateTime(o.created_at, store.timezone)}</span>
                      <span className="a-only-cards">{formatDay(o.created_at, store.timezone)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DeleteZone>
      ) : (
        <div className="a-card a-empty">لا توجد طلبات مطابقة</div>
      )}
      <Suspense>
        <PagerLinks page={r.page} pages={r.pages} />
      </Suspense>
    </>
  )
}

import Link from 'next/link'
import { Suspense } from 'react'
import { can, requirePage } from '@/lib/server/auth'
import { listCustomers } from '@/lib/server/admin/queries'
import { DeleteZone, PickAll, PickRow } from '@/components/admin/DeleteTools'
import { hasDeletePassword } from '@/lib/server/deletion'
import { getSetting } from '@/lib/server/settings'
import { formatMoney } from '@/lib/shared/money'
import { formatDate } from '@/lib/shared/dates'
import { formatIntl, waLink } from '@/lib/shared/phone'
import { PdfButton } from '@/components/admin/PdfButton'
import { PageHead, VipBadge } from '@/components/admin/ui'
import { VipCard } from '@/components/admin/VipCard'
import { vipThreshold } from '@/lib/server/customers'
import { SearchInput, SelectFilter, PagerLinks, Toolbar } from '@/components/admin/UrlFilters'

export const metadata = { title: 'العملاء' }

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requirePage('orders')
  const sp = await searchParams
  const vip = await vipThreshold()
  const only = sp.show === 'vip' && !!vip
  const r = await listCustomers(sp.q || '', Number(sp.page) || 1, { vip: only ? vip : null, top: only || sp.sort === 'top' })
  const store = await getSetting('store')
  const owner = can(user, 'owner')
  const ready = owner && (await hasDeletePassword())
  return (
    <>
      <PageHead title="العملاء" subtitle={<span className="num">{r.total} عميل — يُنشأ العميل تلقائياً عند أول طلب برقم واتساب</span>}>
        <PdfButton kind="customers" />
      </PageHead>
      {owner && <VipCard initial={await getSetting('vip')} />}
      <Suspense>
        <Toolbar>
          <SearchInput placeholder="ابحث بالاسم أو الجوال أو رقم الطلب" />
          {vip && <SelectFilter param="show" label="كل العملاء" options={[{ value: 'vip', label: 'المميزون فقط' }]} />}
          {!only && <SelectFilter param="sort" label="الأحدث طلباً" options={[{ value: 'top', label: 'الأعلى شراءً' }]} />}
        </Toolbar>
      </Suspense>
      {r.rows.length ? (
        <DeleteZone kind="customers" ready={ready} ids={r.rows.map((x) => x.id)}>
          <div className="a-table-wrap">
            <table className="a-table a-table--cards">
              <thead>
                <tr>
                  {owner && <th><PickAll /></th>}
                  <th>العميل</th>
                  <th>الهاتف</th>
                  <th>المدينة</th>
                  <th>الطلبات</th>
                  <th>مجموع المشتريات</th>
                  <th>آخر طلب</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((c) => (
                  <tr key={c.id}>
                    {owner && <td className="a-pick-cell"><PickRow id={c.id} label={c.name} /></td>}
                    <td data-label="العميل">
                      <Link className="rowlink" href={`/admin/customers/${c.id}`}>
                        {c.name}
                      </Link>{' '}
                      {vip && c.orders_total >= vip && <VipBadge />}
                    </td>
                    <td data-label="الهاتف"><bdi className="num">{formatIntl(c.phone)}</bdi></td>
                    <td data-label="المدينة">{c.city || '—'}</td>
                    <td data-label="الطلبات" className="num">{c.orders_count}</td>
                    <td data-label="مجموع المشتريات" className="num">{formatMoney(c.orders_total, store.currency)}</td>
                    <td data-label="آخر طلب" className="small muted">{formatDate(c.last_order_at, store.timezone)}</td>
                    <td data-cell="aux">
                      <a className="a-btn a-btn--wa a-btn--sm" href={waLink(c.phone)} target="_blank" rel="noopener noreferrer">
                        واتساب
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DeleteZone>
      ) : (
        <div className="a-card a-empty">{only ? 'لم يبلغ أي عميل هذا المبلغ بعد' : 'لا يوجد عملاء مطابقون'}</div>
      )}
      <Suspense>
        <PagerLinks page={r.page} pages={r.pages} />
      </Suspense>
    </>
  )
}

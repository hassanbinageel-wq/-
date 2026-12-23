import Link from 'next/link'
import { notFound } from 'next/navigation'
import { can, requirePage } from '@/lib/server/auth'
import { db } from '@/lib/server/db'
import { hasDeletePassword } from '@/lib/server/deletion'
import { DeleteOne } from '@/components/admin/DeleteTools'
import { customerPerks, pointsHistory } from '@/lib/server/loyalty'
import { customerSpending, vipThreshold } from '@/lib/server/customers'
import { getSetting } from '@/lib/server/settings'
import { formatMoney } from '@/lib/shared/money'
import { formatDateTime } from '@/lib/shared/dates'
import { formatIntl, waLink } from '@/lib/shared/phone'
import { PageHead, VipBadge, OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/ui'
import { CustomerNotes, CustomerAccountBox, CustomerPoints } from '@/components/admin/CustomerNotes'
import { PerksBox } from '@/components/admin/PerksBox'
import type { OrderRow } from '@/lib/server/orders'

export const metadata = { title: 'بيانات العميل' }

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage('orders')
  const id = Number((await params).id)
  const c = await db().prepare('SELECT * FROM customers WHERE id=?').get(id) as
    | { id: number; name: string; phone: string; country: string | null; city: string | null; area: string | null; address: string | null; notes: string | null; created_at: string }
    | undefined
  if (!c) notFound()
  const orders = await db().prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC').all(id) as OrderRow[]
  const store = await getSetting('store')
  const account = await db().prepare('SELECT id, email, email_verified, created_at, last_login_at FROM customer_accounts WHERE phone=?').get<{ id: number; email: string | null; email_verified: number; created_at: string; last_login_at: string | null }>(c.phone)
  const loyalty = await getSetting('loyalty')
  const points = account ? { history: await pointsHistory(account.id, 10) } : null
  const m = (v: number) => formatMoney(v, store.currency)
  const sum = await customerSpending(id)
  const vip = await vipThreshold()
  return (
    <>
      <PageHead title={vip && sum.spent >= vip ? <>{c.name} <VipBadge /></> : c.name} subtitle={<bdi className="num">{formatIntl(c.phone)}</bdi>}>
        <a className="a-btn a-btn--wa" href={waLink(c.phone)} target="_blank" rel="noopener noreferrer">
          تواصل عبر واتساب
        </a>
        {can(user, 'owner') && <DeleteOne kind="customers" ready={await hasDeletePassword()} id={c.id} name={c.name} />}
      </PageHead>
      <div className="a-stats" style={{ marginBottom: '1rem' }}>
        <div className="a-stat">
          <span>مجموع مشترياته</span>
          <b className="num">{m(sum.spent)}</b>
          {vip && sum.spent < vip && <span>باقي {m(vip - sum.spent)} ليصير عميلاً مميزاً</span>}
        </div>
        <div className="a-stat a-stat--ok">
          <span>المدفوع منها</span>
          <b className="num">{m(sum.paid)}</b>
        </div>
        <div className={`a-stat ${sum.remaining ? 'a-stat--warn' : ''}`}>
          <span>المتبقي عليه</span>
          <b className="num">{m(sum.remaining)}</b>
        </div>
        <div className="a-stat">
          <span>عدد الطلبات</span>
          <b className="num">{sum.orders}</b>
        </div>
      </div>
      <div className="a-grid a-grid--side">
        <div className="a-card">
          <h2>سجل الطلبات ({orders.length})</h2>
          <div className="a-table-wrap" style={{ border: 0 }}>
            <table className="a-table">
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link className="rowlink" href={`/admin/orders/${o.id}`}>
                        <bdi>{o.number}</bdi>
                      </Link>
                      <div className="small muted">{formatDateTime(o.created_at, store.timezone)}</div>
                    </td>
                    <td className="num">{m(o.total)}</td>
                    <td>
                      <OrderStatusBadge status={o.status} /> <PaymentStatusBadge status={o.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="a-grid">
          <div className="a-card">
            <h2>الهدايا والرصيد</h2>
            <PerksBox perks={await customerPerks(c.phone)} money={m} />
          </div>
          <div className="a-card">
            <h2>البيانات</h2>
            <dl className="a-kv">
              <dt>المدينة</dt>
              <dd>{[c.country, c.city, c.area].filter(Boolean).join('، ') || '—'}</dd>
              <dt>أول طلب</dt>
              <dd>{formatDateTime(c.created_at, store.timezone)}</dd>
            </dl>
          </div>
          {account && points && (loyalty.enabled || points.history.length > 0) && (
            <CustomerPoints
              accountId={account.id}
              history={points.history.map((h) => ({ ...h, at: formatDateTime(h.created_at, store.timezone) }))}
              editable={can(user, 'owner')}
            />
          )}
          <CustomerNotes id={c.id} notes={c.notes || ''} />
          <CustomerAccountBox
            account={account ? { id: account.id, email: account.email, verified: !!account.email_verified, created: formatDateTime(account.created_at, store.timezone), lastLogin: account.last_login_at ? formatDateTime(account.last_login_at, store.timezone) : null } : null}
          />
        </div>
      </div>
    </>
  )
}

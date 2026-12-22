import Link from 'next/link'
import { can, requirePage } from '@/lib/server/auth'
import { db } from '@/lib/server/db'
import { getSetting } from '@/lib/server/settings'
import { listAlerts, listCarts } from '@/lib/server/followup'
import { loyaltyStats, topAccounts } from '@/lib/server/loyalty'
import { formatDateTime } from '@/lib/shared/dates'
import { formatMoney } from '@/lib/shared/money'
import { formatIntl } from '@/lib/shared/phone'
import { PageHead } from '@/components/admin/ui'
import { FollowupActions, FollowupSettingsCard, LoyaltyCard, SpendGiftCard } from '@/components/admin/FollowupPanel'

export const metadata = { title: 'المتابعة والولاء' }

const TABS = [
  { key: 'alerts', label: 'التوفر' },
  { key: 'carts', label: 'السلات' },
  { key: 'gift', label: 'الهدية', owner: true },
  { key: 'points', label: 'النقاط', owner: true },
]

export default async function FollowupPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requirePage('orders')
  const owner = can(user, 'owner')
  const tabs = TABS.filter((t) => owner || !t.owner)
  const sp = await searchParams
  const tab = tabs.find((t) => t.key === sp.tab)?.key || 'alerts'
  const store = await getSetting('store')
  const at = (s: string) => formatDateTime(s, store.timezone)
  const settings = await getSetting('followup')
  let content: React.ReactNode

  if (tab === 'alerts') {
    const rows = await listAlerts()
    content = (
      <>
        <div className="a-notice small">
          يظهر للعميل زر «أعلمني إذا توفّر» على كل منتج نفد. عند توفره يصلك تنبيه هنا، وترسل الرسالة الجاهزة بضغطة. تُحذف الأرقام بعد 30 يوماً من المراسلة.
        </div>
        {rows.length ? (
          <div className="a-table-wrap">
            <table className="a-table a-table--cards">
              <thead>
                <tr>
                  <th>المنتج</th>
                  <th>رقم العميل</th>
                  <th>الحالة</th>
                  <th>منذ</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="المنتج">
                      <Link className="rowlink" href={`/admin/products/${r.productId}`}>
                        {r.product}
                      </Link>
                      {r.option && <div className="small muted">{r.option}</div>}
                    </td>
                    <td data-label="رقم العميل">
                      <bdi className="num">{formatIntl(r.phone)}</bdi>
                    </td>
                    <td data-label="الحالة">
                      {r.contactedAt ? <span className="a-badge">تمت مراسلته</span> : r.available > 0 ? <span className="a-badge a-badge--ok">متوفر الآن</span> : <span className="a-badge a-badge--warn">لم يتوفر بعد</span>}
                    </td>
                    <td data-label="منذ" className="small">{at(r.createdAt)}</td>
                    <td data-cell="actions">
                      <FollowupActions kind="alerts" id={r.id} wa={r.wa} contacted={!!r.contactedAt} ready={r.available > 0} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="a-card a-empty">لا أحد ينتظر منتجاً الآن.</p>
        )}
        {owner && <FollowupSettingsCard kind="alerts" initial={settings} />}
      </>
    )
  } else if (tab === 'carts') {
    const rows = await listCarts()
    const back = rows.filter((r) => r.orderId).length
    content = (
      <>
        <div className="a-notice small">
          يظهر هنا فقط من اختار «ذكّروني على واتساب إذا لم أكمل الطلب» في صفحة الطلب ثم لم يكمل. الرسالة فيها رابط يعيد له سلته كما كانت. تُحذف السلال بعد 30 يوماً.
          {back > 0 && <b> أكمل {back} منهم الطلب بعد مراسلته.</b>}
        </div>
        {rows.length ? (
          <div className="a-table-wrap">
            <table className="a-table a-table--cards">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>السلة</th>
                  <th>القيمة</th>
                  <th>آخر نشاط</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="العميل">
                      <b>{r.name || 'بدون اسم'}</b>
                      <div className="small">
                        <bdi className="num">{formatIntl(r.phone)}</bdi>
                      </div>
                    </td>
                    <td data-label="السلة">
                      {r.items.map((i, k) => (
                        <div key={k}>
                          {i.name} {i.qty > 1 && <span className="muted num">× {i.qty}</span>}
                          {i.options && <div className="small muted">{i.options}</div>}
                        </div>
                      ))}
                      {!r.items.length && '—'}
                    </td>
                    <td data-label="القيمة" className="num">{formatMoney(r.total, store.currency)}</td>
                    <td data-label="آخر نشاط" className="small">{at(r.updatedAt)}</td>
                    <td data-cell="actions">
                      {r.orderId ? (
                        <Link className="a-badge a-badge--ok" href={`/admin/orders/${r.orderId}`}>
                          أكمل الطلب {r.orderNumber}
                        </Link>
                      ) : (
                        <FollowupActions kind="carts" id={r.id} wa={r.wa} contacted={!!r.contactedAt} ready />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="a-card a-empty">لا توجد سلات متروكة الآن.</p>
        )}
        {owner && <FollowupSettingsCard kind="carts" initial={settings} />}
      </>
    )
  } else if (tab === 'gift') {
    const products = await db()
      .prepare("SELECT id, name, status, track_stock, stock FROM products WHERE type='simple' AND status<>'archived' ORDER BY name")
      .all<{ id: number; name: string; status: string; track_stock: number; stock: number }>()
    content = <SpendGiftCard initial={await getSetting('spendGift')} products={products.map((p) => ({ id: p.id, name: p.name, draft: p.status !== 'published', stock: p.track_stock ? p.stock : null }))} />
  } else {
    const stats = await loyaltyStats()
    const top = await topAccounts()
    content = (
      <>
        <LoyaltyCard initial={await getSetting('loyalty')} stats={stats} />
        {top.length > 0 && (
          <div className="a-card" style={{ maxWidth: 720 }}>
            <h2>أرصدة العملاء</h2>
            <div className="a-table-wrap" style={{ border: 0 }}>
              <table className="a-table">
                <tbody>
                  {top.map((c) => (
                    <tr key={c.id}>
                      <td>
                        {c.customer_id ? <Link className="rowlink" href={`/admin/customers/${c.customer_id}`}>{c.name}</Link> : <b>{c.name}</b>}
                        <div className="small muted"><bdi className="num">{formatIntl(c.phone)}</bdi></div>
                      </td>
                      <td className="num" style={{ textAlign: 'end' }}>{c.balance} نقطة</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <PageHead title="المتابعة والولاء" subtitle="ترجّع العميل، وتكافئ من يشتري أكثر" />
      <div className="a-tabs">
        {tabs.map((t) => (
          <Link key={t.key} href={`/admin/followup?tab=${t.key}`} aria-current={tab === t.key ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </div>
      <div className="a-grid">{content}</div>
    </>
  )
}

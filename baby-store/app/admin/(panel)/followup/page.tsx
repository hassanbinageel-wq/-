import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { can, requirePage } from '@/lib/server/auth'
import { getSetting } from '@/lib/server/settings'
import { listAlerts, listCarts } from '@/lib/server/followup'
import { loyaltyStats, storeSpends, topAccounts, welcomeSignups } from '@/lib/server/loyalty'
import { formatDateTime } from '@/lib/shared/dates'
import { formatMoney } from '@/lib/shared/money'
import { formatIntl } from '@/lib/shared/phone'
import { SearchInput, Toolbar } from '@/components/admin/UrlFilters'
import { SpendBalance } from '@/components/admin/SpendBalance'
import { PageHead } from '@/components/admin/ui'
import { listReviews } from '@/lib/server/reviews'
import { Stars } from '@/components/store/Reviews'
import { FollowupActions, ReviewActions, FollowupSettingsCard, LoyaltyCard, WelcomeCard } from '@/components/admin/FollowupPanel'

export const metadata = { title: 'المتابعة والولاء' }

const TABS = [
  { key: 'alerts', label: 'التوفر' },
  { key: 'carts', label: 'السلات' },
  { key: 'reviews', label: 'آراء العملاء' },
  { key: 'points', label: 'رصيد العميل', owner: true },
  { key: 'welcome', label: 'نافذة التسجيل', owner: true },
]

export default async function FollowupPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const user = await requirePage('orders')
  const owner = can(user, 'owner')
  const tabs = TABS.filter((t) => owner || !t.owner)
  const sp = await searchParams
  if (sp.tab === 'gift') redirect('/admin/spend-gift')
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
          يظهر هنا كل من كتب رقم واتساب صحيحاً في صفحة الطلب ثم لم يكمل، ويصلك إشعار في جرس اللوحة بعد انتهاء المهلة بعشر دقائق على الأكثر. الرسالة الجاهزة فيها رابط يعيد له سلته كما كانت. تُحذف السلال بعد 30 يوماً.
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
  } else if (tab === 'reviews') {
    const rows = await listReviews()
    content = (
      <>
        <div className="a-notice small">يكتب العميل رأيه من صفحة طلبه بعد اكتماله، ولا يظهر في المتجر إلا بعد موافقتك.</div>
        {rows.length ? (
          <div className="a-table-wrap">
            <table className="a-table a-table--cards">
              <thead>
                <tr>
                  <th>الرأي</th>
                  <th>المنتج</th>
                  <th>العميل</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="الرأي" className="a-review">
                      <Stars value={r.rating} />
                      <div>{r.body || <span className="muted small">بدون تعليق</span>}</div>
                    </td>
                    <td data-label="المنتج">
                      <Link className="rowlink" href={`/admin/products/${r.product_id}`}>{r.product}</Link>
                    </td>
                    <td data-label="العميل" className="small">
                      {r.name}{r.city && `، ${r.city}`}
                      <div><Link href={`/admin/orders/${r.order_id}`}><bdi>{r.order_number}</bdi></Link></div>
                    </td>
                    <td data-label="الحالة">
                      {r.status === 'approved' ? <span className="a-badge a-badge--ok">ظاهر</span> : r.status === 'hidden' ? <span className="a-badge">مخفي</span> : <span className="a-badge a-badge--warn">ينتظرك</span>}
                    </td>
                    <td data-cell="actions"><ReviewActions id={r.id} shown={r.status === 'approved'} pending={r.status === 'pending'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="a-card a-empty">لا توجد آراء بعد.</p>
        )}
      </>
    )
  } else if (tab === 'welcome') {
    const w = await welcomeSignups()
    content = (
      <>
        <WelcomeCard initial={await getSetting('welcome')} />
        <div className="a-stats">
          <div className="a-stat"><span>سجلوا من النافذة</span><b className="num">{w.total}</b></div>
          <div className="a-stat a-stat--ok"><span>طلبوا بعد التسجيل</span><b className="num">{w.ordered}</b></div>
          <div className="a-stat"><span>الرصيد المُهدى</span><b className="num">{formatMoney(w.given, store.currency)}</b></div>
        </div>
        {w.rows.length ? (
          <div className="a-table-wrap">
            <table className="a-table a-table--cards">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الجوال</th>
                  <th>الإيميل</th>
                  <th>سجّل في</th>
                  <th>رصيده الآن</th>
                  <th>طلباته</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {w.rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="الاسم">{r.customer_id ? <Link className="rowlink" href={`/admin/customers/${r.customer_id}`}>{r.name}</Link> : <b>{r.name}</b>}</td>
                    <td data-label="الجوال"><bdi className="num">{formatIntl(r.phone)}</bdi></td>
                    <td data-label="الإيميل" className="small" style={{ overflowWrap: 'anywhere' }}><bdi>{r.email || '—'}</bdi></td>
                    <td data-label="سجّل في" className="small">{at(r.created_at)}</td>
                    <td data-label="رصيده الآن" className="num">{formatMoney(r.balance, store.currency)}</td>
                    <td data-label="طلباته" className="num">{r.orders || <span className="muted">لم يطلب بعد</span>}</td>
                    <td data-cell="aux"><SpendBalance accountId={r.id} name={r.name} balance={r.balance} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="a-card a-empty">لم يسجل أحد من النافذة بعد.</p>
        )}
      </>
    )
  } else {
    const stats = await loyaltyStats()
    const top = await topAccounts(sp.q)
    const spends = await storeSpends()
    content = (
      <>
        <LoyaltyCard initial={await getSetting('loyalty')} stats={stats} />
        {(top.length > 0 || sp.q) && (
          <div className="a-card" style={{ maxWidth: 720 }}>
            <h2>أرصدة العملاء</h2>
            <p className="small muted">اشترى من المحل واستخدم رصيده؟ ابحث عنه واضغط «استخدمه في المحل»، ويُخصم المبلغ ويُسجل اليوم والوقت.</p>
            <Suspense>
              <Toolbar>
                <SearchInput placeholder="ابحث بالاسم أو الجوال" />
              </Toolbar>
            </Suspense>
            {!top.length && <p className="a-empty">لا يوجد حساب بهذا الاسم أو الرقم</p>}
            <div className="a-table-wrap" style={{ border: 0 }}>
              <table className="a-table">
                <tbody>
                  {top.map((c) => (
                    <tr key={c.id}>
                      <td>
                        {c.customer_id ? <Link className="rowlink" href={`/admin/customers/${c.customer_id}`}>{c.name}</Link> : <b>{c.name}</b>}
                        <div className="small muted"><bdi className="num">{formatIntl(c.phone)}</bdi></div>
                      </td>
                      <td className="num" style={{ textAlign: 'end' }}>
                        <span className="bal-cell">
                          <b>{formatMoney(c.balance, store.currency)}</b>
                          <SpendBalance accountId={c.id} name={c.name} balance={Number(c.balance)} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {spends.length > 0 && (
          <div className="a-card" style={{ maxWidth: 720 }}>
            <h2>استخدموا رصيدهم في المحل</h2>
            <ul className="bal-log">
              {spends.map((x) => (
                <li key={x.id}>
                  <span>
                    {x.customer_id ? <Link className="rowlink" href={`/admin/customers/${x.customer_id}`}>{x.name}</Link> : <b>{x.name}</b>}
                    <span className="small muted">{at(x.at)}{x.user_name && ` — سجّله ${x.user_name}`}</span>
                    {x.note && <span className="small muted">{x.note}</span>}
                  </span>
                  <b className="num">{formatMoney(Number(x.amount), store.currency)}</b>
                </li>
              ))}
            </ul>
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

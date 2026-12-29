import Link from 'next/link'
import { Suspense } from 'react'
import { AlertTriangle, Boxes, CheckCircle2, Circle, Clock, CreditCard, MessageSquareText, PackageCheck, ShoppingBag, TrendingUp, Wallet, Hourglass, Users, Eye, Radio, CalendarDays } from 'lucide-react'
import { requirePage, can } from '@/lib/server/auth'
import { getSetting } from '@/lib/server/settings'
import { liveCounts, moneyStats, resolveRange, setupChecklist, topProducts } from '@/lib/server/admin/stats'
import { profitStats } from '@/lib/server/admin/profit'
import { visitFunnel, visitStats } from '@/lib/server/visits'
import { pendingReviews } from '@/lib/server/reviews'
import { countAr } from '@/lib/shared/count'
import { VisitFunnel } from '@/components/admin/VisitFunnel'
import { listOrders, lowStockItems } from '@/lib/server/admin/queries'
import { formatMoney } from '@/lib/shared/money'
import { formatDate, formatDateTime } from '@/lib/shared/dates'
import { RangePicker } from '@/components/admin/UrlFilters'
import { ProfitSection } from '@/components/admin/ProfitSection'
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/ui'

export const metadata = { title: 'الرئيسية' }

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requirePage()
  const sp = await searchParams
  const store = await getSetting('store')
  const m = (c: number) => formatMoney(c, store.currency)
  const live = await liveCounts()
  const range = await resolveRange(sp)
  const showMoney = can(user, ['owner', 'payments'])
  const showOrders = can(user, ['orders', 'payments'])
  const money = showMoney ? await moneyStats(range) : null
  const profit = showMoney ? await profitStats(range) : null
  const visits = can(user, 'owner') ? await visitStats(range) : null
  const top = showOrders || can(user, 'products') ? await topProducts(range, 6) : []
  const low = can(user, 'products') ? await lowStockItems(100) : []
  const recent = showOrders ? (await listOrders({ perPage: 8 })).rows : []
  const checklist = can(user, 'owner') ? await setupChecklist() : []
  const todo = checklist.filter((c) => !c.done)
  const funnel = visits ? await visitFunnel(range) : null
  const reviews = showOrders ? await pendingReviews() : 0
  const out = low.filter((l) => l.stock <= 0).length
  const near = low.length - out
  const orders = (n: number) => countAr(n, ['طلب واحد', 'طلبان', 'طلبات', 'طلباً'])
  const needs = [
    showOrders && live.underReview > 0 && { icon: CreditCard, title: `${orders(live.underReview)}: راجع تحويلها`, text: 'العميل أرسل التحويل وينتظر تأكيدك', href: '/admin/orders?payment=under_review', button: 'مراجعة' },
    showOrders && live.awaitingTransfer > 0 && { icon: Wallet, title: `${orders(live.awaitingTransfer)} بانتظار التحويل`, text: 'ذكّرهم على واتساب', href: '/admin/orders?payment=awaiting_transfer', button: 'عرض الطلبات' },
    showOrders && live.preparing > 0 && { icon: PackageCheck, title: `${orders(live.preparing)} للتجهيز والشحن`, text: 'مؤكدة وما انشحنت', href: '/admin/orders?status=preparing', button: 'عرض الطلبات' },
    showOrders && live.released > 0 && { icon: Clock, title: `انتهى حجز ${orders(live.released)}`, text: 'راجع توفر المنتجات قبل التأكيد', href: '/admin/orders?flag=released', button: 'مراجعة' },
    low.length > 0 && { icon: Boxes, title: [out && `نفد ${out}`, near && `قارب ينفد ${near}`].filter(Boolean).join('، و'), text: low.slice(0, 3).map((l) => `${l.name}${l.label ? ` ${l.label}` : ''}`).join('، ') + (low.length > 3 ? ` و${low.length - 3} غيرها` : ''), href: '/admin/inventory?filter=low', button: 'تحديث المخزون' },
    reviews > 0 && { icon: MessageSquareText, title: `${countAr(reviews, ['رأي واحد', 'رأيان', 'آراء', 'رأياً'])} بانتظار موافقتك`, text: 'ما يظهر في المتجر إلا بعد موافقتك', href: '/admin/followup?tab=reviews', button: 'مراجعة' },
  ].filter((n) => !!n)

  return (
    <>
      <div className="a-page-head">
        <div>
          <h1>مرحباً {user.name}</h1>
          <p>ملخص المتجر — {range.label}</p>
        </div>
        <Suspense>
          <RangePicker />
        </Suspense>
      </div>
      {sp.denied && <div className="a-notice a-notice--danger" style={{ marginBottom: 12 }}>ليست لديك صلاحية لفتح تلك الصفحة.</div>}

      {needs.length > 0 ? (
        <section className="a-card a-needs" aria-labelledby="needs-t">
          <h2 id="needs-t">يحتاج منك الآن</h2>
          <ul>
            {needs.map((n, i) => (
              <li key={n.title}>
                <span className="a-needs__icon"><n.icon size={21} aria-hidden="true" /></span>
                <span className="a-grow">
                  <b>{n.title}</b>
                  <span className="small muted">{n.text}</span>
                </span>
                <Link href={n.href} className={`a-btn ${i ? 'a-btn--ghost' : ''}`}>{n.button}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="a-card a-needs a-needs--none"><CheckCircle2 size={20} color="#23704f" aria-hidden="true" /> كل شيء تمام، ما فيه شي ينتظرك الآن.</p>
      )}

      {todo.length > 0 && (
        <details className="a-card a-setup">
          <summary>
            <span className="a-grow">
              <b>إعداد المتجر: باقي {countAr(todo.length, ['خطوة واحدة', 'خطوتان', 'خطوات', 'خطوة'])}</b>
              <progress value={checklist.length - todo.length} max={checklist.length} aria-label="تقدّم الإعداد" />
            </span>
            <span className="a-btn a-btn--ghost">عرض الخطوات</span>
          </summary>
          <ul className="a-checklist">
            {checklist.map((c) => (
              <li key={c.text}>
                {c.done ? <CheckCircle2 size={18} color="#23704f" /> : <Circle size={18} color="#8a5a00" />}
                <Link href={c.href} style={{ textDecoration: c.done ? 'line-through' : 'underline', color: c.done ? '#6b6472' : 'inherit' }}>
                  {c.text}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      {profit && <ProfitSection stats={profit} label={range.label} money={m} editable={can(user, 'products')} />}

      {visits && (
        <section aria-labelledby="visits-t" style={{ marginBottom: '1rem' }}>
          <h2 id="visits-t" className="a-section-t">
            زيارات الموقع
            <span className="small muted">
              {visits.since ? <>منذ {formatDate(`${visits.since} 12:00:00`, 'UTC')}: <b className="num">{visits.total}</b> زائر — زياراتك أنت لا تُحسب</> : 'يبدأ العد مع أول زائر — زياراتك أنت لا تُحسب'}
            </span>
          </h2>
          <div className="a-stats">
            <div className="a-stat">
              <span><CalendarDays size={16} /> زوار اليوم</span>
              <b className="num">{visits.today}</b>
            </div>
            <div className="a-stat">
              <span><Users size={16} /> الزوار ({range.label})</span>
              <b className="num">{visits.visitors}</b>
            </div>
            <div className="a-stat">
              <span><Eye size={16} /> الصفحات المشاهدة ({range.label})</span>
              <b className="num">{visits.views}</b>
            </div>
            <div className={`a-stat ${visits.online ? 'a-stat--ok' : ''}`}>
              <span><Radio size={16} /> يتصفحون الآن</span>
              <b className="num">{visits.online}</b>
            </div>
          </div>
        </section>
      )}

      {funnel && <VisitFunnel data={funnel} label={range.label} />}

      {money && (
        <div className="a-stats" style={{ marginBottom: '1rem' }}>
          <div className="a-stat a-stat--ok">
            <span><TrendingUp size={16} /> قيمة الطلبات المكتملة</span>
            <b className="num">{m(money.completedValue)}</b>
            <span className="num">{money.completedCount} طلب</span>
          </div>
          <div className="a-stat">
            <span><ShoppingBag size={16} /> قيمة كل الطلبات (غير الملغاة)</span>
            <b className="num">{m(money.ordersValue)}</b>
            <span className="num">{money.ordersCount} طلب</span>
          </div>
          <div className="a-stat a-stat--ok">
            <span><Wallet size={16} /> المبالغ المحصلة (المسجلة)</span>
            <b className="num">{m(money.collected - money.refunded)}</b>
            {money.refunded > 0 && <span className="num">بعد خصم استردادات {m(money.refunded)}</span>}
          </div>
          <div className="a-stat a-stat--warn">
            <span><Hourglass size={16} /> مبالغ متبقية على طلبات مفتوحة</span>
            <b className="num">{m(money.outstanding)}</b>
          </div>
        </div>
      )}

      <div className="a-grid a-grid--2">
        {showOrders && (
          <div className="a-card">
            <div className="a-row a-row--between" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>أحدث الطلبات</h2>
              <Link href="/admin/orders" className="a-btn a-btn--ghost a-btn--sm">كل الطلبات</Link>
            </div>
            {recent.length ? (
              <div className="a-table-wrap" style={{ border: 0 }}>
                <table className="a-table">
                  <tbody>
                    {recent.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <Link className="rowlink" href={`/admin/orders/${o.id}`}><bdi>{o.number}</bdi></Link>
                          <div className="small muted">{o.customer_name}</div>
                        </td>
                        <td className="num">{m(o.total)}</td>
                        <td><OrderStatusBadge status={o.status} /><br /><PaymentStatusBadge status={o.payment_status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="a-empty">لا توجد طلبات بعد</p>
            )}
          </div>
        )}
        <div className="a-grid">
          {top.length > 0 && (
            <div className="a-card">
              <h2>الأكثر طلباً ({range.label})</h2>
              <ol style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                {top.map((t) => (
                  <li key={`${t.product_id}-${t.name}`} style={{ padding: '0.2rem 0' }}>
                    {t.name} — <b className="num">{t.qty}</b> قطعة {showMoney && <span className="muted small num">({m(t.value)})</span>}
                  </li>
                ))}
              </ol>
            </div>
          )}
          {can(user, 'products') && (
            <div className="a-card">
              <div className="a-row a-row--between" style={{ marginBottom: 8 }}>
                <h2 style={{ margin: 0 }}>مخزون منخفض</h2>
                <Link href="/admin/inventory?filter=low" className="a-btn a-btn--ghost a-btn--sm">المخزون</Link>
              </div>
              {low.length ? (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {low.slice(0, 10).map((l) => (
                    <li key={`${l.product_id}-${l.variant_id}`} className="a-row a-row--between" style={{ padding: '0.3rem 0', borderBottom: '1px dashed var(--a-border)' }}>
                      <Link href={`/admin/products/${l.product_id}`}>
                        {l.name} {l.label && <span className="muted small">({l.label})</span>}
                      </Link>
                      <span className={`a-badge ${l.stock <= 0 ? 'a-badge--danger' : 'a-badge--warn'}`}>
                        {l.stock <= 0 ? <AlertTriangle size={12} /> : null} <span className="num">{l.stock}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">لا توجد منتجات منخفضة المخزون 🎉</p>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="small muted" style={{ marginTop: '1rem' }}>آخر تحديث: {formatDateTime(new Date(), store.timezone)}</p>
    </>
  )
}

import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowRight, ChevronLeft, Download, MessageCircle, UserRound } from 'lucide-react'
import { can, requirePage } from '@/lib/server/auth'
import { localDay, ordersByCustomer, type OrderCustomer } from '@/lib/server/admin/queries'
import { DeleteOne, DeleteZone, PickAll, PickRow } from '@/components/admin/DeleteTools'
import { hasDeletePassword } from '@/lib/server/deletion'
import { getSetting } from '@/lib/server/settings'
import { formatMoney } from '@/lib/shared/money'
import { formatWhen } from '@/lib/shared/dates'
import { formatIntl, waLink } from '@/lib/shared/phone'
import { PerksBox } from '@/components/admin/PerksBox'
import { customerPerks } from '@/lib/server/loyalty'
import { PdfButton } from '@/components/admin/PdfButton'
import { PageHead, OrderStateBadge } from '@/components/admin/ui'
import { OrderFilterBar, PagerLinks } from '@/components/admin/UrlFilters'

export const metadata = { title: 'الطلبات' }

const count = (n: number, one: string, two: string, few: string, many: string) => (n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`)
const ordersCount = (n: number) => count(n, 'طلب واحد', 'طلبين', 'طلبات', 'طلب')
const itemsCount = (n: number) => count(n, 'منتج واحد', 'منتجين', 'منتجات', 'منتج')

/** لون ثابت لكل عميل حسب رقمه */
function Avatar({ c, big }: { c: OrderCustomer; big?: boolean }) {
  const tone = [...c.phone].reduce((a, x) => (a * 7 + x.charCodeAt(0)) % 5, 0)
  return (
    <span className="ob-av" data-tone={tone} data-big={big || undefined} aria-hidden>
      {[...c.name.trim()][0] || '؟'}
    </span>
  )
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requirePage(['orders', 'payments'])
  const sp = await searchParams
  const f = { q: sp.q, status: sp.status, payment: sp.payment, from: sp.from, to: sp.to, flag: sp.flag }
  const r = await ordersByCustomer({ ...f, page: Number(sp.page) || 1 }, sp.c)
  const store = await getSetting('store')
  const owner = can(user, 'owner')
  const ready = owner && (await hasDeletePassword())
  const money = (v: number) => formatMoney(v, store.currency)
  const href = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) (v ? p.set(k, v) : p.delete(k))
    return `/admin/orders${p.size ? `?${p}` : ''}`
  }
  const qs = new URLSearchParams(Object.entries(f).filter((x): x is [string, string] => !!x[1])).toString()
  const p = r.person
  const perks = p && (await customerPerks(p.phone))
  const hidden = p ? p.orders - r.rows.length : 0
  return (
    // على الجوال تظهر القائمة، وعند اختيار عميل تظهر طلباته وحدها
    <div className="ob-page" data-open={sp.c && p ? '' : undefined}>
      <PageHead title="الطلبات" subtitle={<span className="num">{r.total ? `${ordersCount(r.total)} من ${count(r.peopleTotal, 'عميل واحد', 'عميلين', 'عملاء', 'عميل')}` : 'لا توجد طلبات'}</span>}>
        <PdfButton kind="orders" />
        <a className="a-btn a-btn--ghost" href={`/api/admin/orders/export${qs ? `?${qs}` : ''}`}>
          <Download size={16} /> تصدير CSV
        </a>
      </PageHead>
      <Suspense>
        <OrderFilterBar today={localDay(store.timezone || 'UTC', new Date())} />
      </Suspense>
      {sp.flag === 'released' && <div className="a-notice a-notice--warn" style={{ marginBottom: 12 }}>طلبات معلقة انتهت مهلة حجزها وتحررت كمياتها — تحقق من التوفر وأعد الحجز قبل التأكيد.</div>}
      {r.people.length || p ? (
        <div className="ob">
          <nav className="ob-list" aria-label="العملاء">
            {r.people.map((c) => (
              <Link key={c.phone} href={href({ c: c.phone })} scroll={false} className="ob-who" aria-current={c.phone === p?.phone ? 'true' : undefined}>
                <Avatar c={c} />
                <span className="ob-who__name">
                  <b>{c.name}</b>
                  <span className="small muted"><span className="ob-last">آخر طلب </span>{formatWhen(c.last_at, store.timezone)}</span>
                </span>
                <span className="ob-who__end">
                  <span className="a-badge a-badge--primary num">{ordersCount(c.orders)}</span>
                  {c.active === 0 ? (
                    <span className="small muted">ملغي</span>
                  ) : c.remaining > 0 ? (
                    <b className="small num ob-due">باقي {money(c.remaining)}</b>
                  ) : (
                    <b className="small ob-ok">مدفوع كامل</b>
                  )}
                </span>
              </Link>
            ))}
            <Suspense>
              <PagerLinks page={r.page} pages={r.pages} />
            </Suspense>
          </nav>
          {p && (
            <section className="ob-one" aria-label={`طلبات ${p.name}`}>
              <Link className="ob-back" href={href({ c: null })} scroll={false}>
                <ArrowRight size={18} /> كل العملاء
              </Link>
              <header className="ob-one__head">
                <Avatar c={p} big />
                <div className="a-grow">
                  <h2>{p.name}</h2>
                  <bdi className="small muted num">{formatIntl(p.phone)}</bdi>
                </div>
                <div className="a-row">
                  {p.customer_id && can(user, 'orders') && (
                    <Link className="a-btn a-btn--ghost a-btn--sm" href={`/admin/customers/${p.customer_id}`}>
                      <UserRound size={15} /> بيانات العميل
                    </Link>
                  )}
                  <a className="a-btn a-btn--wa a-btn--sm" href={waLink(p.phone)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={15} /> واتساب
                  </a>
                </div>
              </header>
              <dl className="ob-sums">
                <div>
                  <dt>مجموع طلباته</dt>
                  <dd className="num">{money(p.spent)}</dd>
                </div>
                <div>
                  <dt>وصل منه</dt>
                  <dd className="num">{money(p.paid)}</dd>
                </div>
                <div>
                  <dt>الباقي عليه</dt>
                  <dd className={`num ${p.remaining ? 'ob-due' : ''}`}>{money(p.remaining)}</dd>
                </div>
              </dl>
              {perks && <PerksBox perks={perks} money={money} />}
              <DeleteZone key={p.phone} kind="orders" ready={ready} ids={r.rows.map((x) => x.id)}>
                {owner && r.rows.length > 1 && (
                  <label className="ob-all small muted">
                    <PickAll /> تحديد الكل
                  </label>
                )}
                <ul className="ob-orders">
                  {r.rows.map((o) => (
                    <li key={o.id} data-pick={owner || undefined}>
                      {owner && <PickRow id={o.id} label={o.number} />}
                      <Link className="ob-no" href={`/admin/orders/${o.id}`}>
                        <bdi className="num">{o.number}</bdi>
                      </Link>
                      <span className="ob-items muted">
                        {itemsCount(o.items_count)} {o.has_gift && <b className="small ob-ok">+ هدية مجانية</b>}
                      </span>
                      <span className="ob-st">
                        <OrderStateBadge o={o} />
                        {o.stock_state === 'released' && o.status === 'pending' && <span className="a-badge a-badge--danger">انتهى الحجز</span>}
                        {o.is_gift ? <span className="a-badge a-badge--primary">{o.recipient_name ? `إهداء إلى ${o.recipient_name}` : 'إهداء'}</span> : null}
                      </span>
                      <span className="ob-date small muted">{formatWhen(o.created_at, store.timezone)}</span>
                      <b className="ob-total num">{money(o.total)}</b>
                      {owner ? <DeleteOne kind="orders" ready={ready} id={o.id} name={o.number} inList /> : <ChevronLeft className="ob-go" size={17} aria-hidden />}
                    </li>
                  ))}
                </ul>
              </DeleteZone>
              {hidden > 0 && r.rows.length < 200 && (
                <p className="ob-more small muted">
                  له {ordersCount(hidden)} خارج التصفية الحالية. <Link href={`/admin/orders?c=${p.phone}`}>عرض كل طلباته</Link>
                </p>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="a-card a-empty">لا توجد طلبات مطابقة</div>
      )}
    </div>
  )
}

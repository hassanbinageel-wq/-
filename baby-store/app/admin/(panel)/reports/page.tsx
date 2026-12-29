import { Suspense } from 'react'
import { requirePage } from '@/lib/server/auth'
import { getSetting } from '@/lib/server/settings'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { searchStats } from '@/lib/server/visits'
import { Delta } from '@/components/admin/Delta'
import { countAr } from '@/lib/shared/count'
import { dailySeries, moneyStats, previousRange, resolveRange, statusBreakdown, topProducts } from '@/lib/server/admin/stats'
import { profitStats } from '@/lib/server/admin/profit'
import { ProfitSection } from '@/components/admin/ProfitSection'
import { formatMoney } from '@/lib/shared/money'
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@/lib/shared/constants'
import { PageHead } from '@/components/admin/ui'
import { RangePicker } from '@/components/admin/UrlFilters'
import { DailyChart, CsvDownload } from '@/components/admin/DailyChart'

export const metadata = { title: 'التقارير' }

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePage('owner')
  const r = await resolveRange(await searchParams)
  const store = await getSetting('store')
  const m = (c: number) => formatMoney(c, store.currency)
  const s = await moneyStats(r)
  const profit = await profitStats(r)
  const series = await dailySeries(r)
  const top = await topProducts(r, 15)
  const br = await statusBreakdown(r)
  const search = await searchStats(r)
  const before = await previousRange(r)
  const was = await moneyStats(before)
  const wasProfit = await profitStats(before)
  const compared = was.ordersCount > 0 || was.collected > 0
  const avg = (x: typeof s) => (x.ordersCount ? Math.round(x.ordersValue / x.ordersCount) : 0)
  const delta = (now: number, prev: number) => compared && <Delta now={now} was={prev} text={m(prev)} />
  return (
    <>
      <PageHead title="التقارير" subtitle={compared ? `${r.label}، مقارنة ${before.label}` : r.label}>
        <Suspense>
          <RangePicker />
        </Suspense>
        <CsvDownload
          name={`report-${r.from}-${r.to}.csv`}
          label="تصدير CSV"
          rows={[['اليوم', 'عدد الطلبات', 'قيمة الطلبات', 'المحصل'], ...series.map((d) => [d.date, d.orders, d.value / 100, d.collected / 100])]}
        />
      </PageHead>
      <ProfitSection stats={profit} prev={wasProfit} label={r.label} money={m} editable />
      <div className="a-stats" style={{ marginBottom: '1rem' }}>
        <div className="a-stat">
          <span>عدد الطلبات (غير الملغاة)</span>
          <b className="num">{s.ordersCount}</b>
          {compared && <Delta now={s.ordersCount} was={was.ordersCount} text={String(was.ordersCount)} />}
        </div>
        <div className="a-stat">
          <span>قيمة الطلبات</span>
          <b className="num">{m(s.ordersValue)}</b>
          {delta(s.ordersValue, was.ordersValue)}
        </div>
        <div className="a-stat a-stat--ok">
          <span>قيمة المكتملة</span>
          <b className="num">{m(s.completedValue)}</b>
          {delta(s.completedValue, was.completedValue)}
        </div>
        <div className="a-stat a-stat--ok">
          <span>المحصل (بعد الاستردادات)</span>
          <b className="num">{m(s.collected - s.refunded)}</b>
          {delta(s.collected - s.refunded, was.collected - was.refunded)}
        </div>
        <div className="a-stat a-stat--warn">
          <span>المتبقي على الطلبات المفتوحة</span>
          <b className="num">{m(s.outstanding)}</b>
        </div>
        <div className="a-stat">
          <span>متوسط قيمة الطلب</span>
          <b className="num">{m(avg(s))}</b>
          {delta(avg(s), avg(was))}
        </div>
        <div className="a-stat">
          <span>طلبات ملغاة</span>
          <b className="num">{s.cancelled}</b>
        </div>
      </div>
      <div className="a-card" style={{ marginBottom: '1rem' }}>
        <h2>قيمة الطلبات اليومية</h2>
        <DailyChart data={series} />
      </div>
      <div className="a-card a-searches" style={{ marginBottom: '1rem' }}>
        <h2>ماذا يبحث عنه العملاء؟</h2>
        <div className="a-searches__cols">
          {([['bad', 'بحثوا ولم يجدوا', search.missing], ['ok', 'الأكثر بحثاً', search.top]] as const).map(([kind, title, list]) => (
            <section key={kind}>
              <h3 data-kind={kind}>{title}</h3>
              {list.map((x) => (
                <div key={x.term} className="a-searches__row">
                  <Search size={16} aria-hidden="true" />
                  <b>{x.term}</b>
                  <span className="small muted num">{countAr(x.hits, ['مرة', 'مرتين', 'مرات', 'مرة'])}</span>
                  {kind === 'bad' && (
                    <Link className="a-btn a-btn--ghost a-btn--sm" href={`/admin/products/new?name=${encodeURIComponent(x.term)}`}>
                      أضف منتجاً
                    </Link>
                  )}
                </div>
              ))}
              {!list.length && <p className="muted small">{kind === 'bad' ? 'كل ما بحثوا عنه موجود عندك.' : 'لا بحث في هذه الفترة.'}</p>}
            </section>
          ))}
        </div>
      </div>
      <div className="a-grid a-grid--3">
        <div className="a-card">
          <h2>الأكثر طلباً</h2>
          <table className="a-table">
            <tbody>
              {top.map((t) => (
                <tr key={`${t.product_id}-${t.name}`}>
                  <td>{t.name}</td>
                  <td className="num">{t.qty}</td>
                  <td className="num small">{m(t.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!top.length && <p className="muted small">لا بيانات</p>}
        </div>
        <div className="a-card">
          <h2>حالات الطلبات</h2>
          <table className="a-table">
            <tbody>
              {br.orders.map((x) => (
                <tr key={x.k}>
                  <td>{ORDER_STATUS_LABELS[x.k as keyof typeof ORDER_STATUS_LABELS] || x.k}</td>
                  <td className="num">{x.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="a-card">
          <h2>حالات الدفع</h2>
          <table className="a-table">
            <tbody>
              {br.payments.map((x) => (
                <tr key={x.k}>
                  <td>{PAYMENT_STATUS_LABELS[x.k as keyof typeof PAYMENT_STATUS_LABELS] || x.k}</td>
                  <td className="num">{x.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>
        المحصل = التحويلات التي سجلها الموظفون بعد مراجعة السندات خلال الفترة. القيم المعروضة بعملة المتجر الحالية.
      </p>
    </>
  )
}

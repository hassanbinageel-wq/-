import Link from 'next/link'
import { Hourglass, ShoppingBag, Tag, TrendingUp } from 'lucide-react'
import type { ProfitStats } from '@/lib/server/admin/profit'
import { countAr } from '@/lib/shared/count'
import { Delta } from './Delta'

const ordersCount = (n: number) => countAr(n, ['طلب واحد', 'طلبين', 'طلبات', 'طلب'])

export function ProfitSection({ stats: s, prev, label, money, editable }: { stats: ProfitStats; prev?: ProfitStats | null; label: string; money: (v: number) => string; editable: boolean }) {
  const { paid, expected, uncounted, missing } = s
  const was = prev?.paid
  const none = !paid.orders && uncounted > 0
  const margin = paid.sales > 0 ? Math.round((paid.profit / paid.sales) * 100) : null
  return (
    <section aria-labelledby="profit-t" style={{ marginBottom: '1rem' }}>
      <h2 id="profit-t" className="a-section-t">
        الأرباح <span className="small muted">{label}، بدون رسوم التوصيل</span>
      </h2>
      <div className="a-stats">
        <div className={`a-stat ${paid.profit < 0 ? 'a-stat--bad' : 'a-stat--ok'}`}>
          <span><TrendingUp size={16} /> ربحك</span>
          <b className="num">{none ? '—' : money(paid.profit)}</b>
          <span className="num">{margin == null ? 'من الطلبات المدفوعة' : `${margin}% من مبيعاتك`}</span>
          {was && !none && <Delta now={paid.profit} was={was.profit} text={money(was.profit)} />}
        </div>
        <div className="a-stat">
          <span><ShoppingBag size={16} /> بعت بـ</span>
          <b className="num">{none ? '—' : money(paid.sales)}</b>
          <span className="num">{paid.orders ? `من ${ordersCount(paid.orders)}` : 'ما فيه طلبات محسوبة'}</span>
          {was && !none && <Delta now={paid.sales} was={was.sales} text={money(was.sales)} />}
        </div>
        <div className="a-stat">
          <span><Tag size={16} /> اشتريتها بـ</span>
          <b className="num">{none ? '—' : money(paid.cost)}</b>
          <span>سعر الشراء مع الهدايا المجانية</span>
          {was && !none && <Delta now={paid.cost} was={was.cost} text={money(was.cost)} neutral />}
        </div>
        <div className="a-stat a-stat--warn">
          <span><Hourglass size={16} /> ربح متوقع</span>
          <b className="num">{money(expected.profit)}</b>
          <span className="num">{expected.orders ? `إذا اندفعت ${ordersCount(expected.orders)}` : 'ما فيه طلبات تنتظر الدفع'}</span>
        </div>
      </div>
      {uncounted > 0 && (
        <div className="a-notice small" style={{ marginTop: 10 }}>
          <div>
          <b>{ordersCount(uncounted)} ما انحسب ربحه</b> لأن فيه منتجات بدون سعر شراء. اكتبه وينحسب الربح على طول:{' '}
          {missing.slice(0, 8).map((x, i) => (
            <span key={x.id ?? x.name}>
              {i > 0 && '، '}
              {x.id && editable ? <Link href={`/admin/products/${x.id}#price`}>{x.name}</Link> : x.name}
            </span>
          ))}
          {missing.length > 8 && ` و${missing.length - 8} غيرها`}
          </div>
        </div>
      )}
    </section>
  )
}

import Link from 'next/link'
import { Coins, Gift } from 'lucide-react'
import { formatDate } from '@/lib/shared/dates'
import type { CustomerPerks } from '@/lib/server/loyalty'

const giftsTitle = (n: number) =>
  n === 0 ? 'ما له هدية مجانية' : n === 1 ? 'له هدية مجانية واحدة' : n === 2 ? 'له هديتين مجانية' : `له ${n} ${n <= 10 ? 'هدايا' : 'هدية'} مجانية`

/** هدايا العميل من المتجر ورصيده، في مكان واحد */
export function PerksBox({ perks, money }: { perks: CustomerPerks; money: (v: number) => string }) {
  const { gifts, points: p, enabled } = perks
  const taken = gifts.filter((g) => g.taken).length
  const showPoints = enabled || !!(p && (p.balance || p.used || p.pending))
  return (
    <section className="perks" aria-label="الهدايا والرصيد">
      <div>
        <Gift size={20} aria-hidden />
        <div>
          <b>{giftsTitle(gifts.length)}</b>
          {gifts.length > 1 && (
            <span className="small">
              {taken === 0 ? (
                <span className="ob-due">ما أخذ منها شي للحين</span>
              ) : taken === gifts.length ? (
                <span className="ob-ok">أخذها كلها</span>
              ) : (
                <>
                  <span className="ob-ok">أخذ {taken}</span>، <span className="ob-due">وباقي له {gifts.length - taken}</span>
                </>
              )}
            </span>
          )}
          {gifts.length > 0 && (
            <ul>
              {gifts.map((g) => (
                <li key={g.id}>
                  {g.image && <img src={g.image} alt="" />}
                  <span>
                    <span>{g.name}</span>
                    <span className="small muted">
                      مع طلب <Link href={`/admin/orders/${g.order_id}`}><bdi className="num">{g.number}</bdi></Link>
                    </span>
                    {g.taken ? (
                      <span className="a-badge a-badge--ok">أخذها{g.taken_at && ` ${formatDate(g.taken_at)}`}</span>
                    ) : (
                      <span className="a-badge a-badge--warn">{g.shipped_at ? `في الطريق له من ${formatDate(g.shipped_at)}` : 'ما أخذها للحين'}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {showPoints && (
        <div>
          <Coins size={20} aria-hidden />
          {p ? (
            <div>
              <b>
                رصيده الحين <span className="num ob-ok">{money(p.balance)}</span>
              </b>
              {p.pending > 0 && <span className="small muted">وله {money(p.pending)} تُضاف بعد اكتمال طلبه ودفعه</span>}
              <span className="small muted">{p.used > 0 ? `استخدم منه ${money(p.used)}` : 'ما استخدم منه شي'}</span>
            </div>
          ) : (
            <div>
              <b>ما له رصيد</b>
              <span className="small muted">ما عنده حساب في المتجر بهذا الرقم</span>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

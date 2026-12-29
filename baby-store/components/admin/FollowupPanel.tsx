'use client'

import { useState } from 'react'
import { MessageCircle, Trash2 } from 'lucide-react'
import { api, confirmAction, Field, MoneyInput, NumInput, Switch, useAction, useAdmin } from './ui'
import type { FollowupSettings, LoyaltySettings, SpendGiftSettings, WelcomeSettings } from '@/lib/shared/types'

/** يفتح واتساب بالرسالة الجاهزة ويسجل أن العميل رُوسل */
export function FollowupActions({ kind, id, wa, contacted, ready }: { kind: 'alerts' | 'carts'; id: number; wa: string; contacted: boolean; ready: boolean }) {
  const { run, busy } = useAction()
  return (
    <div className="a-row" style={{ flexWrap: 'nowrap' }}>
      {ready && (
        <a className={`a-btn a-btn--sm ${contacted ? 'a-btn--ghost' : 'a-btn--wa'}`} href={wa} target="_blank" rel="noopener noreferrer" onClick={() => !contacted && void run(() => api('POST', `followup/${kind}/${id}/contacted`, {}))}>
          <MessageCircle size={15} /> {contacted ? 'راسله مجدداً' : 'أرسل الرسالة'}
        </a>
      )}
      <button type="button" className="a-icon-btn" aria-label="حذف من القائمة" disabled={busy} onClick={() => confirmAction('حذف هذا الرقم من القائمة؟') && run(() => api('DELETE', `followup/${kind}/${id}`), 'حُذف من القائمة')}>
        <Trash2 size={16} />
      </button>
    </div>
  )
}

export function ReviewActions({ id, shown, pending }: { id: number; shown: boolean; pending: boolean }) {
  const { run, busy } = useAction()
  const set = (status: 'approved' | 'hidden', msg: string) => run(() => api('PUT', `reviews/${id}`, { status }), msg)
  return (
    <div className="a-row a-actions">
      {!shown && (
        <button type="button" className="a-btn a-btn--sm" disabled={busy} onClick={() => set('approved', 'ظهر الرأي في المتجر')}>
          {pending ? 'اعتماد' : 'إظهار'}
        </button>
      )}
      {(shown || pending) && (
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" disabled={busy} onClick={() => set('hidden', 'أُخفي الرأي')}>
          إخفاء
        </button>
      )}
      <button type="button" className="a-btn a-btn--sm a-btn--del" disabled={busy} onClick={() => confirmAction('حذف هذا الرأي نهائياً؟') && run(() => api('DELETE', `reviews/${id}`), 'حُذف الرأي')}>
        <Trash2 size={15} /> حذف
      </button>
    </div>
  )
}

export function FollowupSettingsCard({ kind, initial }: { kind: 'alerts' | 'carts'; initial: FollowupSettings }) {
  const [v, setV] = useState(initial)
  const { run, busy } = useAction()
  const alerts = kind === 'alerts'
  return (
    <div className="a-card a-form" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: 0 }}>{alerts ? 'إعدادات التنبيه' : 'إعدادات السلات المتروكة'}</h2>
      {alerts ? (
        <Switch checked={v.alertsEnabled} onChange={(x) => setV({ ...v, alertsEnabled: x })} label="إظهار «أعلمني إذا توفّر» على المنتجات التي نفدت" />
      ) : (
        <>
          <Switch checked={v.cartsEnabled} onChange={(x) => setV({ ...v, cartsEnabled: x })} label="متابعة السلات المتروكة" />
          <Field label="تُعد السلة متروكة بعد (دقيقة)" hint="من 15 دقيقة إلى 3 أيام">
            <NumInput value={v.cartDelayMinutes} min={15} max={4320} onChange={(n) => setV({ ...v, cartDelayMinutes: n || 60 })} />
          </Field>
        </>
      )}
      <Field
        label="نص الرسالة"
        hint={
          alerts ? (
            <>تُستبدل تلقائياً: <bdi>{'{product_name}'}</bdi> اسم المنتج، <bdi>{'{product_link}'}</bdi> رابطه، <bdi>{'{store_name}'}</bdi> اسم المتجر</>
          ) : (
            <>تُستبدل تلقائياً: <bdi>{'{customer_name}'}</bdi> الاسم، <bdi>{'{items}'}</bdi> المنتجات، <bdi>{'{total}'}</bdi> القيمة، <bdi>{'{cart_link}'}</bdi> رابط السلة، <bdi>{'{store_name}'}</bdi> اسم المتجر</>
          )
        }
      >
        <textarea className="a-textarea" rows={alerts ? 5 : 9} value={alerts ? v.alertMessage : v.cartMessage} onChange={(e) => setV(alerts ? { ...v, alertMessage: e.target.value } : { ...v, cartMessage: e.target.value })} />
      </Field>
      <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/followup', v), 'تم الحفظ')}>
        حفظ
      </button>
    </div>
  )
}

export function SpendGiftCard({ initial, products }: { initial: SpendGiftSettings; products: { id: number; name: string; draft: boolean; stock: number | null }[] }) {
  const { money } = useAdmin()
  const { run, busy } = useAction()
  const [v, setV] = useState(initial)
  const chosen = products.find((p) => p.id === v.productId)
  return (
    <div className="a-card a-form" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: 0 }}>هدية عند مبلغ معيّن</h2>
      <p className="small muted" style={{ margin: 0 }}>
        تُضاف الهدية إلى الطلب تلقائياً عندما تبلغ قيمة المنتجات بعد الخصم المبلغ الذي تحدده، ويرى العميل في سلته كم بقي له.
      </p>
      <Switch checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="تفعيل الهدية" />
      <Field label="المبلغ">
        <MoneyInput value={v.threshold} onChange={(c) => setV({ ...v, threshold: c || 0 })} />
      </Field>
      <Field label="منتج الهدية" hint="باختيار منتج تنقص كميته مع كل هدية، وتتوقف الهدية إن نفد. يمكن أن يكون مسودة لا تُباع في المتجر.">
        <select className="a-select" value={v.productId ?? ''} onChange={(e) => setV({ ...v, productId: Number(e.target.value) || null })}>
          <option value="">بدون منتج</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.draft ? ' — مسودة' : ''}
              {p.stock != null ? ` — المتوفر ${p.stock}` : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label="اسم الهدية للعميل (اختياري)" hint={chosen ? 'اتركه فارغاً ليظهر اسم المنتج. وصورة المنتج تظهر في السلة.' : 'اتركه فارغاً ليظهر «هدية مفاجأة» مع صورة بوكس الهدية.'}>
        <input className="a-input" value={v.name} maxLength={80} placeholder="مثال: عينة عطر" onChange={(e) => setV({ ...v, name: e.target.value })} />
      </Field>
      {v.enabled && v.threshold > 0 && (
        <div className="a-notice small">
          من تبلغ منتجاته {money(v.threshold)} يحصل على «{v.name.trim() || chosen?.name || 'هدية مفاجأة'}» مجاناً.
        </div>
      )}
      <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/spendGift', { ...v, name: v.name.trim() }), 'تم الحفظ')}>
        حفظ
      </button>
    </div>
  )
}

export function LoyaltyCard({ initial, stats }: { initial: LoyaltySettings; stats: { balance: number; used: number; accounts: number } }) {
  const { money } = useAdmin()
  const { run, busy } = useAction()
  const [v, setV] = useState(initial)
  return (
    <div className="a-card a-form" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: 0 }}>رصيد العميل</h2>
      <p className="small muted" style={{ margin: 0 }}>
        جزء من قيمة مشترياته يرجع له رصيداً، ويستخدمه خصماً في طلبه القادم.
      </p>
      <Switch checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="تفعيل" />
      <Field label="كم % يرجع للعميل من مشترياته؟">
        <div style={{ maxWidth: 160 }}>
          <NumInput value={v.percent} min={1} max={50} onChange={(n) => setV({ ...v, percent: n || 1 })} />
        </div>
      </Field>
      <div className="a-notice small">
        مثال: اشترى بـ{money(30000)}، يرجع له {money(300 * v.percent)} خصماً في طلبه القادم.
      </div>
      <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/loyalty', { enabled: v.enabled, percent: v.percent }), 'تم الحفظ')}>
        حفظ
      </button>
      <p className="small muted" style={{ margin: 0 }}>
        للعملاء المسجلين بحساب. يُضاف الرصيد عندما تجعل الطلب «مكتمل» ودفعه «مدفوع»، ويُسحب إن رجع الطلب.
      </p>
      {stats.accounts > 0 && (
        <p className="small muted" style={{ margin: 0 }}>
          رصيد العملاء الآن {money(stats.balance)}، واستُخدم منه {money(stats.used)}.
        </p>
      )}
    </div>
  )
}

export function WelcomeCard({ initial }: { initial: WelcomeSettings }) {
  const { money } = useAdmin()
  const { run, busy } = useAction()
  const [v, setV] = useState(initial)
  return (
    <div className="a-card a-form" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: 0 }}>نافذة التسجيل</h2>
      <p className="small muted" style={{ margin: 0 }}>
        تظهر لغير المسجلين عند فتح الموقع، ومن يسجل منها يُضاف المبلغ إلى رصيده ويستخدمه خصماً في طلبه القادم.
      </p>
      <Switch checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="إظهار النافذة" />
      <Field label="الرصيد الذي يحصل عليه من يسجل">
        <div style={{ maxWidth: 220 }}>
          <MoneyInput value={v.amount} onChange={(c) => setV({ ...v, amount: c || 0 })} />
        </div>
      </Field>
      {v.enabled && v.amount > 0 && <div className="a-notice small"><div>يقرأ الزائر: سجّل واحصل على {money(v.amount)}</div></div>}
      <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/welcome', v), 'تم الحفظ')}>
        حفظ
      </button>
    </div>
  )
}

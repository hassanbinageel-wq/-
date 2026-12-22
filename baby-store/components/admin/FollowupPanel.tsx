'use client'

import { useState } from 'react'
import { MessageCircle, Trash2 } from 'lucide-react'
import { api, confirmAction, Field, MoneyInput, NumInput, Switch, useAction, useAdmin } from './ui'
import type { FollowupSettings, LoyaltySettings, SpendGiftSettings } from '@/lib/shared/types'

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

export function FollowupSettingsCard({ kind, initial }: { kind: 'alerts' | 'carts'; initial: FollowupSettings }) {
  const [v, setV] = useState(initial)
  const { run, busy } = useAction()
  const alerts = kind === 'alerts'
  return (
    <div className="a-card a-form" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: 0 }}>{alerts ? 'إعدادات التنبيه' : 'إعدادات التذكير'}</h2>
      {alerts ? (
        <Switch checked={v.alertsEnabled} onChange={(x) => setV({ ...v, alertsEnabled: x })} label="إظهار «أعلمني إذا توفّر» على المنتجات التي نفدت" />
      ) : (
        <>
          <Switch checked={v.cartsEnabled} onChange={(x) => setV({ ...v, cartsEnabled: x })} label="إظهار خيار التذكير في صفحة الطلب" />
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
  const gift = v.name.trim() || chosen?.name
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
          <option value="">بدون منتج (اسم فقط)</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.draft ? ' — مسودة' : ''}
              {p.stock != null ? ` — المتوفر ${p.stock}` : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label={chosen ? 'اسم الهدية للعميل (اختياري)' : 'اسم الهدية للعميل'} hint={chosen ? 'اتركه فارغاً ليظهر اسم المنتج' : undefined}>
        <input className="a-input" value={v.name} maxLength={80} placeholder="مثال: عينة عطر" onChange={(e) => setV({ ...v, name: e.target.value })} />
      </Field>
      {v.enabled && gift && v.threshold > 0 && (
        <div className="a-notice small">
          من تبلغ منتجاته {money(v.threshold)} يحصل على «{gift}» مجاناً.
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
  const back = v.redeemPoints ? (v.earnRate * v.redeemValue) / v.redeemPoints : 0
  const example = 30000
  return (
    <div className="a-card a-form" style={{ maxWidth: 720 }}>
      <h2 style={{ margin: 0 }}>نقاط الولاء</h2>
      <p className="small muted" style={{ margin: 0 }}>
        للعملاء المسجلين بحساب. تُضاف نقاط الطلب عندما تجعل حالته «مكتمل» ودفعه «مدفوع»، وتُسحب إن أُرجع أو استُرد مبلغه.
      </p>
      <Switch checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="تفعيل النقاط" />
      <div className="a-grid a-grid--2">
        <Field label={`نقاط عن كل ${money(100)}`}>
          <NumInput value={v.earnRate} min={1} max={100} onChange={(n) => setV({ ...v, earnRate: n || 1 })} />
        </Field>
        <Field label="أقصى ما يُدفع بالنقاط (%)" hint="من قيمة المنتجات بعد الخصم">
          <NumInput value={v.maxPercent} min={1} max={100} onChange={(n) => setV({ ...v, maxPercent: n || 1 })} />
        </Field>
        <Field label="كل كم نقطة تُستبدل">
          <NumInput value={v.redeemPoints} min={1} max={100000} onChange={(n) => setV({ ...v, redeemPoints: n || 1 })} />
        </Field>
        <Field label="قيمتها خصماً">
          <MoneyInput value={v.redeemValue} onChange={(c) => setV({ ...v, redeemValue: c || 0 })} />
        </Field>
      </div>
      <div className="a-notice small">
        طلب بقيمة {money(example)} يكسب {Math.floor((example * v.earnRate) / 100)} نقطة، أي ما يعادل {Math.round(back * 10) / 10}% مما دفعه العميل.
      </div>
      <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/loyalty', v), 'تم الحفظ')}>
        حفظ
      </button>
      {stats.accounts > 0 && (
        <p className="small muted" style={{ margin: 0 }}>
          رصيد العملاء الآن {stats.balance} نقطة، واستُخدم {stats.used} نقطة في الطلبات.
        </p>
      )}
    </div>
  )
}

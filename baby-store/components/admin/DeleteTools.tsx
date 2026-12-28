'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { api, useAction, useAdmin, Field, Modal } from './ui'

type Kind = 'orders' | 'customers'
type Props = { kind: Kind; ready: boolean }

const TEXT: Record<Kind, { one: string; many: (n: number) => string; done: string; effects: string[] }> = {
  orders: {
    one: 'حذف الطلب',
    many: (n) => (n === 1 ? 'حذف طلب واحد' : n === 2 ? 'حذف طلبين' : `حذف ${n} ${n <= 10 ? 'طلبات' : 'طلباً'}`),
    done: 'تم الحذف',
    effects: [
      'يُحذف الطلب نهائياً مع مدفوعاته وسنداته وملاحظاته، ويخرج من التقارير.',
      'إذا لم يُشحن الطلب بعد، تعود كمياته للمخزون.',
    ],
  },
  customers: {
    one: 'حذف العميل',
    many: (n) => (n === 1 ? 'حذف عميل واحد' : n === 2 ? 'حذف عميلين' : `حذف ${n} ${n <= 10 ? 'عملاء' : 'عميلاً'}`),
    done: 'تم الحذف',
    effects: ['يُحذف سجل العميل وملاحظاتك عنه وحسابه في المتجر نهائياً.'],
  },
}

function DeleteDialog({ kind, ready, ids, name, onClose, onDone }: Props & { ids: number[]; name?: string; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [withOrders, setWithOrders] = useState(false)
  const { toast } = useAdmin()
  const { run, busy } = useAction()
  const t = TEXT[kind]
  const title = name ? `${t.one} ${name}` : t.many(ids.length)
  return (
    <Modal title={title} onClose={onClose}>
      {!ready ? (
        <div className="a-form">
          <p style={{ margin: 0 }}>الحذف يحتاج كلمة سر خاصة، ولم تعيّنها بعد.</p>
          <Link className="a-btn" href="/admin/settings?tab=delete">
            تعيين كلمة سر الحذف
          </Link>
        </div>
      ) : (
        <form
          className="a-form"
          onSubmit={(e) => {
            e.preventDefault()
            run(
              async () => {
                await api('POST', `${kind}/delete`, kind === 'customers' ? { ids, password, withOrders } : { ids, password })
                toast(t.done)
                onDone()
              },
              undefined,
              { refresh: false },
            )
          }}
        >
          <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
            {t.effects.map((x) => (
              <li key={x}>{x}</li>
            ))}
            {kind === 'customers' && !withOrders && <li>تبقى طلباته السابقة في صفحة الطلبات باسمه ورقمه.</li>}
          </ul>
          {kind === 'customers' && (
            <label className="a-check">
              <input type="checkbox" checked={withOrders} onChange={(e) => setWithOrders(e.target.checked)} />
              <span>احذف كل طلباته أيضاً</span>
            </label>
          )}
          <div className="a-notice a-notice--danger">لا يمكن التراجع عن الحذف.</div>
          <Field label="كلمة سر الحذف">
            <input className="a-input" dir="ltr" type="password" autoComplete="off" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <div className="a-row">
            <button type="submit" className="a-btn a-btn--danger" disabled={busy || !password}>
              <Trash2 size={16} /> حذف نهائي
            </button>
            <button type="button" className="a-btn a-btn--ghost" onClick={onClose}>
              إلغاء
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

/** زر حذف في صفحة الطلب أو العميل، أو في سطر الطلب بالقائمة (inList) */
export function DeleteOne({ kind, ready, id, name, inList }: Props & { id: number; name: string; inList?: boolean }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  return (
    <>
      <button type="button" className={`a-btn a-btn--ghost a-btn--del ${inList ? 'ob-del' : ''}`} aria-label={`حذف ${name}`} onClick={() => setOpen(true)}>
        <Trash2 size={16} /> <span>حذف</span>
      </button>
      {open && (
        <DeleteDialog
          kind={kind}
          ready={ready}
          ids={[id]}
          name={name}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false)
            if (!inList) router.replace(`/admin/${kind}`)
            router.refresh()
          }}
        />
      )}
    </>
  )
}

const Sel = createContext<{ ids: number[]; picked: Set<number>; set: (ids: number[], on: boolean) => void } | null>(null)

/** يحيط بجدول ليضيف التحديد والحذف الجماعي (الصفوف الظاهرة فقط) */
export function DeleteZone({ kind, ready, ids, children }: Props & { ids: number[]; children: ReactNode }) {
  const [raw, setRaw] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const picked = new Set(ids.filter((i) => raw.has(i)))
  const set = (list: number[], on: boolean) => {
    const next = new Set(picked)
    for (const i of list) if (on) next.add(i); else next.delete(i)
    setRaw(next)
  }
  return (
    <Sel.Provider value={{ ids, picked, set }}>
      {picked.size > 0 && (
        <div className="a-selbar">
          <b className="a-grow">
            المحدد: <span className="num">{picked.size}</span>
          </b>
          <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => setRaw(new Set())}>
            إلغاء التحديد
          </button>
          <button type="button" className="a-btn a-btn--danger a-btn--sm" onClick={() => setOpen(true)}>
            <Trash2 size={15} /> حذف
          </button>
        </div>
      )}
      {children}
      {open && (
        <DeleteDialog
          kind={kind}
          ready={ready}
          ids={[...picked]}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false)
            setRaw(new Set())
            router.refresh()
          }}
        />
      )}
    </Sel.Provider>
  )
}

export function PickAll() {
  const s = useContext(Sel)!
  return <input type="checkbox" className="a-pick" aria-label="تحديد الكل" checked={s.ids.length > 0 && s.picked.size === s.ids.length} onChange={(e) => s.set(s.ids, e.target.checked)} />
}

export function PickRow({ id, label }: { id: number; label: string }) {
  const s = useContext(Sel)!
  return <input type="checkbox" className="a-pick" aria-label={`تحديد ${label}`} checked={s.picked.has(id)} onChange={(e) => s.set([id], e.target.checked)} />
}

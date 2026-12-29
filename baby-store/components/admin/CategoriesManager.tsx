'use client'

import { useState } from 'react'
import { Plus, Pencil, Trash2, Eye, EyeOff } from 'lucide-react'
import { api, useAction, PageHead, SortableList, Modal, Field, Switch, ImageUpload, confirmAction } from './ui'

type Cat = { id: number; name: string; slug: string; description: string; imageId: number | null; imageUrl: string | null; visible: boolean; hiddenFilters: string[]; seoTitle: string; seoDescription: string; count: number }

export function CategoriesManager({ initial }: { initial: Cat[] }) {
  const [items, setItems] = useState(initial)
  const [edit, setEdit] = useState<Cat | null>(null)
  const { run } = useAction()
  const filters = [
    { key: 'size', label: 'الحجم' },
    { key: 'color', label: 'اللون' },
    { key: 'price', label: 'السعر' },
    { key: 'stock', label: 'التوفر والعروض' },
  ]
  return (
    <>
      <PageHead title="الأقسام" subtitle="اسحب لإعادة الترتيب، واضغط «ظاهر» لإخفاء القسم من المتجر أو إظهاره.">
        <button type="button" className="a-btn" onClick={() => setEdit({ id: 0, name: '', slug: '', description: '', imageId: null, imageUrl: null, visible: true, hiddenFilters: [], seoTitle: '', seoDescription: '', count: 0 })}>
          <Plus size={16} /> قسم جديد
        </button>
      </PageHead>
      <div className="a-card">
        <SortableList
          items={items}
          getId={(c) => c.id}
          onReorder={(next) => {
            setItems(next)
            run(() => api('POST', 'categories/reorder', { ids: next.map((c) => c.id) }), 'تم حفظ الترتيب', { refresh: false })
          }}
          render={(c, handle) => (
            <div className="a-sortable-item a-cat" style={c.visible ? undefined : { background: 'var(--a-bg)' }}>
              {handle}
              {c.imageUrl ? <img src={c.imageUrl} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8 }} /> : null}
              <span className="a-grow">
                <b>{c.name}</b>
                <div className="small muted">
                  {c.count} منتج<span className="a-wide"> · <bdi dir="ltr">/category/{c.slug}</bdi></span>
                </div>
              </span>
              <div className="a-row a-actions">
              <button
                type="button"
                className={`a-btn a-btn--ghost a-btn--sm ${c.visible ? 'is-shown' : ''}`}
                aria-label={c.visible ? `إخفاء «${c.name}» من المتجر` : `إظهار «${c.name}» في المتجر`}
                title={c.visible ? 'ظاهر في المتجر، اضغط لإخفائه' : 'مخفي، اضغط لإظهاره'}
                onClick={() => run(() => api('PUT', `categories/${c.id}/visible`, { visible: !c.visible }).then(() => setItems((x) => x.map((y) => (y.id === c.id ? { ...y, visible: !c.visible } : y)))), c.visible ? `أُخفي «${c.name}» من المتجر` : `ظهر «${c.name}» في المتجر`, { refresh: false })}
              >
                {c.visible ? <><Eye size={15} /> ظاهر</> : <><EyeOff size={15} /> مخفي</>}
              </button>
              <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => setEdit(c)}>
                <Pencil size={15} /> تعديل
              </button>
              <button type="button" className="a-btn a-btn--sm a-btn--del" onClick={() => confirmAction(`حذف القسم «${c.name}»؟`) && run(() => api('DELETE', `categories/${c.id}`).then(() => setItems((x) => x.filter((y) => y.id !== c.id))), 'تم الحذف')}>
                <Trash2 size={15} /> حذف
              </button>
              </div>
            </div>
          )}
        />
        {!items.length && <p className="a-empty">لا توجد أقسام</p>}
      </div>
      {edit && (
        <Modal title={edit.id ? `تعديل ${edit.name}` : 'قسم جديد'} onClose={() => setEdit(null)}>
          <div className="a-form">
            <Field label="الاسم">
              <input className="a-input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label="الرابط المختصر" hint="فارغ = من الاسم">
              <input className="a-input" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} />
            </Field>
            <Field label="الوصف">
              <textarea className="a-textarea" rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </Field>
            <Field label="الصورة">
              <ImageUpload value={edit.imageId} url={edit.imageUrl} purpose="category" onChange={(id, url) => setEdit({ ...edit, imageId: id, imageUrl: url })} />
            </Field>
            <Switch checked={edit.visible} onChange={(v) => setEdit({ ...edit, visible: v })} label="ظاهر في المتجر" />
            <Field label="الفلاتر المخفية في صفحة هذا القسم" hint="تظهر الفلاتر تلقائياً فقط إذا كانت لمنتجات القسم قيم لها؛ ويمكنك إخفاء ما لا يناسب القسم">
              <div className="a-row">
                {filters.map((f) => (
                  <label key={f.key} className="a-check">
                    <input type="checkbox" checked={edit.hiddenFilters.includes(f.key)} onChange={(e) => setEdit({ ...edit, hiddenFilters: e.target.checked ? [...edit.hiddenFilters, f.key] : edit.hiddenFilters.filter((x) => x !== f.key) })} />
                    <span>إخفاء {f.label}</span>
                  </label>
                ))}
              </div>
            </Field>
            <Field label="عنوان محركات البحث">
              <input className="a-input" value={edit.seoTitle} onChange={(e) => setEdit({ ...edit, seoTitle: e.target.value })} />
            </Field>
            <Field label="وصف محركات البحث">
              <textarea className="a-textarea" rows={2} value={edit.seoDescription} onChange={(e) => setEdit({ ...edit, seoDescription: e.target.value })} />
            </Field>
            <button
              type="button"
              className="a-btn"
              onClick={() =>
                run(async () => {
                  const body = { name: edit.name, slug: edit.slug, description: edit.description, imageId: edit.imageId, visible: edit.visible, hiddenFilters: edit.hiddenFilters, seoTitle: edit.seoTitle, seoDescription: edit.seoDescription }
                  if (edit.id) await api('PUT', `categories/${edit.id}`, body)
                  else await api('POST', 'categories', body)
                  setEdit(null)
                  window.location.reload()
                }, 'تم الحفظ', { refresh: false })
              }
            >
              حفظ
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

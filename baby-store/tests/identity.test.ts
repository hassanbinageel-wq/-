// تحويل متجر قائم من الهوية السابقة إلى «زهر» دون فقد بيانات
import { test } from 'node:test'
import assert from 'node:assert/strict'

process.env.PGLITE_DIR = 'memory://'

test('التحويل لا يحذف بيانات، ولا يمس ما عدّله المالك، ولا يتكرر', async () => {
  const { db, tx } = await import('../lib/server/db')
  const { applyIdentity } = await import('../lib/server/identity')
  const { getPublishedAppearance, ensureAppearance } = await import('../lib/server/appearance')
  const { listBackups } = await import('../lib/server/backup')
  const { setSetting, getSetting } = await import('../lib/server/settings')
  const { defaultAppearance } = await import('../lib/shared/theme')
  const d = db()
  const one = async (sql: string, ...a: unknown[]) => (await d.prepare(sql).get<Record<string, unknown>>(...a))!

  // متجر جديد يبدأ بهوية زهر ولا يُحوَّل
  await ensureAppearance()
  assert.equal((await getPublishedAppearance()).brand.name, 'زهر')
  assert.equal((await listBackups()).length, 0)

  // متجر قائم بالهوية السابقة
  const old = defaultAppearance()
  old.brand.name = 'غيمة'
  old.footer.social.instagram = 'https://instagram.com/x'
  await d.prepare("DELETE FROM meta WHERE key='identity'").run()
  await d.prepare("UPDATE appearance_versions SET data=? WHERE status='published'").run(JSON.stringify(old))
  await d.prepare("INSERT INTO appearance_versions(status,data) VALUES('draft',?)").run(JSON.stringify(old))
  await d.prepare("DELETE FROM categories").run()
  await d.prepare("INSERT INTO categories(name,slug) VALUES('ملابس المواليد','baby-clothes'),('قسم أضافه المالك','custom')").run()
  await d.prepare("INSERT INTO products(type,sku,name,slug,status,price,is_demo) VALUES('simple','GH-1','بدلة','a','published',100,1),('simple','GH-2','منتج المالك','b','published',100,0)").run()
  await d.prepare("UPDATE pages SET content='نص كتبه المالك' WHERE slug='about'").run()
  await setSetting('store', { ...(await getSetting('store')), orderPrefix: 'GH', skuPrefix: 'MINE' })

  await tx(applyIdentity)
  const a = await getPublishedAppearance()
  assert.equal(a.brand.name, 'زهر')
  assert.equal(a.theme.preset, 'burgundy')
  assert.equal(a.footer.social.instagram, 'https://instagram.com/x')
  assert.ok(a.home.sections.filter((s) => s.type === 'tag_group').every((s) => s.tagGroupId))
  assert.equal((await one("SELECT COUNT(*) n FROM appearance_versions WHERE status='archived'")).n, 2)
  assert.equal((await one("SELECT COUNT(*) n FROM appearance_versions WHERE status='draft'")).n, 0)
  assert.equal((await one("SELECT visible FROM categories WHERE slug='baby-clothes'")).visible, 0)
  assert.equal((await one("SELECT visible FROM categories WHERE slug='custom'")).visible, 1)
  assert.equal((await one("SELECT COUNT(*) n FROM categories")).n, 8)
  assert.equal((await one("SELECT status FROM products WHERE slug='a'")).status, 'draft')
  assert.equal((await one("SELECT status FROM products WHERE slug='b'")).status, 'published')
  assert.equal((await one("SELECT content FROM pages WHERE slug='about'")).content, 'نص كتبه المالك')
  const store = await getSetting('store')
  assert.equal(store.orderPrefix, 'ZR')
  assert.equal(store.skuPrefix, 'MINE')
  assert.equal((await listBackups()).length, 1)

  // تشغيل ثانٍ لا يفعل شيئاً، حتى لو أعاد المالك اسمه القديم
  await d.prepare("UPDATE appearance_versions SET data=? WHERE status='published'").run(JSON.stringify(old))
  await tx(applyIdentity)
  assert.equal((await listBackups()).length, 1)
  assert.equal((await one("SELECT COUNT(*) n FROM appearance_versions")).n, 3)
})

test('نسخ المظهر المحفوظة قبل ألوان الخلفية الداكنة تبقى مقروءة، والأقسام الملغاة تُستبعد', async () => {
  const { normalizeAppearance, defaultAppearance, contrastRatio, THEME_PRESETS } = await import('../lib/shared/theme')
  const old = JSON.parse(JSON.stringify(defaultAppearance()))
  delete old.theme.colors.onBg
  delete old.theme.colors.onBgMuted
  Object.assign(old.theme.colors, { bg: '#FFF9F4', text: '#3A2E3F', muted: '#6B5E6E' })
  old.home.sections.unshift({ id: 'rail', type: 'rail', enabled: true })
  const a = normalizeAppearance(old)
  assert.equal(a.theme.colors.onBg, '#3A2E3F')
  assert.ok(!a.home.sections.some((s) => (s.type as string) === 'rail'))
  for (const { key, colors: c } of THEME_PRESETS) {
    for (const [f, b] of [[c.onBg, c.bg], [c.onBgMuted, c.bg], [c.text, c.surface], [c.muted, c.surface], [c.muted, c.soft], [c.onPrimary, c.primary], [c.sale, c.surface]]) {
      assert.ok(contrastRatio(f, b) >= 4.5, `${key}: ${f} على ${b}`)
    }
  }
})

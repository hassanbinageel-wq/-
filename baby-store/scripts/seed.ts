// تهيئة المتجر: الصفحات والأسئلة والأقسام، مع بيانات تجريبية واضحة (يمكن حذفها من لوحة التحكم)
// الاستخدام: npm run db:seed            (مع منتجات تجريبية)
//           npm run db:seed -- --no-demo (هيكل المتجر فقط)
import { db } from '../lib/server/db'
import { ensureAppearance, getPublishedAppearance } from '../lib/server/appearance'
import { demoMedia } from './demo-media'
import { saveProduct } from '../lib/server/products'
import { getVariants } from '../lib/server/catalog'
import { demoSvg, type Art } from './demo-art'
import type { ProductOption } from '../lib/shared/types'

const withDemo = !process.argv.includes('--no-demo')
const d = db()
const actor = { id: 0, name: 'التهيئة' }
// الأسعار التجريبية مكتوبة بأرقام كبيرة وتُحفظ بالريال السعودي بعد القسمة على 100 (مثلاً 3500 ← 35 ر.س)
const Y = (n: number) => n // ريال سعودي × 100 = سنت

async function art(a: Art, color: string, accent: string, bg: string, purpose = 'product') {
  return demoMedia(demoSvg(a, color, accent, bg), { name: a, purpose, widths: [400, 800] })
}

async function main() {
  await ensureAppearance()

  // الصفحات والأسئلة الشائعة والأقسام وتصنيفات الرائحة والمناسبة تُنشأ تلقائياً مع قاعدة البيانات الجديدة (lib/server/bootstrap.ts)
  const cats: Record<string, number> = {}
  for (const r of await d.prepare('SELECT id, slug FROM categories').all() as { id: number; slug: string }[]) cats[r.slug] = r.id
  const tags: Record<string, number> = {}
  for (const r of await d.prepare('SELECT id, slug FROM tags').all() as { id: number; slug: string }[]) tags[r.slug] = r.id
  console.log('✓ هيكل المتجر (الصفحات، الأسئلة، الأقسام، التصنيفات)')

  if (!withDemo) return
  if ((await d.prepare('SELECT COUNT(*) n FROM products WHERE is_demo=1').get() as { n: number }).n) {
    console.log('البيانات التجريبية موجودة مسبقاً — لم تتم إضافتها مرة أخرى')
    return
  }

  // دليل اختيار نموذجي
  const guide = Number(
    (await d
      .prepare('INSERT INTO size_guides(name,intro,columns,rows,notes,is_demo) VALUES(?,?,?,?,?,1)')
      .run(
        'دليل تركيزات العطور (نموذج)',
        'التركيز يحدد نسبة الزيت العطري، ويؤثر في الثبات وقوة الانتشار.',
        JSON.stringify(['التركيز', 'نسبة الزيت العطري', 'مناسب لـ']),
        JSON.stringify([
          ['بارفان', '20 - 30%', 'السهرات والأجواء الباردة'],
          ['أو دو بارفان', '15 - 20%', 'الاستخدام اليومي والمناسبات'],
          ['أو دو تواليت', '5 - 15%', 'النهار والأجواء الحارة'],
        ]),
        'نسب عامة للتوضيح. الثبات يختلف من عطر لآخر ومن بشرة لأخرى.',
      )).lastInsertRowid,
  )

  if (!(await d.prepare('SELECT COUNT(*) n FROM gift_wraps').get() as { n: number }).n) {
    const w1 = await art('gift', '#F0DCD0', '#6B1C34', '#F5E6DC', 'wrap')
    const w2 = await art('gift', '#6B1C34', '#EBD2BD', '#F0DCD0', 'wrap')
    await d.prepare('INSERT INTO gift_wraps(name,description,price,image_id,sort,is_demo) VALUES(?,?,?,?,?,1)').run('تغليف ناعم (تجريبي)', 'ورق تغليف بلون الشامبانيا مع شريطة عنابية', Y(1000), w1, 0)
    await d.prepare('INSERT INTO gift_wraps(name,description,price,image_id,sort,is_demo) VALUES(?,?,?,?,?,1)').run('صندوق هدية (تجريبي)', 'صندوق مقوى مع بطاقة إهداء', Y(2500), w2, 1)
  }

  if (!(await d.prepare('SELECT COUNT(*) n FROM shipping_zones').get() as { n: number }).n) {
    const z = d.prepare('INSERT INTO shipping_zones(name,country,cities,fee,eta_text,sort,is_demo) VALUES(?,?,?,?,?,?,1)')
    await z.run('صنعاء (تجريبي)', 'اليمن', JSON.stringify(['صنعاء', 'أمانة العاصمة']), Y(1000), '1 - 2 يوم عمل', 0)
    await z.run('عدن (تجريبي)', 'اليمن', JSON.stringify(['عدن']), Y(2000), '2 - 4 أيام عمل', 1)
    await z.run('تعز (تجريبي)', 'اليمن', JSON.stringify(['تعز']), Y(2000), '2 - 4 أيام عمل', 2)
    await z.run('باقي المحافظات (تجريبي)', 'اليمن', '[]', Y(3000), '3 - 6 أيام عمل', 3)
  }

  await d.prepare(
    "INSERT INTO coupons(code,description,type,value,min_order,max_discount,usage_limit,per_customer_limit,combine_with_sale,is_demo) VALUES('WELCOME10','خصم ترحيبي 10% (كوبون تجريبي)','percent',1000,?,?,100,1,0,1) ON CONFLICT DO NOTHING",
  ).run(Y(10000), Y(5000))

  const G = '#D9AE86'
  const vol = (values: string[]): ProductOption => ({ name: 'الحجم', kind: 'size', values: values.map((value) => ({ value })) })
  const shade = (values: [string, string][]): ProductOption => ({ name: 'الدرجة', kind: 'color', values: values.map(([value, color]) => ({ value, color })) })
  const note = '\n\n> منتج تجريبي لعرض شكل المتجر — استبدله بمنتجاتك.'

  const ids: Record<string, number> = {}
  type Def = Parameters<typeof saveProduct>[0] & { key: string; arts: { a: Art; c: string; acc?: string; bg: string; opt?: string }[] }
  const t = (...slugs: string[]) => slugs.map((x) => tags[x]).filter(Boolean)
  const perfume = (sizes: [string, number, number | null][]) => ({
    type: 'variable' as const,
    sizeGuideId: guide,
    options: [vol(sizes.map((x) => x[0]))],
    variants: sizes.map(([v, stock, price]) => ({ options: [v], stock, price, active: true })),
  })
  const base = { status: 'published' as const, trackStock: true }

  const defs: Def[] = [
    {
      ...base, ...perfume([['50 مل', 8, null], ['100 مل', 5, Y(24500)]]), key: 'ward', name: 'عطر ورد وياسمين', price: Y(16500),
      categoryId: cats['women-perfumes'], tagIds: t('note-floral', 'note-musk', 'occ-daily', 'occ-gift', 'for-women'),
      shortDescription: 'باقة ورد ناعمة بلمسة مسك هادئة، للنهار والمساء.',
      description: 'عطر زهري أنيق يفتتح بنضارة الفواكه، ثم تظهر باقة الورد والياسمين فوق قاعدة من المسك الأبيض.' + note,
      material: 'الافتتاحية: كمثرى وبرغموت — القلب: ورد وياسمين — القاعدة: مسك أبيض وخشب الصندل',
      careInstructions: 'رشّه على نقاط النبض من مسافة 15 سم.\nيُحفظ بعيداً عن الحرارة والضوء المباشر.',
      arts: [{ a: 'round', c: '#D98A96', bg: '#F0DCD0' }, { a: 'tall', c: '#D98A96', bg: '#EBD2BD' }],
    },
    {
      ...base, ...perfume([['50 مل', 6, null], ['100 مل', 0, Y(29000)]]), key: 'oud', name: 'عطر عود وعنبر', price: Y(19500),
      categoryId: cats['men-perfumes'], tagIds: t('note-woody', 'note-amber', 'occ-evening', 'for-men', 'for-all'),
      shortDescription: 'عود دافئ وعنبر عميق لحضور واثق في السهرات.',
      description: 'عطر شرقي خشبي يجمع العود والعنبر مع لمسة زعفران.' + note,
      material: 'الافتتاحية: زعفران وهيل — القلب: عود — القاعدة: عنبر وجلد',
      arts: [{ a: 'cube', c: '#7A4A3A', bg: '#E4D2C2' }],
    },
    {
      ...base, ...perfume([['50 مل', 9, null], ['100 مل', 7, Y(21000)]]), key: 'citrus', name: 'عطر برغموت وأخشاب', price: Y(15000), salePrice: Y(12000),
      categoryId: cats['men-perfumes'], tagIds: t('note-citrus', 'note-woody', 'occ-daily', 'for-men'),
      shortDescription: 'انتعاش حمضي وقاعدة خشبية نظيفة ليومك.', description: 'عطر خفيف للنهار بافتتاحية حمضية واضحة.' + note,
      material: 'الافتتاحية: برغموت وليمون — القلب: لافندر — القاعدة: خشب الأرز',
      arts: [{ a: 'tall', c: '#A9794F', bg: '#EADBCB' }],
    },
    {
      ...base, type: 'simple', stock: 12, key: 'musk', name: 'عطر مسك أبيض 75 مل', price: Y(13500),
      categoryId: cats['women-perfumes'], tagIds: t('note-musk', 'note-floral', 'occ-daily', 'for-all'),
      shortDescription: 'نقاء المسك الأبيض، رائحة هادئة قريبة من البشرة.', description: 'مسك ناعم مع لمسة زهور بيضاء.' + note,
      arts: [{ a: 'arch', c: '#E3C3B4', bg: '#F1E4D8' }],
    },
    {
      ...base, type: 'simple', stock: 7, key: 'fruity', name: 'عطر توت وفانيليا 60 مل', price: Y(14500), salePrice: Y(11900),
      categoryId: cats['women-perfumes'], tagIds: t('note-fruity', 'note-amber', 'occ-evening', 'occ-gift', 'for-women'),
      shortDescription: 'توت حلو على قاعدة فانيليا دافئة.', description: 'عطر فاكهي مرح بثبات دافئ.' + note,
      arts: [{ a: 'cube', c: '#A93A58', bg: '#F3DEDA' }],
    },
    {
      ...base, type: 'simple', stock: 20, key: 'travel', name: 'بخاخ عطر للسفر 10 مل', price: Y(4500),
      categoryId: cats['men-perfumes'], tagIds: t('note-woody', 'occ-daily', 'for-all'),
      shortDescription: 'حجم صغير يناسب الحقيبة.', description: 'عبوة سفر خفيفة.' + note,
      arts: [{ a: 'travel', c: '#541528', bg: '#EBD2BD' }],
    },
    {
      ...base, type: 'variable', key: 'lipstick', name: 'أحمر شفاه مطفي', price: Y(5500), categoryId: cats['makeup'], tagIds: t('occ-daily', 'occ-evening', 'for-women'),
      shortDescription: 'لون كامل من أول تمريرة بملمس خفيف.', description: 'أحمر شفاه بتركيبة مطفية مريحة.' + note,
      options: [shade([['أحمر كلاسيكي', '#A3243F'], ['وردي ترابي', '#B96F72'], ['توتي', '#6E1F3A']])],
      variants: ['أحمر كلاسيكي', 'وردي ترابي', 'توتي'].map((v, i) => ({ options: [v], stock: [10, 6, 2][i], active: true })),
      arts: [
        { a: 'lipstick', c: '#A3243F', bg: '#F3DEDA', opt: 'أحمر كلاسيكي' },
        { a: 'lipstick', c: '#B96F72', bg: '#F1E1DA', opt: 'وردي ترابي' },
        { a: 'lipstick', c: '#6E1F3A', bg: '#EBD5D2', opt: 'توتي' },
      ],
    },
    {
      ...base, type: 'simple', stock: 9, key: 'palette', name: 'لوحة ظلال عيون 6 ألوان', price: Y(9500), categoryId: cats['makeup'], tagIds: t('occ-evening', 'occ-gift', 'for-women'),
      shortDescription: 'ألوان دافئة مطفية ولامعة لإطلالات النهار والمساء.', description: 'ست درجات متناسقة مع مرآة.' + note,
      setContents: ['4 درجات مطفية', 'درجتان لامعتان', 'مرآة مدمجة'], arts: [{ a: 'palette', c: '#B65A68', bg: '#F3DEDA' }],
    },
    {
      ...base, type: 'simple', stock: 14, key: 'mascara', name: 'ماسكارا تكثيف الرموش', price: Y(4800), categoryId: cats['makeup'], tagIds: t('occ-daily', 'for-women'),
      shortDescription: 'فرشاة تفصل الرموش وتكثفها.', description: 'ماسكارا سوداء للاستخدام اليومي.' + note, arts: [{ a: 'mascara', c: '#6B1C34', bg: '#F0DCD0' }],
    },
    {
      ...base, type: 'simple', stock: 3, key: 'compact', name: 'بودرة مضغوطة', price: Y(6200), categoryId: cats['makeup'], tagIds: t('occ-daily', 'for-women'),
      shortDescription: 'لمسة ناعمة وثبات للمكياج.', description: 'بودرة مضغوطة مع مرآة.' + note, arts: [{ a: 'compact', c: '#E2B596', bg: '#F1E4D8' }],
    },
    {
      ...base, type: 'simple', stock: 11, key: 'serum', name: 'سيروم نضارة للوجه 30 مل', price: Y(8900), categoryId: cats['skincare'], tagIds: t('occ-daily', 'for-all'),
      shortDescription: 'قوام خفيف سريع الامتصاص.', description: 'سيروم يومي قبل المرطب.' + note,
      careInstructions: 'ضع قطرات على بشرة نظيفة صباحاً ومساءً، ثم المرطب.', arts: [{ a: 'serum', c: '#C98B5E', bg: '#F1E4D8' }],
    },
    {
      ...base, type: 'simple', stock: 10, key: 'cream', name: 'كريم مرطب للوجه 50 مل', price: Y(7500), categoryId: cats['skincare'], tagIds: t('occ-daily', 'for-all'),
      shortDescription: 'ترطيب مريح طوال اليوم.', description: 'كريم بملمس غير دهني.' + note, arts: [{ a: 'jar', c: '#DDB0A6', bg: '#F0DCD0' }],
    },
    {
      ...base, type: 'simple', stock: 15, key: 'cleanser', name: 'غسول لطيف للبشرة 150 مل', price: Y(5200), salePrice: Y(4400), categoryId: cats['skincare'], tagIds: t('occ-daily', 'for-all'),
      shortDescription: 'ينظف دون أن يجفف.', description: 'غسول يومي برغوة خفيفة.' + note, arts: [{ a: 'tube', c: '#EED9CC', bg: '#EADBCB' }],
    },
    {
      ...base, type: 'simple', stock: 8, key: 'lotion', name: 'لوشن جسم بالورد 300 مل', price: Y(5900), categoryId: cats['body-hair'], tagIds: t('note-floral', 'occ-daily', 'for-all'),
      shortDescription: 'ترطيب ورائحة ورد خفيفة.', description: 'لوشن يومي للجسم.' + note, arts: [{ a: 'lotion', c: '#F4E3D7', bg: '#EAD3C6' }],
    },
    {
      ...base, type: 'simple', stock: 13, key: 'mist', name: 'معطر جسم وشعر 200 مل', price: Y(4900), categoryId: cats['body-hair'], tagIds: t('note-fruity', 'note-musk', 'occ-daily', 'for-women'),
      shortDescription: 'رذاذ خفيف لانتعاش متجدد.', description: 'معطر للجسم والشعر.' + note, arts: [{ a: 'mist', c: '#D08C99', bg: '#F3DEDA' }],
    },
    {
      ...base, trackStock: false, type: 'bundle', manualAvailability: 'in_stock', key: 'gift-perfume', name: 'طقم هدية: عطر ولوشن', price: Y(18900), categoryId: cats['gift-sets'], tagIds: t('occ-gift', 'occ-eid', 'note-floral', 'for-women'),
      shortDescription: 'عطر مسك أبيض مع لوشن الورد في علبة هدية.', description: 'طقم جاهز للإهداء بسعر أوفر من شراء القطع منفردة.' + note, arts: [{ a: 'gift', c: '#6B1C34', acc: '#EBD2BD', bg: '#F0DED0' }],
    },
    {
      ...base, trackStock: false, type: 'bundle', manualAvailability: 'in_stock', key: 'gift-care', name: 'طقم العناية بالبشرة', price: Y(18500), categoryId: cats['gift-sets'], tagIds: t('occ-gift', 'for-all'),
      shortDescription: 'غسول وسيروم ومرطب: روتين كامل.', description: 'ثلاث خطوات للعناية اليومية.' + note, arts: [{ a: 'gift', c: '#C99A8C', acc: '#541528', bg: '#F1E4D8' }],
    },
  ]
  const contents: Record<string, string[]> = { 'gift-perfume': ['musk', 'lotion'], 'gift-care': ['cleanser', 'serum', 'cream'] }
  for (const { key, arts, ...input } of defs) {
    const images: { mediaId: number; alt: string; optionValue: string | null }[] = []
    for (const a of arts) images.push({ mediaId: await art(a.a, a.c, a.acc || G, a.bg), alt: input.name, optionValue: a.opt || null })
    const bundleItems = contents[key]?.map((k) => ({ productId: ids[k], variantId: null, qty: 1 }))
    ids[key] = await saveProduct({ ...input, images, bundleItems, isDemo: true }, actor)
  }

  // منتجات مكملة ومرتبطة
  const rel = d.prepare('INSERT INTO product_relations(product_id,related_id,kind,sort) VALUES(?,?,?,?) ON CONFLICT DO NOTHING')
  await rel.run(ids.ward, ids.lotion, 'complementary', 0)
  await rel.run(ids.ward, ids.lipstick, 'complementary', 1)
  await rel.run(ids.ward, ids.musk, 'related', 0)
  await rel.run(ids.ward, ids.fruity, 'related', 1)
  await rel.run(ids.oud, ids.travel, 'complementary', 0)
  await rel.run(ids.serum, ids.cream, 'complementary', 0)

  // منتجات مميزة في المظهر المنشور
  const a = await getPublishedAppearance()
  const featured = a.home.sections.find((s) => s.type === 'featured')
  if (featured) featured.productIds = [ids.ward, ids.oud, ids.lipstick, ids.serum, ids.palette]
  await d.prepare("UPDATE appearance_versions SET data=? WHERE status='published'").run(JSON.stringify(a))

  console.log(`✓ منتجات تجريبية: ${Object.keys(ids).length} (يمكن حذفها من لوحة التحكم ← الإعدادات ← البيانات التجريبية)`)
}

main().then(
  () => {
    console.log('تمت التهيئة بنجاح')
    process.exit(0)
  },
  (e) => {
    console.error(e)
    process.exit(1)
  },
)

import { HOME_SECTION_TYPES } from './constants'
import type { Appearance, HomeSection, ThemeColors } from './types'

/**
 * توزيع ألوان الهوية: نحو 60% عنابي (خلفية الصفحة والرأس والتذييل)، 30% أبيض (البطاقات والنماذج)،
 * و10% شامبانيا فاتح (الأزرار على العنابي والتفاصيل). العنابي هادئ وغير مشبع ليكون مريحاً للعين.
 */
export const THEME_PRESETS: { key: string; name: string; colors: ThemeColors }[] = [
  {
    key: 'burgundy',
    name: 'عنابي زهر',
    colors: {
      bg: '#541528', onBg: '#FFF8F3', onBgMuted: '#E2C6C3', surface: '#FFFFFF', soft: '#FAF3EE', text: '#35121C', muted: '#75565D',
      primary: '#541528', onPrimary: '#FFFFFF', accent: '#EBD2BD',
      pink: '#F6E3E1', blue: '#EFE9E6', green: '#E4EFE3', yellow: '#F8ECD8', border: '#EADCD5', sale: '#A3243F',
    },
  },
  {
    key: 'burgundy-light',
    name: 'أبيض بلمسة عنابية',
    colors: {
      bg: '#FFFBF8', onBg: '#35121C', onBgMuted: '#75565D', surface: '#FFFFFF', soft: '#F8EFEA', text: '#35121C', muted: '#75565D',
      primary: '#541528', onPrimary: '#FFFFFF', accent: '#C99A7C',
      pink: '#F6E3E1', blue: '#EFE9E6', green: '#E4EFE3', yellow: '#F8ECD8', border: '#EADCD5', sale: '#A3243F',
    },
  },
  {
    key: 'rosewood',
    name: 'خشب الورد',
    colors: {
      bg: '#6A3340', onBg: '#FFF8F5', onBgMuted: '#ECD3D2', surface: '#FFFFFF', soft: '#FBF2F0', text: '#3A1C24', muted: '#76585F',
      primary: '#6A3340', onPrimary: '#FFFFFF', accent: '#F1D8CD',
      pink: '#F8E4E3', blue: '#EFEAEA', green: '#E4EFE3', yellow: '#F8ECD8', border: '#ECDDDA', sale: '#A3243F',
    },
  },
  {
    key: 'plum',
    name: 'خوخي ليلي',
    colors: {
      bg: '#3B1B37', onBg: '#FCF7FB', onBgMuted: '#D9C2D5', surface: '#FFFFFF', soft: '#F8F2F7', text: '#2E162B', muted: '#6C566A',
      primary: '#5A2A54', onPrimary: '#FFFFFF', accent: '#E8D0DD',
      pink: '#F5E3EC', blue: '#EAE8F2', green: '#E4EFE3', yellow: '#F8EFDC', border: '#E8DCE6', sale: '#A3243F',
    },
  },
]

export const COLOR_LABELS: Record<keyof ThemeColors, string> = {
  bg: 'خلفية الصفحة (اللون الأساسي)',
  onBg: 'النص على الخلفية',
  onBgMuted: 'النص الثانوي على الخلفية',
  surface: 'خلفية البطاقات',
  soft: 'خلفية ناعمة داخل البطاقات',
  text: 'النص داخل البطاقات',
  muted: 'النص الثانوي داخل البطاقات',
  primary: 'الأزرار داخل البطاقات',
  onPrimary: 'نص الأزرار',
  accent: 'اللون الفاتح (الأزرار على الخلفية والتفاصيل)',
  pink: 'وردي فاتح',
  blue: 'محايد فاتح',
  green: 'أخضر فاتح',
  yellow: 'أصفر فاتح',
  border: 'الحدود',
  sale: 'سعر التخفيض',
}

export const FONTS: { key: string; label: string; family: string }[] = [
  { key: 'custom', label: 'الخط المرفوع (مثل DIN Next LT Arabic)', family: 'StoreCustomFont' },
  { key: 'tajawal', label: 'تجوال Tajawal', family: 'Tajawal' },
  { key: 'almarai', label: 'المراعي Almarai', family: 'Almarai' },
  { key: 'ibm-plex', label: 'IBM Plex Sans Arabic', family: 'IBM Plex Sans Arabic' },
  { key: 'cairo', label: 'القاهرة Cairo', family: 'Cairo' },
  { key: 'system', label: 'خط النظام', family: 'system-ui' },
]

export const DEFAULT_LABELS: Record<string, string> = {
  homeIntroTitle: '',
  homeIntroText: '',
  addToCart: 'أضف إلى السلة',
  buyNow: 'اشترِ الآن',
  outOfStock: 'غير متوفر حالياً',
  selectOptions: 'اختر الخيارات أولاً',
  checkout: 'إتمام الطلب',
  continueShopping: 'متابعة التسوق',
  viewAll: 'عرض الكل',
  askWhatsapp: 'اسأل عن المنتج عبر واتساب',
  emptyCart: 'سلتك فارغة… ابدأ بعطر تحبه',
  emptyFavorites: 'لم تضف أي منتج إلى المفضلة بعد',
  searchPlaceholder: 'ابحث باسم المنتج أو رقمه…',
  sendWhatsappOrder: 'إرسال الطلب والسند عبر واتساب',
  placeOrder: 'تأكيد الطلب',
  newBadge: 'جديد',
  saleBadge: 'عرض',
  bundleBadge: 'مجموعة',
  quickView: 'نظرة سريعة',
}

export const LABEL_NAMES: Record<string, string> = {
  homeIntroTitle: 'عنوان إضافي أعلى الرئيسية (اختياري)',
  homeIntroText: 'السطر تحت عنوان الصفحة الرئيسية',
  addToCart: 'زر الإضافة للسلة',
  buyNow: 'زر الشراء المباشر',
  outOfStock: 'نص عدم التوفر',
  selectOptions: 'تنبيه اختيار الخيارات',
  checkout: 'زر إتمام الطلب',
  continueShopping: 'زر متابعة التسوق',
  viewAll: 'زر عرض الكل',
  askWhatsapp: 'زر السؤال عبر واتساب',
  emptyCart: 'رسالة السلة الفارغة',
  emptyFavorites: 'رسالة المفضلة الفارغة',
  searchPlaceholder: 'نص مربع البحث',
  sendWhatsappOrder: 'زر إرسال الطلب عبر واتساب',
  placeOrder: 'زر تأكيد الطلب',
  newBadge: 'شارة المنتج الجديد',
  saleBadge: 'شارة العرض',
  bundleBadge: 'شارة المجموعة',
  quickView: 'زر النظرة السريعة',
}

export function newSection(type: HomeSection['type'], partial: Partial<HomeSection> = {}): HomeSection {
  return {
    id: Math.random().toString(36).slice(2, 10),
    type,
    enabled: true,
    title: '',
    subtitle: '',
    limit: 8,
    layout: 'carousel',
    buttonText: '',
    buttonLink: '',
    productIds: [],
    banners: [],
    body: '',
    items: [],
    startsAt: null,
    endsAt: null,
    ...partial,
  }
}

/** نسخة أقسام الرئيسية: تُحفظ مع المظهر حتى لا يعود قسم حذفه المالك */
const HOME_VERSION = 2
const builderSection = () => newSection('set_builder', { id: 'set-builder', title: 'نسّق مجموعتك', subtitle: 'اختر العطر والمكياج والعناية وشاهد المجموع أولاً بأول', buttonText: 'ابدأ الآن' })

function homeOf(home: Appearance['home'] | undefined, d: Appearance['home']): Appearance['home'] {
  const sections = (home?.sections || d.sections).filter((s) => s.type in HOME_SECTION_TYPES).map((s) => ({ ...newSection(s.type), ...s }))
  // مظهر محفوظ قبل إضافة «نسّق مجموعتك»: يُضاف القسم مرة واحدة بعد المجموعات أو الأقسام
  if ((home?.v ?? 1) < HOME_VERSION && sections.length < 30 && !sections.some((s) => s.type === 'set_builder')) {
    const after = ['bundles', 'categories', 'hero'].map((t) => sections.findIndex((s) => s.type === t)).find((i) => i >= 0) ?? -1
    sections.splice(after + 1, 0, builderSection())
  }
  return { sections, v: HOME_VERSION }
}

export function defaultAppearance(): Appearance {
  return {
    brand: { name: 'زهر', tagline: 'عطور ومستحضرات تجميل مختارة بعناية', logoId: null, faviconId: null },
    theme: {
      mode: 'auto',
      preset: THEME_PRESETS[1].key,
      colors: { ...THEME_PRESETS[1].colors },
      dark: { preset: THEME_PRESETS[0].key, colors: { ...THEME_PRESETS[0].colors } },
      radius: 14,
      fontBody: 'ibm-plex',
      fontHeading: 'ibm-plex',
      customFontId: null,
      customFontName: '',
      baseSize: 16,
      decorations: true,
    },
    announcement: {
      enabled: true,
      items: [
        { label: 'الدفع بالتحويل وإرسال السند عبر واتساب بخطوات بسيطة', href: '/pages/how-to-order' },
        { label: 'مجموعات جاهزة للإهداء', href: '/products?type=bundle' },
      ],
      bg: '#EBD2BD',
      fg: '#541528',
      startsAt: null,
      endsAt: null,
    },
    header: {
      menu: [
        { label: 'الرئيسية', href: '/' },
        { label: 'جميع المنتجات', href: '/products' },
        { label: 'العطور النسائية', href: '/category/women-perfumes' },
        { label: 'العطور الرجالية', href: '/category/men-perfumes' },
        { label: 'المكياج', href: '/category/makeup' },
        { label: 'العناية', href: '/category/skincare' },
        { label: 'المجموعات', href: '/products?type=bundle' },
        { label: 'العروض', href: '/products?sale=1' },
        { label: 'تتبع طلبك', href: '/track' },
      ],
    },
    home: {
      sections: [
        newSection('hero', {
          id: 'hero',
          banners: [
            {
              id: 'b1', enabled: true, title: 'عطرٌ يشبهك', text: 'عطور ومستحضرات تجميل مختارة بعناية، تصلك أينما كنت',
              buttonText: 'تسوق الآن', link: '/products', imageDesktopId: null, imageMobileId: null, align: 'start', tone: 'dark',
              startsAt: null, endsAt: null,
            },
            {
              id: 'b2', enabled: true, title: 'هدية لا تُنسى', text: 'مجموعات جاهزة مع رسالة إهداء بكلماتك',
              buttonText: 'شاهد المجموعات', link: '/products?type=bundle', imageDesktopId: null, imageMobileId: null, align: 'start', tone: 'dark',
              startsAt: null, endsAt: null,
            },
          ],
        }),
        newSection('categories', { id: 'cats', title: 'تسوّق حسب القسم', subtitle: 'عطور ومكياج وعناية في مكان واحد', layout: 'grid' }),
        newSection('new', { id: 'new', title: 'وصل حديثاً', subtitle: 'أحدث ما أضفناه للمتجر', buttonText: 'عرض الكل', buttonLink: '/products?sort=newest' }),
        newSection('bundles', { id: 'bundles', title: 'مجموعات مختارة', subtitle: 'عطور وعناية معاً بسعر أوفر', buttonText: 'كل المجموعات', buttonLink: '/products?type=bundle' }),
        builderSection(),
        newSection('offers', { id: 'offers', title: 'العروض', buttonText: 'كل العروض', buttonLink: '/products?sale=1' }),
        newSection('featured', { id: 'featured', title: 'اخترنا لك', subtitle: 'منتجات نحبها ونرشحها' }),
        newSection('recently_viewed', { id: 'recent', title: 'شاهدت مؤخراً' }),
      ],
      v: HOME_VERSION,
    },
    productCard: { aspect: '4/5', fit: 'cover', hoverSecondImage: true, quickView: true, columnsMobile: 2, columnsDesktop: 4 },
    labels: { ...DEFAULT_LABELS },
    footer: {
      about: 'زهر متجر للعطور ومستحضرات التجميل، نختار كل منتج بعناية ونوصله إليك.',
      columns: [
        {
          title: 'تسوق',
          links: [
            { label: 'جميع المنتجات', href: '/products' },
            { label: 'المجموعات', href: '/products?type=bundle' },
            { label: 'العروض', href: '/products?sale=1' },
            { label: 'المفضلة', href: '/favorites' },
          ],
        },
        {
          title: 'المساعدة',
          links: [
            { label: 'تتبع طلبك', href: '/track' },
            { label: 'طريقة الطلب والدفع', href: '/pages/how-to-order' },
            { label: 'الأسئلة الشائعة', href: '/faq' },
            { label: 'سياسة الشحن', href: '/pages/shipping' },
            { label: 'الاستبدال والاسترجاع', href: '/pages/returns' },
            { label: 'سياسة الخصوصية', href: '/pages/privacy' },
          ],
        },
        {
          title: 'عن المتجر',
          links: [
            { label: 'من نحن', href: '/pages/about' },
            { label: 'تواصل معنا', href: '/contact' },
          ],
        },
      ],
      social: { instagram: 'https://www.instagram.com/zohr_had', tiktok: '', snapchat: '', facebook: '', x: '' },
      copyright: 'جميع الحقوق محفوظة',
    },
  }
}

/** دمج بيانات مظهر محفوظة مع القيم الافتراضية (يحمي من الحقول الناقصة بعد التحديثات) */
/** نسخ محفوظة قبل المودين كان لها مظهر واحد: يبقى كما هو للزوار، ويوضع في خانة اللايت أو الدارك حسب خلفيته */
function themeOf(saved: Partial<Appearance['theme']> | undefined, d: Appearance['theme']): Appearance['theme'] {
  if (!saved) return d
  if (saved.dark) return { ...d, ...saved, colors: { ...d.colors, ...saved.colors }, dark: { ...d.dark, ...saved.dark, colors: { ...d.dark.colors, ...saved.dark.colors } } }
  const one = saved.colors as Partial<ThemeColors> | undefined
  // وقبل ألوان النص على الخلفية: كانت الخلفية تستخدم لون النص العادي
  const legacy = one?.text && !one.onBg ? { onBg: one.text, onBgMuted: one.muted || one.text } : {}
  if (one?.bg && !isDark(one.bg)) return { ...d, ...saved, mode: 'light', colors: { ...d.colors, ...legacy, ...one }, dark: d.dark }
  return { ...d, ...saved, mode: 'dark', preset: d.preset, colors: d.colors, dark: { preset: saved.preset || d.dark.preset, colors: { ...d.dark.colors, ...legacy, ...one } } }
}

/** ألوان المود المطلوب */
export const paletteOf = (theme: Appearance['theme'], side: 'light' | 'dark'): ThemeColors => (side === 'dark' ? theme.dark.colors : theme.colors)

export function normalizeAppearance(input: unknown): Appearance {
  const d = defaultAppearance()
  const a = (input && typeof input === 'object' ? input : {}) as Partial<Appearance>
  return {
    brand: { ...d.brand, ...(a.brand || {}) },
    theme: themeOf(a.theme, d.theme),
    announcement: { ...d.announcement, ...(a.announcement || {}) },
    header: { ...d.header, ...(a.header || {}) },
    home: homeOf(a.home, d.home),
    productCard: { ...d.productCard, ...(a.productCard || {}) },
    labels: { ...d.labels, ...(a.labels || {}) },
    footer: {
      ...d.footer,
      ...(a.footer || {}),
      social: { ...d.footer.social, ...(a.footer?.social || {}) },
    },
  }
}

function luminance(hex: string): number {
  const m = hex.replace('#', '')
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m
  const n = parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(n)) return 0
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

/** نسبة التباين بين لونين حسب WCAG */
export function contrastRatio(a: string, b: string): number {
  const l1 = luminance(a)
  const l2 = luminance(b)
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100
}

/** هل الخلفية داكنة؟ (تحدد لون الشعار والأزرار فوقها) */
export const isDark = (hex: string) => luminance(hex) < 0.25

export function isScheduledActive(startsAt: string | null | undefined, endsAt: string | null | undefined, now = new Date()): boolean {
  if (startsAt && new Date(startsAt) > now) return false
  if (endsAt && new Date(endsAt) < now) return false
  return true
}

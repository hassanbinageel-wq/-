import Link from 'next/link'
import { getMediaMap, mediaUrl } from '@/lib/server/media'
import { listProducts } from '@/lib/server/catalog'
import { deliveryPromise } from '@/lib/server/shipping-text'
import { getStoreContext, visibleCategories, categoryArt, linkFilter, announcementFor, logoUrls, sweep } from '@/lib/server/storefront'
import { getSetting, storeWhatsapp } from '@/lib/server/settings'
import { themeCss, fontPreloads } from '@/lib/server/theme-css'
import { StoreProvider } from '@/components/store/StoreProvider'
import { CouponLink } from '@/components/store/CouponLink'
import { GiftPop } from '@/components/store/GiftPop'
import { WelcomePop } from '@/components/store/WelcomePop'
import { RestoreCart } from '@/components/store/RestoreCart'
import { Header } from '@/components/store/Header'
import { MobileNav } from '@/components/store/MobileNav'
import { FloatingCurrency } from '@/components/store/CurrencySwitch'
import { VisitBeacon } from '@/components/store/VisitBeacon'
import { Footer, SlimFooter } from '@/components/store/Footer'
import { FooterSlot } from '@/components/store/FooterSlot'
import { Offline } from '@/components/store/Offline'
import { CartDrawer } from '@/components/store/CartDrawer'
import { QuickView } from '@/components/store/ProductMain'
import { BloomDecor, WhatsAppIcon, LogoMark } from '@/components/store/Deco'
import { waLink } from '@/lib/shared/phone'

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  await sweep()
  const ctx = await getStoreContext()
  const { a } = ctx
  const maintenance = await getSetting('maintenance')
  const css = await themeCss(a)
  const fonts = fontPreloads(a).map((href) => <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />)
  const wa = await storeWhatsapp()

  if (maintenance.enabled && !ctx.isAdmin) {
    return (
      <>
        {fonts}
      <style dangerouslySetInnerHTML={{ __html: css }} />
        <main className="maintenance">
          <BloomDecor enabled />
          <div className="card stack">
            <div style={{ display: 'grid', placeItems: 'center' }}>
              <LogoMark size={64} />
            </div>
            <h1 style={{ fontSize: '1.6rem' }}>{maintenance.title}</h1>
            <p className="muted">{maintenance.message}</p>
            <a className="btn btn--wa" href={waLink(wa)} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> تواصل معنا عبر واتساب
            </a>
          </div>
        </main>
      </>
    )
  }

  const logos = await logoUrls(a)
  const visible = await visibleCategories()
  const media = await getMediaMap(visible.map((c) => c.image_id))
  const cats = visible.map((c) => ({ name: c.name, slug: c.slug, image: mediaUrl(media.get(c.image_id!) || null, 320) || categoryArt(c.slug)?.url.replace('-640.', '-320.') || null }))
  const saleCount = (await listProducts({ sale: true, perPage: 1 })).total
  const linkOn = await linkFilter()
  const footer = { ...a.footer, columns: a.footer.columns.map((c) => ({ ...c, links: c.links.filter((l) => linkOn(l.href)) })).filter((c) => c.links.length) }
  return (
    <>
      {fonts}
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <StoreProvider config={ctx.config}>
        <a href="#main" className="sr-only">
          تخطي إلى المحتوى
        </a>
        <Header
          name={a.brand.name}
          logos={logos}
          modeSwitch={a.theme.mode === 'auto'}
          menu={a.header.menu.filter((m) => linkOn(m.href))}
          categories={cats}
          saleCount={saleCount}
          announcement={announcementFor(a)}
          whatsappUrl={waLink(wa, `مرحباً ${a.brand.name}،`)}
        />
        <Offline cache={!ctx.isAdmin && !ctx.preview} />
        <main id="main">{children}</main>
        <FooterSlot full={<Footer a={{ ...a, footer }} store={await getSetting('store')} whatsapp={wa} logos={logos} />} slim={<SlimFooter name={a.brand.name} whatsapp={wa} delivery={await deliveryPromise()} links={[{ label: 'الاستبدال والاسترجاع', href: '/pages/returns' }, { label: 'الخصوصية', href: '/pages/privacy' }].filter((l) => linkOn(l.href))} />} />
        <MobileNav />
        <FloatingCurrency />
        <CartDrawer />
        <QuickView />
        <CouponLink />
        <RestoreCart />
        <GiftPop />
        <WelcomePop />
        {!ctx.isAdmin && !ctx.preview && <VisitBeacon />}
        {ctx.preview && (
          <div className="preview-bar no-print">
            <span>معاينة المسودة — لم تُنشر بعد</span>
            <Link className="btn btn--white btn--sm" href="/api/admin/preview?exit=1" prefetch={false}>
              إنهاء المعاينة
            </Link>
          </div>
        )}
        {!ctx.preview && maintenance.enabled && ctx.isAdmin && (
          <div className="preview-bar no-print">
            <span>وضع الصيانة مفعل: الزوار يرون رسالة الصيانة</span>
            <Link className="btn btn--white btn--sm" href="/admin/settings?tab=maintenance">
              الإعدادات
            </Link>
          </div>
        )}
      </StoreProvider>
    </>
  )
}

import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import './globals.css'
import { getPublishedAppearance } from '@/lib/server/appearance'
import { getMedia } from '@/lib/server/media'
import { siteUrl } from '@/lib/server/settings'
import { paletteOf } from '@/lib/shared/theme'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const a = await getPublishedAppearance()
  const fav = await getMedia(a.brand.faviconId)
  const base = siteUrl()
  return {
    metadataBase: new URL(base),
    title: { default: `${a.brand.name} — ${a.brand.tagline}`, template: `%s | ${a.brand.name}` },
    description: a.brand.tagline,
    applicationName: a.brand.name,
    icons: fav
      ? {
          icon: [{ url: `/media/${fav.path}-32.png`, sizes: '32x32', type: 'image/png' }, { url: `/media/${fav.path}-512.png`, sizes: '512x512', type: 'image/png' }],
          apple: `/media/${fav.path}-180.png`,
        }
      : {
          icon: [
            { url: '/brand/favicon.svg', type: 'image/svg+xml' },
            { url: '/brand/icon-32.png', sizes: '32x32', type: 'image/png' },
            { url: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
          ],
          apple: '/brand/apple-touch-icon.png',
        },
    openGraph: { siteName: a.brand.name, locale: 'ar_YE', type: 'website' },
    formatDetection: { telephone: false },
  }
}

/** المود الذي اختاره الزائر بنفسه، إن وجد */
async function chosenMode() {
  const v = (await cookies()).get('zh_mode')?.value
  return v === 'light' || v === 'dark' ? v : undefined
}

export async function generateViewport(): Promise<Viewport> {
  const a = await getPublishedAppearance()
  const bg = (side: 'light' | 'dark') => {
    const v = paletteOf(a.theme, side).bg
    return /^#[0-9a-f]{3,8}$/i.test(v) ? v : '#ffffff'
  }
  const one = a.theme.mode === 'auto' ? await chosenMode() : a.theme.mode
  return {
    width: 'device-width',
    initialScale: 1,
    themeColor: one
      ? bg(one)
      : [
          { media: '(prefers-color-scheme: light)', color: bg('light') },
          { media: '(prefers-color-scheme: dark)', color: bg('dark') },
        ],
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-mode={await chosenMode()}>
      <body>{children}</body>
    </html>
  )
}

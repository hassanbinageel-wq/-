import type { Metadata } from 'next'
import { CheckoutForm } from '@/components/store/CheckoutForm'
import { SectionTitle } from '@/components/store/Sections'
import { shippingOptions } from '@/lib/server/pricing'
import { getSetting } from '@/lib/server/settings'
import { activeWraps } from '@/lib/server/gift-wraps'
import { currentAccount } from '@/lib/server/customer-auth'

export const metadata: Metadata = { title: 'إتمام الطلب', robots: { index: false } }

export default async function CheckoutPage() {
  const checkout = await getSetting('checkout')
  const gifts = await getSetting('gifts')
  const store = await getSetting('store')
  const acct = await currentAccount()
  const wraps = await activeWraps()
  return (
    <div className="container" style={{ paddingTop: '1.4rem', paddingBottom: '3rem' }}>
      <SectionTitle title="إتمام الطلب" subtitle={acct ? 'بياناتك المحفوظة جاهزة' : 'اطلب كزائر أو سجّل الدخول لحفظ بياناتك'} as="h1" />
      <CheckoutForm
        shipping={await shippingOptions()}
        deliveryEnabled={checkout.deliveryEnabled}
        pickupEnabled={checkout.pickupEnabled}
        pickupAddress={checkout.pickupAddress}
        pickupNotes={checkout.pickupNotes}
        notesMax={checkout.notesMax}
        reservationMinutes={checkout.reservationMinutes}
        gifts={gifts}
        wraps={wraps}
        defaultCountry={store.defaultCountry}
        defaultPhoneCode={store.defaultPhoneCode}
        remind={(await getSetting('followup')).cartsEnabled}
        account={
          acct
            ? { name: acct.name, phone: acct.phone, country: acct.country, city: acct.city, area: acct.area, address: acct.address, landmark: acct.landmark, mapUrl: acct.map_url }
            : null
        }
      />
    </div>
  )
}

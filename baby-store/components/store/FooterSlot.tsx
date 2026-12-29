'use client'

import { usePathname } from 'next/navigation'

/** في إتمام الطلب تذييل مختصر حتى لا تشتت الروابط العميل */
export const FooterSlot = ({ full, slim }: { full: React.ReactNode; slim: React.ReactNode }) => (usePathname() === '/checkout' ? slim : full)

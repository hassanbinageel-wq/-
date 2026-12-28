'use client'

import { useState } from 'react'
import { FileDown } from 'lucide-react'
import { api, useAdmin } from './ui'
import type { PdfTable } from '@/lib/shared/types'

/** ينزّل ما هو معروض (بنفس البحث والفلتر) ملف PDF */
export function PdfButton({ kind }: { kind: 'orders' | 'customers' | 'products' | 'inventory' }) {
  const { toast } = useAdmin()
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      const { table } = (await api('GET', `pdf/${kind}${window.location.search}`)) as { table: PdfTable }
      const { buildPdf } = await import('@/lib/client/pdf')
      const url = URL.createObjectURL(await buildPdf(table))
      const a = document.createElement('a')
      a.href = url
      a.download = `zuhr-${kind}-${new Date().toLocaleDateString('en-CA')}.pdf`
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" className="a-btn a-btn--ghost" disabled={busy} onClick={go}>
      <FileDown size={16} /> {busy ? 'يجهّز الملف…' : 'تصدير PDF'}
    </button>
  )
}

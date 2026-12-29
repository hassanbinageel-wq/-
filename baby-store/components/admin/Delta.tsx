import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

/** التغير عن الفترة السابقة. neutral: لا يعني جيداً ولا سيئاً (مثل التكلفة) */
export function Delta({ now, was, text, neutral }: { now: number; was: number | null | undefined; text: string; neutral?: boolean }) {
  if (!was) return null
  const pct = Math.round(((now - was) / Math.abs(was)) * 100)
  const Icon = pct < 0 ? ArrowDownRight : ArrowUpRight
  return (
    <span className="a-delta num" data-dir={neutral || !pct ? undefined : pct > 0 ? 'up' : 'down'}>
      <b>
        {pct !== 0 && <Icon size={16} aria-hidden="true" />}
        {pct === 0 ? 'بدون تغيير' : <><span className="sr-only">{pct > 0 ? 'زاد' : 'نقص'} </span>{Math.abs(pct)}%</>}
      </b>{' '}
      كان {text}
    </span>
  )
}

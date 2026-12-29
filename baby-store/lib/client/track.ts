import type { VisitStep } from '@/lib/server/visits'

export type TrackEvent = { step?: VisitStep; q?: string }
export const TRACK = 'zuhr:track'

/** يبلّغ عدّاد الزيارات بخطوة داخل الصفحة. العدّاد غائب أثناء تصفح المالك فلا تُحسب خطواته */
export const track = (detail: TrackEvent) => window.dispatchEvent(new CustomEvent<TrackEvent>(TRACK, { detail }))

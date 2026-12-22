export type NoteTier = 'top' | 'heart' | 'base'
export type ScentNotes = { tiers: { tier: NoteTier; text: string }[]; rest: string }

const NAMES: [NoteTier, string[]][] = [
  ['top', ['الافتتاحية', 'الإفتتاحية', 'الافتتاح', 'المقدمة', 'القمة', 'العليا', 'top']],
  ['heart', ['القلب', 'الوسطى', 'الوسط', 'heart', 'middle']],
  ['base', ['القاعدة', 'القاعده', 'الأساس', 'base']],
]
const TIER = new Map(NAMES.flatMap(([t, names]) => names.map((n) => [n, t] as const)))
const LABEL = new RegExp(`(?:(?:ال)?نوتات\\s+)?(?<![\\p{L}])(${[...TIER.keys()].join('|')})(?:\\s+notes?)?\\s*[:：]`, 'giu')
const trim = (s: string) => s.replace(/^[\s\-–—|/؛;،,.]+|[\s\-–—|/؛;،,.]+$/g, '')

/**
 * يقرأ نص النوتات مثل «الافتتاحية: … — القلب: … — القاعدة: …» ويقسمه لطبقات.
 * يعيد null إذا لم يُكتب بهذه الطريقة (مستحضر عناية مثلاً) فيُعرض النص كما هو.
 */
export function parseNotes(text: string | null | undefined): ScentNotes | null {
  if (!text) return null
  const found = [...text.matchAll(LABEL)]
  const got = new Map<NoteTier, string>()
  found.forEach((m, i) => {
    const tier = TIER.get(m[1].toLowerCase())!
    const value = trim(text.slice(m.index + m[0].length, found[i + 1]?.index ?? text.length))
    if (value && !got.has(tier)) got.set(tier, value)
  })
  if (got.size < 2) return null
  return { tiers: NAMES.filter(([t]) => got.has(t)).map(([tier]) => ({ tier, text: got.get(tier)! })), rest: trim(text.slice(0, found[0].index)) }
}

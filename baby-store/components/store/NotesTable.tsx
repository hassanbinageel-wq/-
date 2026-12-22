import { Flower2, Sparkles, TreePine } from 'lucide-react'
import type { NoteTier, ScentNotes } from '@/lib/shared/notes'

const TIERS: Record<NoteTier, { name: string; when: string; icon: typeof Sparkles }> = {
  top: { name: 'الافتتاحية', when: 'أول ما تشمّه', icon: Sparkles },
  heart: { name: 'القلب', when: 'بعد دقائق', icon: Flower2 },
  base: { name: 'القاعدة', when: 'ما يبقى على البشرة', icon: TreePine },
}

/** جدول نوتات العطر في صفحة المنتج */
export function NotesTable({ notes }: { notes: ScentNotes }) {
  return (
    <section className="notes" aria-labelledby="notes-title">
      <h2 id="notes-title">نوتات العطر</h2>
      <dl>
        {notes.tiers.map(({ tier, text }) => {
          const t = TIERS[tier]
          return (
            <div key={tier} className="notes__row">
              <dt>
                <t.icon size={20} aria-hidden="true" />
                <span>
                  {t.name}
                  <small>{t.when}</small>
                </span>
              </dt>
              <dd>{text}</dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

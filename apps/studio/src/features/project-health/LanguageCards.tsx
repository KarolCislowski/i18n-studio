import { languageName } from '../../shared/languages'
import type { coverage } from '../../shared/health'

export type LanguageGroup = 'missing' | 'icu' | 'mismatches'
type Props = {
  languages: ReturnType<typeof coverage>['languages']
  active: string
  busy: boolean
  choose: (group: LanguageGroup, locale: string) => void
}
export function LanguageCards({ languages, active, busy, choose }: Props) {
  return (
    <div className="health-languages">
      {languages.map(({ locale, filled, total, missing, icu, mismatches }) => {
        const name = languageName(locale)
        return (
          <div className="health-language" key={locale} role="group" aria-label={name}>
            <span>
              <strong>{name}</strong>
              <small>
                {filled} / {total} translated
              </small>
              <b>{total ? Math.floor((100 * filled) / total) + '%' : '—'}</b>
            </span>
            <progress aria-label={name + ' coverage'} value={filled} max={total || 1} />
            <div className="health-counters">
              {(
                [
                  ['missing', 'Missing', missing.length],
                  ['icu', 'ICU errors', icu.length],
                  ['mismatches', 'Variables & tags', mismatches.length],
                ] as const
              ).map(([id, title, count]) => (
                <button
                  key={id}
                  type="button"
                  disabled={busy}
                  aria-label={name + ' · ' + title + ' ' + count}
                  aria-pressed={active === locale + ':' + id}
                  onClick={() => choose(id, locale)}
                >
                  {title}
                  <strong>{count}</strong>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

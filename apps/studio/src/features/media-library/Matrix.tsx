import type { libraryRows } from './coverage'
import { Thumbnail } from '../media-thumbnail'

type Props = {
  compare: ((key: string) => void) | undefined
  codes: string[]
  rows: ReturnType<typeof libraryRows>
  select: (value: { initialKey: string; locale: string }) => void
}
export function Matrix({ codes, rows, select, compare }: Props) {
  return (
    <div
      className="library-scroll"
      data-many-languages={codes.length > 4 || undefined}
      role="region"
      aria-label="Media coverage"
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Asset</th>
            {codes.map((code) => (
              <th key={code} scope="col">
                {code}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, entry, cells }) => {
            const image = cells.find((c) => c.resolution.status !== 'missing')?.resolution
            const src = image && image.status !== 'missing' ? image.src : undefined
            return (
              <tr key={key}>
                <th scope="row">
                  <div className="asset-title">
                    <Thumbnail key={src} type={entry.type} source={src} />
                    <span>
                      {key}
                      <small>{entry.type}</small>
                      {entry.markets && (
                        <small>Markets · {Object.keys(entry.markets).join(', ')}</small>
                      )}
                      {entry.marketRequired && <small>Market required</small>}
                      {compare && (
                        <button
                          className="media-compare"
                          aria-label={'Compare ' + key}
                          onClick={() => compare(key)}
                        >
                          Compare
                        </button>
                      )}
                    </span>
                  </div>
                </th>
                {entry.marketRequired || entry.shared !== undefined ? (
                  <td colSpan={codes.length}>
                    <button
                      className="asset-cell"
                      onClick={() =>
                        select({
                          initialKey: key,
                          locale: entry.marketRequired ? (codes[0] ?? '') : '',
                        })
                      }
                    >
                      <span className="asset-context">{key} · </span>
                      {entry.marketRequired ? 'Edit market sources' : 'All languages'}{' '}
                      {!entry.marketRequired && <small>{entry.shared}</small>}
                    </button>
                  </td>
                ) : (
                  cells.map(({ locale, resolution }) => {
                    const detail = resolution.status === 'missing' ? 'Add source' : resolution.src
                    const label =
                      resolution.status === 'fallback'
                        ? 'From ' + resolution.locale
                        : resolution.status === 'exact'
                          ? 'Exact'
                          : 'Missing'
                    return (
                      <td key={locale}>
                        <button
                          className="asset-cell"
                          data-status={resolution.status}
                          onClick={() => select({ initialKey: key, locale })}
                        >
                          <span className="asset-context">
                            {key} · {locale} ·{' '}
                          </span>
                          <span className="asset-locale" aria-hidden="true">
                            {locale}
                          </span>
                          {label} <small>{detail}</small>
                        </button>
                      </td>
                    )
                  })
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

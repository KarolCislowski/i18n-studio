import { useEffect, useState } from 'react'
import { listCatalog, mediaRequest, type CatalogRow } from '../../shared/catalog'
import { record } from '../../shared/metadata'
import { fallbackChain } from '../../shared/fallbacks'
import { MarketSelect, resolveMedia, resolveMediaDetails } from '../media'
import { Thumbnail } from '../media-thumbnail'
import type { Snapshot } from './coverage'

function Clip({ source, type }: { source: string; type: 'audio' | 'video' }) {
  const [url, set] = useState('')
  useEffect(() => {
    let active = true,
      object = ''
    if (source.startsWith('/'))
      mediaRequest('clip', source)
        .then((result) => {
          if (active && record(result) && result.type === type && typeof result.data === 'string') {
            const bytes = Uint8Array.from(atob(result.data), (c) => c.charCodeAt(0))
            object = URL.createObjectURL(new Blob([bytes]))
            set(object)
          }
        })
        .catch(() => {})
    return () => {
      active = false
      if (object) URL.revokeObjectURL(object)
    }
  }, [source, type])
  if (!url) return <small>Playback requires a supported local clip up to 16 MiB.</small>
  return type === 'video' ? (
    <video controls preload="metadata" src={url} />
  ) : (
    <audio controls preload="metadata" src={url} />
  )
}

export function Compare({
  snapshot,
  locales,
  name,
}: {
  snapshot: Snapshot
  locales: string[]
  name: string
}) {
  const { manifest, fallbacks } = snapshot
  const entry = manifest[name]!
  const text = entry.accessibility?.altKey ?? entry.accessibility?.labelKey
  const [leftMarket, setLeftMarket] = useState('')
  const [rightMarket, setRightMarket] = useState('')
  const [left, setLeft] = useState(locales[0]!)
  const [right, setRight] = useState(locales[1] ?? locales[0]!)
  const [row, setRow] = useState<CatalogRow>()
  const [error, fail] = useState(false)
  useEffect(() => {
    if (!text) return
    const controller = new AbortController()
    listCatalog(controller.signal)
      .then((data) => setRow(data.find((item) => item.key === text)))
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [text])
  function panel(
    side: string,
    locale: string,
    market: string,
    change: (id: string) => void,
    choose: (code: string) => void,
  ) {
    const result = resolveMedia(manifest, name, locale, fallbacks, market)
    const details = resolveMediaDetails(manifest, name, locale, fallbacks, market)
    const translation = fallbackChain(locale, fallbacks).find((code) => row?.values[code]?.trim())
    const src = result.status === 'missing' ? undefined : result.src
    return (
      <section>
        <label>
          {side} language
          <select value={locale} onChange={(event) => choose(event.target.value)}>
            {locales.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </label>
        {snapshot.markets && (
          <MarketSelect
            label={side + ' market'}
            value={market}
            markets={snapshot.markets}
            change={change}
          />
        )}
        {!!snapshot.markets?.length && (
          <small aria-live="polite">
            {result.status === 'missing'
              ? entry.marketRequired
                ? market
                  ? 'No match in ' + market + ' · global fallback disabled'
                  : 'Market required'
                : 'No matching source'
              : result.market
                ? 'Market · ' + result.market
                : result.marketFallback === 'unlisted'
                  ? 'Global · no override for ' + market
                  : result.marketFallback === 'unavailable'
                    ? 'Global · no matching language in ' + market
                    : 'Global source'}
          </small>
        )}
        <strong>
          {result.status === 'fallback'
            ? 'From ' + result.locale
            : result.status === 'exact'
              ? 'Exact'
              : result.status === 'shared'
                ? 'All languages'
                : 'Missing'}
        </strong>
        {src && <code>{src}</code>}
        {src && entry.type === 'image' && <Thumbnail key={src} type="image" source={src} large />}
        {src && (entry.type === 'audio' || entry.type === 'video') && (
          <Clip key={src} source={src} type={entry.type} />
        )}
        {details.decorative && <p>Decorative image</p>}
        {text && (
          <p>
            {text} ·{' '}
            {error
              ? 'Catalog unavailable'
              : translation
                ? translation + ' · ' + row?.values[translation]
                : 'Missing translation'}
          </p>
        )}
        {entry.accessibility?.poster && (
          <>
            <p>Poster · {details.poster ?? 'Missing'}</p>
            {details.poster && (
              <Thumbnail key={details.poster} type="image" source={details.poster} large />
            )}
          </>
        )}
        {entry.accessibility?.captions && (
          <p>
            Captions ·{' '}
            {details.captions ? details.captions.srcLang + ' · ' + details.captions.src : 'Missing'}
          </p>
        )}
        {entry.accessibility?.transcript && <p>Transcript · {details.transcript ?? 'Missing'}</p>}
      </section>
    )
  }
  return (
    <>
      <p>
        {name} · {entry.type}
      </p>
      <div className="media-pair">
        {panel('Left', left, leftMarket, setLeftMarket, (code) => {
          if (!snapshot.markets?.length && code === right) setRight(left)
          setLeft(code)
        })}
        {panel('Right', right, rightMarket, setRightMarket, (code) => {
          if (!snapshot.markets?.length && code === left) setLeft(right)
          setRight(code)
        })}
      </div>
      <p>
        Remote sources are shown as URLs. Image previews require local raster files up to 2 MiB.
      </p>
    </>
  )
}

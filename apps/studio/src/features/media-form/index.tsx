import MediaDiscovery from '../media-discovery'
import { Accessibility } from './Accessibility'
import type { MediaMarket, MediaManifest, MediaAccessibility } from '../media'
import { useState } from 'react'
import { mediaRequest } from '../../shared/catalog'
import { record } from '../../shared/metadata'
import { uploadLimit } from '../../shared/mediaLimits'
import { FileReview } from '../file-review'
import './media.css'

function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(Error('Could not read the file.'))
    reader.readAsDataURL(file)
  })
}

type LibraryEdit = {
  markets?: MediaMarket[]
  manifest: MediaManifest
  revision: string
  initialMarket?: string
  initialKey: string
  locale: string
  saved: () => void
}
type Props = {
  library?: LibraryEdit
  locales: string[]
  busy: boolean
  wait: (value: boolean) => void
}
type Review = { token: string; source: string; before?: string }
export function MediaForm({ locales, busy, wait, library }: Props) {
  const initial = library?.manifest[library.initialKey]
  const [accessibility, change] = useState<MediaAccessibility>(initial?.accessibility ?? {})
  const [key, setKey] = useState(library?.initialKey ?? '')
  const [type, setType] = useState<string>(initial?.type ?? 'image')
  const [market, setMarket] = useState(
    () =>
      library?.initialMarket ??
      (initial?.marketRequired
        ? (library?.markets?.find(({ id }) => initial.markets?.[id])?.id ?? '')
        : ''),
  )
  const [required, requireMarket] = useState(!!initial?.marketRequired)
  const [remove, setRemove] = useState(false)
  const group = market ? initial?.markets?.[market] : initial
  const [locale, setLocale] = useState(group?.shared ? '' : (library?.locale ?? ''))
  const noGlobal = !!market && !initial?.variants && !initial?.shared
  const original = (code: string) => group?.shared ?? group?.variants?.[code] ?? ''
  const [source, setSource] = useState(original(locale))
  const convert = !!(group?.shared || group?.variants) && (group.shared !== undefined) !== !locale
  const [file, setFile] = useState<File>()
  const [error, fail] = useState('')
  const [saved, done] = useState(false)
  const [review, setReview] = useState<Review>()
  function reset() {
    fail('')
    done(false)
    setReview(undefined)
  }
  function choose(files: FileList | null) {
    reset()
    if (!files?.length) return
    setFile(undefined)
    const item = files[0]
    if (!item || files.length !== 1) return fail('Choose one file at a time.')
    if (!item.size || item.size > uploadLimit) return fail('Choose a nonempty file up to 16 MiB.')
    setFile(item)
    setSource('')
  }
  async function submit() {
    if (busy) return
    wait(true)
    fail('')
    done(false)
    try {
      if (review) {
        await mediaRequest('apply', review.token)
        setReview(undefined)
        setFile(undefined)
        setSource('')
        done(true)
        library?.saved()
        return
      }
      if (library && !initial && Object.hasOwn(library.manifest, key.trim()))
        throw Error('This key exists. Select it in the library to edit it.')
      const result = await mediaRequest('preview', {
        revision: library?.revision,
        ...(library?.markets &&
          (market || initial?.markets) && {
            market: market || undefined,
            marketRequired: noGlobal || required,
            removeMarket: remove,
          }),
        ...(library
          ? { accessibility: Object.keys(accessibility).length ? accessibility : null }
          : {}),
        convert,
        key: key.trim(),
        type,
        locale: locale || undefined,
        ...(file ? { name: file.name, data: await encode(file) } : { source: source.trim() }),
      })
      if (!record(result) || typeof result.token !== 'string' || typeof result.source !== 'string')
        throw Error('Invalid media review.')
      setReview({
        token: result.token,
        source: result.source,
        ...(typeof result.before === 'string' ? { before: result.before } : {}),
      })
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not save media.')
      setReview(undefined)
    } finally {
      wait(false)
    }
  }
  return (
    <form
      className="media-form"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <fieldset disabled={busy || !!review} onChangeCapture={reset}>
        <legend>Media source</legend>
        {!library && <MediaDiscovery />}
        {!library && (
          <small>
            First time? Run <code>dev-i18n-studio media init</code> once in your app.
          </small>
        )}
        <label>
          Media key
          <input
            readOnly={!!initial}
            required
            placeholder="home.hero.banner"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </label>
        {!!library?.markets?.length && (
          <>
            <label>
              Media market
              <select
                value={market}
                onChange={(e) => {
                  const id = e.target.value
                  const target = id ? initial?.markets?.[id] : initial
                  const code = target?.variants ? library.locale || locales[0] || '' : ''
                  setMarket(id)
                  setLocale(code)
                  setSource(target?.shared ?? target?.variants?.[code] ?? '')
                  setFile(undefined)
                  setRemove(false)
                }}
              >
                <option value="">Global</option>
                {library.markets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.id})
                  </option>
                ))}
              </select>
            </label>
            {(market || initial?.markets) && (
              <>
                <label className="market-policy">
                  <input
                    type="checkbox"
                    checked={required || noGlobal}
                    disabled={noGlobal}
                    onChange={(e) => requireMarket(e.target.checked)}
                  />
                  Require a market for this key
                </label>
                <small>
                  {noGlobal
                    ? 'Add a global source to allow fallback.'
                    : required
                      ? 'No global fallback. Missing market sources will return no media.'
                      : 'Use the global source when the market has no match.'}
                </small>
              </>
            )}
            {market && group && (
              <label className="market-policy">
                <input
                  type="checkbox"
                  checked={remove}
                  onChange={(e) => setRemove(e.target.checked)}
                />
                Remove this override for all languages
              </label>
            )}
          </>
        )}
        {remove ? (
          <small>Only the selected override will be removed. Files stay on disk.</small>
        ) : (
          <>
            <div className="media-options">
              <label>
                Media type
                <select
                  disabled={!!initial}
                  value={type}
                  onChange={(e) => {
                    setType(e.target.value)
                    change({})
                  }}
                >
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                  <option value="audio">Audio</option>
                  <option value="subtitles">Subtitles</option>
                  <option value="document">Document</option>
                </select>
              </label>
              <label>
                Media language
                <select
                  value={locale}
                  onChange={(e) => {
                    const code = e.target.value
                    if (group && !file && code) setSource(original(code))
                    setLocale(code)
                  }}
                >
                  <option value="">All languages</option>
                  {locales.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
            </div>
            {convert && (
              <p role="status">
                {locale
                  ? 'Other configured languages will keep the current shared source.'
                  : 'One shared source replaces all language variants. Existing files stay on disk.'}
              </p>
            )}
            {!file && (
              <label>
                Public path or HTTPS URL
                <input
                  value={source}
                  placeholder="/images/banner.webp"
                  onChange={(e) => setSource(e.target.value)}
                />
              </label>
            )}
            <div
              className="media-drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (!busy && !review) choose(e.dataTransfer.files)
              }}
            >
              {file ? (
                <>
                  <strong>
                    {file.name} · {file.size.toLocaleString()} bytes
                  </strong>
                  <button
                    type="button"
                    onClick={() => {
                      reset()
                      setFile(undefined)
                    }}
                  >
                    Remove file
                  </button>
                </>
              ) : (
                <>
                  <strong>Drop a file here</strong>
                  <input
                    aria-label="Choose file"
                    type="file"
                    onChange={(e) => {
                      choose(e.target.files)
                      e.target.value = ''
                    }}
                  />
                  <small>
                    Up to 16 MiB · PNG, JPEG, GIF, WebP, MP4, WebM, MP3, WAV, VTT or PDF
                  </small>
                </>
              )}
            </div>
            {library && (
              <Accessibility
                locales={locales}
                type={type}
                manifest={library.manifest}
                value={accessibility}
                change={change}
              />
            )}
          </>
        )}
      </fieldset>
      {review && (
        <section aria-label="Media preview">
          {review.before && (
            <p>
              Previous source <code>{review.before}</code>
            </p>
          )}
          <p>
            {remove
              ? 'Remove override · ' + market
              : file
                ? 'Create file under public'
                : 'Link source'}{' '}
            <code>{review.source}</code>
          </p>
          <FileReview token={review.token} />
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Media saved.</p>}
      <footer>
        {review && (
          <button type="button" disabled={busy} onClick={reset}>
            Back
          </button>
        )}
        <button
          type="submit"
          disabled={busy || !key.trim() || (!remove && !file && !source.trim())}
        >
          {busy ? 'Working…' : review ? 'Apply changes' : 'Preview changes'}
        </button>
      </footer>
    </form>
  )
}

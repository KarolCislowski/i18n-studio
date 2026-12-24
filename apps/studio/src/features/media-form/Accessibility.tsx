import { useEffect, useState } from 'react'
import { listCatalog, type CatalogRow } from '../../shared/catalog'
import {
  mediaSources,
  isVtt,
  plainMediaText,
  type MediaManifest,
  type MediaAccessibility,
} from '../media'

type Props = {
  type: string
  locales: string[]
  manifest: MediaManifest
  value: MediaAccessibility
  change: (value: MediaAccessibility) => void
}

function TextKey({
  label,
  locales,
  value,
  required,
  change,
}: {
  label: string
  locales: string[]
  value: string
  required?: boolean
  change: (key: string) => void
}) {
  const [rows, load] = useState<CatalogRow[]>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    listCatalog(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted)
          load(result.filter((row) => plainMediaText(Object.values(row.values))))
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [])
  const selected = rows?.find((row) => row.key === value)
  return (
    <>
      <label>
        {label}
        <select value={value} required={required} onChange={(event) => change(event.target.value)}>
          <option value="">{required ? 'Choose a translation' : 'None'}</option>
          {value && !selected && <option value={value}>{value}</option>}
          {rows?.map((row) => (
            <option key={row.key}>{row.key}</option>
          ))}
        </select>
      </label>
      {failed ? (
        <p role="alert">Could not load catalog text. Reopen this form to retry.</p>
      ) : !rows ? (
        <small>Loading translations…</small>
      ) : !rows.length ? (
        <small>Add a plain text translation in Studio first.</small>
      ) : value && !selected ? (
        <p role="alert">Choose a plain text key without variables or tags.</p>
      ) : null}
      {selected && (
        <dl className="media-translations">
          {locales.map((code) => (
            <div key={code}>
              <dt>{code}</dt>
              <dd>{selected.values[code]?.trim() || 'Missing translation'}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}

export function Accessibility({ type, locales, manifest, value, change }: Props) {
  if (!['image', 'video', 'audio'].includes(type)) return null
  const purpose = value.decorative
    ? 'decorative'
    : value.altKey !== undefined
      ? 'translated'
      : 'unset'
  function update(field: keyof MediaAccessibility, key: string) {
    const next = { ...value }
    if (key) Object.assign(next, { [field]: key })
    else delete next[field]
    change(next)
  }
  function resource(field: 'poster' | 'captions' | 'transcript', label: string, kind: string) {
    const keys = Object.keys(manifest).filter((key) => {
      const entry = manifest[key]
      return (
        entry?.type === kind &&
        (field !== 'captions' ||
          mediaSources(entry).every(
            (group) => group.variants && Object.values(group.variants).every(isVtt),
          ))
      )
    })
    return (
      <label>
        {label}
        <select value={value[field] ?? ''} onChange={(event) => update(field, event.target.value)}>
          <option value="">None</option>
          {keys.map((key) => (
            <option key={key}>{key}</option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <fieldset className="media-accessibility">
      <legend>Accessibility</legend>
      <small>
        These settings apply to all languages. Use media.details in your component to read them.
      </small>
      {type === 'image' ? (
        <>
          <label>
            Image purpose
            <select
              value={purpose}
              onChange={(event) =>
                change(
                  event.target.value === 'decorative'
                    ? { decorative: true }
                    : event.target.value === 'translated'
                      ? { altKey: '' }
                      : {},
                )
              }
            >
              <option value="unset">Set in component</option>
              <option value="translated">Describe with a translation</option>
              <option value="decorative">Decorative image</option>
            </select>
          </label>
          {purpose === 'decorative' && (
            <small>Use an empty alt attribute only when the image adds no information.</small>
          )}
          {purpose === 'translated' && (
            <TextKey
              label="Alternative text key"
              required
              locales={locales}
              value={value.altKey ?? ''}
              change={(altKey) => change({ altKey })}
            />
          )}
        </>
      ) : (
        <>
          <TextKey
            label="Player label key"
            locales={locales}
            value={value.labelKey ?? ''}
            change={(key) => update('labelKey', key)}
          />
          <div className="media-options">
            {type === 'video' && resource('poster', 'Poster image', 'image')}
            {resource('captions', 'WebVTT captions', 'subtitles')}
            {resource('transcript', 'Transcript document', 'document')}
          </div>
          <small>
            Add resources in Media Library first. Captions need a .vtt source for each recorded
            language.
          </small>
        </>
      )}
    </fieldset>
  )
}

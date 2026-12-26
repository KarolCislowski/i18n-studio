import { useEffect, useMemo, useState } from 'react'
import { mediaRequest } from '../../shared/catalog'
import { locales } from '../../shared/languages'
import { Thumbnail } from '../media-thumbnail'
import { readLibrary, type Snapshot } from '../media-library'
import LinkMedia from '../media-migration'
import { inspectedSources, type SourceEdit } from './matches'
import type { MediaTarget } from './target'
import { SourceEditor } from './SourceEditor'
import './inspector.css'

type Props = {
  target: MediaTarget
  create: (text: string, locale: string) => void
  onPart: (key: string) => void
  onKey: (key: string, locale: string) => void
  openLibrary: () => void
  changed: () => void
}
export function MediaInspector({ target, create, onPart, onKey, openLibrary, changed }: Props) {
  const { type, locale, source, market, background, parts, resources } = target
  const [library, setLibrary] = useState<Snapshot>()
  const [error, fail] = useState('')
  const migration = useMemo(() => ({ type, source, locale }), [type, source, locale])
  const [linking, link] = useState(false)
  const [edit, select] = useState<SourceEdit>()
  useEffect(() => {
    let active = true
    mediaRequest('list', {})
      .then(readLibrary)
      .then((data) => {
        if (active) setLibrary(data)
      })
      .catch((e) => {
        if (active) fail(e instanceof Error ? e.message : 'Could not read the media library.')
      })
    return () => {
      active = false
    }
  }, [])
  const { matches, other } = useMemo(
    () => (library ? inspectedSources(library, target) : { matches: [], other: [] }),
    [library, target],
  )
  const kind = background
    ? 'CSS background'
    : type === 'image'
      ? 'Image'
      : type === 'video'
        ? 'Video'
        : 'Audio'
  function textButton(label: string, key?: string) {
    return (
      key && (
        <button onClick={() => onKey(key, locale)}>
          {label} · {key}
        </button>
      )
    )
  }
  function editButton(editor: SourceEdit | undefined) {
    return (
      editor && (
        <button className="edit-source" onClick={() => select(editor)}>
          Edit {editor.initialKey}
        </button>
      )
    )
  }
  return (
    <div role="region" aria-label="Media inspector" className="inspected-media">
      <h3>
        {kind} · {locale} · {market || 'Global'}
      </h3>
      {source ? (
        <>
          <Thumbnail large type={type} source={source} />
          <code>{source}</code>
        </>
      ) : (
        <p>Unsupported media URL. Use a public path or HTTPS URL.</p>
      )}
      {background && (
        <p>CSS backgrounds need a manual source change. Use a media key in your component style.</p>
      )}
      {resources
        .filter(
          (resource) =>
            !matches.some((match) => match.links.some((link) => link.url === resource.source)),
        )
        .map(({ label, source }, index) => (
          <div key={index}>
            {label}
            <code>{source}</code>
          </div>
        ))}
      {parts.length > 0 && (
        <div className="element-parts" role="group" aria-label="Element attributes">
          {parts.map((part, index) =>
            'key' in part ? (
              <button key={index} title={part.key} onClick={() => onPart(part.key)}>
                {part.label}
              </button>
            ) : (
              <div key={index}>
                {part.label}
                <p>{part.text}</p>
                <button onClick={() => create(part.text, locale)}>Create translation</button>
                <small>Catalog only. Connect this attribute in your component.</small>
              </div>
            ),
          )}
        </div>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !library ? (
        <p role="status">Checking media keys…</p>
      ) : (
        source && (
          <>
            {matches.length === 0 ? (
              <p>No matching media key for this language and market.</p>
            ) : (
              <p>
                {matches.length === 1
                  ? 'One key uses this file.'
                  : 'Multiple keys use this source. Choose the key to edit.'}{' '}
                Check the component before changing a shared file.
              </p>
            )}
            {matches.map(({ key, details, result, links, editor }) => (
              <div key={key} className="media-match">
                <strong>{key}</strong>
                <span>
                  {result.market || 'Global'} ·{' '}
                  {result.status === 'shared'
                    ? 'All languages'
                    : result.status === 'exact'
                      ? 'Exact'
                      : 'From ' + result.locale}
                </span>
                {editor ? (
                  editButton(editor)
                ) : (
                  <p>Register this market in Settings before editing.</p>
                )}
                {details.decorative && <span>Decorative image</span>}
                {textButton('Alternative text', details.altKey)}
                {textButton('Player label', details.labelKey)}
                {links.map(({ field, name, url, editor }) => (
                  <div key={field}>
                    <strong>
                      {field === 'poster'
                        ? 'Poster'
                        : field === 'captions'
                          ? 'Captions'
                          : 'Transcript'}
                    </strong>
                    <code>{url ?? 'Missing in this scope · ' + name}</code>
                    {editButton(editor)}
                  </div>
                ))}
              </div>
            ))}
            {other.length > 0 && <p>Used in another language or market · {other.join(', ')}</p>}
            {!background && (
              <button
                className={matches.length ? undefined : 'link-source'}
                onClick={() => link(true)}
              >
                Link media
              </button>
            )}
          </>
        )
      )}
      <button onClick={openLibrary}>Open Media Library</button>
      {linking && (
        <LinkMedia
          target={migration}
          locales={locales}
          close={() => link(false)}
          changed={changed}
        />
      )}
      {library && edit && (
        <SourceEditor
          snapshot={library}
          edit={edit}
          close={() => select(undefined)}
          saved={changed}
        />
      )}
    </div>
  )
}

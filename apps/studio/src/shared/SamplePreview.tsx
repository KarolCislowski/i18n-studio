import { useEffect, useState } from 'react'

type ServerPreview = {
  key: string
  locale: string | undefined
  active: boolean
  render: (sample: string | undefined) => void
}
type ShowSample = { local: (text: string | null) => void; server?: ServerPreview }
export type SampleProps = { showSample?: ShowSample | undefined }

export default function SamplePreview({
  text,
  showSample,
  values,
}: {
  text: string | null
  showSample: ShowSample
  values: Record<string, string | number>
}) {
  const [active, setActive] = useState(false)
  const { local, server } = showSample
  const render = server?.render
  const key = server?.key
  const locale = server?.locale
  const enabled = server?.active
  const payload = JSON.stringify({ key, locale, values })
  useEffect(() => {
    if (active) local(text || null)
  }, [active, text, local])
  useEffect(() => {
    if (active) return () => local(null)
  }, [active, local])
  useEffect(() => {
    if (enabled) return () => render?.(undefined)
  }, [enabled, render, key, locale])
  return (
    <>
      <button
        type="button"
        className="sample-preview"
        aria-pressed={active}
        disabled={!!enabled || (!text && !active)}
        onClick={() => setActive(!active)}
      >
        {active ? 'Reset preview' : 'Show in app'}
      </button>
      {server && (
        <>
          <button
            type="button"
            className="sample-preview"
            disabled={!enabled && (!text || payload.length > 2048)}
            onClick={() => {
              setActive(false)
              server.render(enabled ? undefined : payload)
            }}
          >
            {enabled ? 'Reset server preview' : 'Render on server'}
          </button>
          <small>
            {enabled
              ? 'Showing submitted values with the saved translation. Reset to apply new values.'
              : payload.length > 2048
                ? 'Sample too large for server preview.'
                : 'Server preview includes values in the URL. Use fictional data.'}
          </small>
        </>
      )}
    </>
  )
}

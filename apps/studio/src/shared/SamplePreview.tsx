import { useEffect, useState } from 'react'

export type ShowSample = (text: string | null) => void
export type SampleProps = { showSample?: ShowSample | undefined }

export default function SamplePreview({ text, showSample }: SampleProps & { text: string | null }) {
  const [active, setActive] = useState(false)
  useEffect(() => {
    if (!active || !showSample) return
    showSample(text || null)
  }, [active, text, showSample])
  useEffect(() => {
    if (active && showSample) return () => showSample(null)
  }, [active, showSample])
  if (!showSample) return null
  return (
    <button
      type="button"
      className="sample-preview"
      aria-pressed={active}
      disabled={!text && !active}
      onClick={() => setActive(!active)}
    >
      {active ? 'Reset preview' : 'Show in app'}
    </button>
  )
}

import { useEffect, useRef, useState } from 'react'
import { FileText, Image, Film, Music, Captions } from 'lucide-react'
import { mediaRequest } from '../../shared/catalog'
import { record } from '../../shared/metadata'
import type { MediaType } from '../media'

const icons = { image: Image, video: Film, audio: Music, document: FileText, subtitles: Captions }

export function Thumbnail({
  type,
  source,
  large = false,
  scanId,
  run,
}: {
  large?: boolean
  scanId?: string
  run?: (input: object) => Promise<unknown>
  type: MediaType
  source: string | undefined
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const Icon = icons[type]
  useEffect(() => {
    if (type !== 'image' || !source?.startsWith('/')) return
    let active = true
    async function draw() {
      const result =
        scanId && run
          ? await run({ action: 'thumbnail', id: scanId, source })
          : await mediaRequest('thumbnail', source)
      if (!active || !record(result) || typeof result.data !== 'string') return
      const bytes = Uint8Array.from(atob(result.data), (char) => char.charCodeAt(0))
      const bitmap = await createImageBitmap(new Blob([bytes]))
      try {
        const context = ref.current?.getContext('2d')
        if (!context || !active) return
        const ratio = Math.min(
          context.canvas.width / bitmap.width,
          context.canvas.height / bitmap.height,
        )
        const w = bitmap.width * ratio,
          h = bitmap.height * ratio
        context.drawImage(
          bitmap,
          (context.canvas.width - w) / 2,
          (context.canvas.height - h) / 2,
          w,
          h,
        )
        setReady(true)
      } finally {
        bitmap.close()
      }
    }
    void draw().catch(() => {
      /* Keep the type icon for unavailable images. */
    })
    return () => {
      active = false
    }
  }, [source, type, scanId, run])
  return (
    <span className="asset-thumbnail" aria-hidden="true">
      {!ready && <Icon />}
      <canvas ref={ref} width={large ? 768 : 128} height={large ? 576 : 96} hidden={!ready} />
    </span>
  )
}

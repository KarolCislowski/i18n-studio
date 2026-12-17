import { useEffect, useState } from 'react'
import { keyUsage, listCatalog } from '../../shared/catalog'
import { catalogOnly } from '../../shared/project'
import { loadScan } from '../repeated-copy'
import type { ScanProgress } from '../../../server/setup/scanSession'

async function read(signal: AbortSignal, progress: (value: ScanProgress) => void) {
  const [rows, usage, copy] = await Promise.all([
    listCatalog(signal),
    catalogOnly ? undefined : keyUsage(signal),
    catalogOnly ? undefined : loadScan(undefined, signal, progress),
  ])
  return { rows, usage, copy }
}
export type Snapshot = Awaited<ReturnType<typeof read>>
export function useHealth() {
  const [snapshot, set] = useState<Snapshot>()
  const [error, fail] = useState('')
  const [progress, update] = useState<ScanProgress>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    read(signal, (value) => {
      if (!signal.aborted) update(value)
    })
      .then((data) => {
        if (!signal.aborted) set(data)
      })
      .catch((e) => {
        if (!signal.aborted) {
          fail(e.message)
          controller.abort()
        }
      })
    return () => controller.abort()
  }, [attempt])
  function refresh() {
    fail('')
    set(undefined)
    update(undefined)
    retry((a) => a + 1)
  }
  return { snapshot, error, progress, refresh }
}

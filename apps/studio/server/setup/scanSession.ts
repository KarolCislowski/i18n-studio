import type { SourceIndex } from './scan'
import type { CopyReport } from './copyReview'

export type ScanProgress = { scanned: number; matches: number }
export type ScanOptions = {
  signal?: AbortSignal
  progress?: (value: ScanProgress) => void
  page?: (items: CopyReport['items'], signal: AbortSignal) => Promise<void>
}
export function scanSession() {
  let active: AbortController | undefined
  let index: SourceIndex = new Map()
  return async function run<T extends { report: CopyReport; checkDirectories: () => void }>(
    options: ScanOptions,
    analyze: (draft: SourceIndex, signal: AbortSignal) => Promise<T>,
    check?: () => void,
  ) {
    active?.abort()
    const controller = new AbortController()
    active = controller
    const signal = options.signal
      ? AbortSignal.any([controller.signal, options.signal])
      : controller.signal
    const draft = new Map(index)
    try {
      signal.throwIfAborted()
      const result = await analyze(draft, signal)
      signal.throwIfAborted()
      check?.()
      if (options.page) {
        const { items } = result.report
        for (let i = 0; i < items.length; i += 200) {
          signal.throwIfAborted()
          await options.page(items.slice(i, i + 200), signal)
        }
        signal.throwIfAborted()
        result.checkDirectories()
        check?.()
      }
      index = draft
      return result
    } finally {
      if (active === controller) active = undefined
    }
  }
}

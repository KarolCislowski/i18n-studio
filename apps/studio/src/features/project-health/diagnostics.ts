import type { Snapshot } from './useHealth'

type Environment = { studio: string; node: string; catalogOnly: boolean }

function version(value: string) {
  return typeof value === 'string' && /^\d+\.\d+\.\d+(?:-(?:beta|rc)\.\d+)?$/.test(value)
    ? value
    : 'unknown'
}

function count(value: number) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null
}

export function partialScan({ copy, usage }: Pick<Snapshot, 'copy' | 'usage'>) {
  return Boolean(
    copy?.skipped || usage?.skipped || copy?.limited || copy?.scanned !== usage?.scanned,
  )
}

export function diagnosticReport(env: Environment, snapshot: Snapshot | undefined) {
  const runtime = {
    studio: version(env.studio),
    node: version(env.node),
    mode: env.catalogOnly ? 'catalog' : 'live',
  }
  function serialize(fields: Record<string, string | number | null>) {
    return JSON.stringify({ ...runtime, ...fields }, null, 2)
  }
  if (!snapshot) return serialize({ status: 'failed' })
  const catalogKeys = count(snapshot.rows.length)
  if (env.catalogOnly) return serialize({ status: 'not run', catalogKeys })
  const { copy, usage } = snapshot
  if (!copy || !usage) return serialize({ status: 'failed' })
  const counters = {
    catalogKeys,
    textFiles: count(copy.scanned),
    usageFiles: count(usage.scanned),
    textEntries: count(copy.items.length),
    dynamicReferences: count(usage.dynamic.length),
    ignoredDirectories: count(copy.ignoredDirectories),
    skippedText: count(copy.skipped),
    skippedUsage: count(usage.skipped),
  }
  const partial = partialScan(snapshot) || Object.values(counters).includes(null)
  return serialize({ status: partial ? 'partial' : 'complete', ...counters })
}

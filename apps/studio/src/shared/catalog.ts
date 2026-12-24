import type { SplitSelection } from '../../server/keyUsage/split'
import type { Comparison, MergeDecision } from '../../server/keyUsage/merge'
import {
  isSourceChange,
  type SourceChange,
  isStatus,
  isMetadata,
  record,
  type Metadata,
} from './metadata'
import { isCandidate, isOccurrence, type SourceLocation } from './candidate'
export type Entry = { value: string; revision: string; token: string }

export class CatalogConflict extends Error {}

async function request(payload: unknown, signal?: AbortSignal, media = false): Promise<unknown> {
  const response = await fetch('/api/catalog', {
    method: 'POST',
    signal: signal ?? null,
    headers: { 'Content-Type': 'application/json', ...(media ? { 'X-Studio-Media': '1' } : {}) },
    body: JSON.stringify(payload),
  })
  if (response.status === 404 || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Catalog API unavailable. Restart Studio with pnpm dev:i18n, then retry.')
  }
  const data: unknown = await response.json().catch(() => {
    throw new Error(`Invalid catalog response (HTTP ${response.status}).`)
  })
  if (data && typeof data === 'object') {
    if ('error' in data && typeof data.error === 'string') {
      if (response.status === 409) throw new CatalogConflict(data.error)
      throw new Error(data.error)
    }
  }
  if (!response.ok) throw new Error('Catalog request failed.')
  return data
}

export async function inspectSource(location: SourceLocation, signal: AbortSignal) {
  const result = await request({ operation: 'inspectSource', location }, signal)
  if (
    !record(result) ||
    typeof result.editor !== 'string' ||
    !result.editor.startsWith('vscode://file/') ||
    typeof result.component !== 'string' ||
    !Array.isArray(result.lines) ||
    !result.lines.every(
      (line) => record(line) && Number.isSafeInteger(line.line) && typeof line.text === 'string',
    )
  )
    throw Error('Invalid source preview.')
  return result as ReturnType<typeof import('../../server/source').inspectSource>
}

export function workspaceRequest(input: object) {
  return request({ operation: 'workspaces', input })
}
export async function keyUsage(signal: AbortSignal) {
  return (await request(
    { operation: 'keyUsage' },
    signal,
  )) as import('../../server/keyUsage/report').UsageReport
}

export async function compareKeys(key: string, target: string) {
  return (await request({
    operation: 'keyChange',
    action: 'compare',
    input: { key, target },
  })) as Comparison
}
export type KeyOptions = { merge: MergeDecision } | { split: SplitSelection }
export async function reviewKey(key: string, target: string | null, options?: KeyOptions) {
  return (await request({
    operation: 'keyChange',
    action: 'review',
    input: { key, target, ...options },
  })) as import('../../server/keyUsage/changes').KeyPreview
}
export function applyKey(token: string) {
  return request({ operation: 'keyChange', action: 'apply', input: token })
}

export function projectText(action: 'scan' | 'review' | 'apply', input: object = {}) {
  return request({ operation: 'projectText', action, input })
}

export async function textExclusions(update?: { occurrence: string; excluded: boolean }) {
  const result = await request({ operation: 'exclusions', ...update })
  if (!Array.isArray(result) || !result.every(isOccurrence))
    throw Error('Unexpected exclusion response.')
  return result
}

export async function requestEntry(
  locale: string,
  key: string,
  edit?: Entry,
  operation = 'edit',
): Promise<Entry> {
  const data = await request({ locale, key, operation, ...edit })
  if (
    data &&
    typeof data === 'object' &&
    'value' in data &&
    typeof data.value === 'string' &&
    'revision' in data &&
    typeof data.revision === 'string' &&
    'token' in data &&
    typeof data.token === 'string'
  ) {
    return { value: data.value, revision: data.revision, token: data.token }
  }
  throw new Error('Unexpected catalog response.')
}

export type CatalogRow = { key: string; values: Record<string, string> }
function isRow(row: unknown): row is CatalogRow {
  return (
    !!row &&
    typeof row === 'object' &&
    'key' in row &&
    typeof row.key === 'string' &&
    'values' in row &&
    !!row.values &&
    typeof row.values === 'object' &&
    !Array.isArray(row.values) &&
    Object.values(row.values).every((value) => typeof value === 'string')
  )
}
export async function scannedCandidate(id: string) {
  const result = await request({ operation: 'projectText', action: 'candidate', input: id })
  if (!isCandidate(result)) throw Error('Invalid source candidate.')
  return result
}
export async function listCatalog(signal?: AbortSignal): Promise<CatalogRow[]> {
  const data = await request({ operation: 'list' }, signal)
  if (!Array.isArray(data) || !data.every(isRow)) throw new Error('Invalid catalog response.')
  return data
}
export type Creation = CatalogRow & {
  existing: Record<string, string>
  location?: SourceLocation
  bindings?: Record<string, string>
}
function creationRequest(input: Creation) {
  return { operation: input.location ? 'extract' : 'createMany', ...input }
}

export type Review = {
  addsTranslator?: boolean
  before: string
  after: string
  revision: string
  token: string
}

export async function reviewChanges(input: Creation): Promise<Review> {
  const data = await request(creationRequest(input))
  if (
    data &&
    typeof data === 'object' &&
    'before' in data &&
    typeof data.before === 'string' &&
    'after' in data &&
    typeof data.after === 'string' &&
    'revision' in data &&
    typeof data.revision === 'string' &&
    'token' in data &&
    typeof data.token === 'string'
  )
    return {
      addsTranslator: 'addsTranslator' in data && data.addsTranslator === true,
      before: data.before,
      after: data.after,
      revision: data.revision,
      token: data.token,
    }
  throw new Error('Invalid change preview.')
}
export async function applyChanges(input: Creation, { revision, token }: Review) {
  const data = await request({ ...creationRequest(input), revision, token })
  if (!isRow(data) || data.key !== input.key)
    throw new Error('Could not confirm changes. Check the files.')
  return data
}

export type MetadataSession = {
  change?: SourceChange
  value: Metadata
  revision: string
  token: string
}
export async function requestMetadata(
  locale: string,
  key: string,
  translationRevision: string,
  edit?: MetadataSession,
): Promise<MetadataSession> {
  const result = await request({
    operation: 'metadata',
    key,
    locale,
    translationRevision,
    ...(edit ? { value: edit.value, token: edit.token, revision: edit.revision } : {}),
  })
  if (
    !record(result) ||
    !isMetadata(result.value) ||
    typeof result.token !== 'string' ||
    typeof result.revision !== 'string'
  )
    throw new Error('Invalid metadata response.')
  return {
    value: result.value,
    revision: result.revision,
    token: result.token,
    ...(isSourceChange(result.change) ? { change: result.change } : {}),
  }
}

export function fileReview(input: object) {
  return request({ operation: 'fileReview', input })
}
export async function previewDraft(locale: string, key: string, entry: Entry, value: string) {
  const result = await request({ locale, key, ...entry, value, preview: true })
  if (record(result) && typeof result.token === 'string') return result.token
  throw Error('Could not preview the catalog.')
}

export type WithPreviewMessage = <T>(
  key: string,
  values: Record<string, string>,
  save: () => Promise<T>,
) => Promise<T>

export const languageSettings = {
  review: (code: string | import('../../server/setup/lifecycle').LanguageOperation) =>
    request({ operation: 'languages', action: 'review', value: code }) as Promise<
      import('../../server/languageManager').LanguageReview
    >,
  state: (action: 'info' | 'apply' | 'keep' | 'undo', value?: string) =>
    request({ operation: 'languages', action, value }) as Promise<
      import('../../server/languageManager').LanguageInfo
    >,
}

const reviewEvents = new EventTarget()
export function onTableReview(refresh: () => void) {
  reviewEvents.addEventListener('saved', refresh)
  return () => reviewEvents.removeEventListener('saved', refresh)
}

export type TableRow = CatalogRow & {
  changes?: Record<string, SourceChange>
  reviews: Record<string, import('./metadata').Status>
}
export type TableSnapshot = { rows: TableRow[]; revision: string; token: string }
export async function translationTable(
  signal?: AbortSignal,
  change?: {
    token: string
    input:
      | { revision: string; action: 'baseline' }
      | { revision: string; locale: string; keys: string[]; status: import('./metadata').Status }
  },
): Promise<TableSnapshot> {
  const result = await request({ operation: 'table', ...change }, signal)
  if (
    !record(result) ||
    typeof result.token !== 'string' ||
    typeof result.revision !== 'string' ||
    !Array.isArray(result.rows) ||
    !result.rows.every(
      (row: unknown): row is TableRow =>
        isRow(row) &&
        'reviews' in row &&
        record(row.reviews) &&
        Object.values(row.reviews).every(isStatus) &&
        'changes' in row &&
        record(row.changes) &&
        Object.values(row.changes).every(isSourceChange),
    )
  )
    throw Error('Invalid translation table response.')
  if (change) reviewEvents.dispatchEvent(new Event('saved'))
  return { rows: result.rows, token: result.token, revision: result.revision }
}

export async function previewImport(input: {
  locale: string
  namespace: string
  missingOnly: boolean
  entries: string[][]
}) {
  const payload = { operation: 'catalogImport', action: 'review', input }
  if (new TextEncoder().encode(JSON.stringify(payload)).length > 1024 * 1024)
    throw Error('Import exceeds 1 MiB of decoded data. Split the file into smaller sections.')
  return (await request(payload)) as import('../../server/catalogImport').ImportPreview
}
export async function applyImport(token: string, keys: string[]) {
  await request({ operation: 'catalogImport', action: 'apply', input: { token, keys } })
  reviewEvents.dispatchEvent(new Event('saved'))
}

export function mediaRequest(
  action:
    | 'marketOptions'
    | 'markets'
    | 'preview'
    | 'apply'
    | 'list'
    | 'thumbnail'
    | 'discovery'
    | 'health'
    | 'clip',
  input: unknown,
) {
  return request({ operation: 'media', action, input }, undefined, true)
}

type AgentSettings = ReturnType<typeof import('../../server/skills/settings').agentSettings>
export function agentRequest<T extends keyof AgentSettings>(action: T, input?: object) {
  return request({ operation: 'agents', action, input }) as Promise<ReturnType<AgentSettings[T]>>
}

export async function reviewAgentBatch(input: unknown) {
  return (await request({
    operation: 'agentReview',
    action: 'review',
    input,
  })) as import('../../server/agentReview').AgentPreview
}
export async function applyAgentBatch(token: string, keys: string[]) {
  await request({
    operation: 'agentReview',
    action: 'apply',
    input: { token, keys, confirm: true },
  })
}

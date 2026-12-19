import { lstatSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { copiedReviews } from '../metadata'
import { catalogFiles } from '../../src/features/setup-wizard/catalogPlan'
import { record } from '../../src/shared/metadata'
import type { FileProposal } from '../../src/features/setup-wizard/integrationPlan'
import { projectFile } from './fileChanges'
import type { Change } from './recovery'

const metadata = 'i18n-studio.metadata.json'
function entries(files: { path: string; content: string }[]) {
  const result = new Map<string, string>()
  function collect(prefix: string, value: unknown) {
    if (!record(value)) throw Error('Expected catalog object')
    for (const [key, child] of Object.entries(value)) {
      const path = prefix + key
      if (!key || key.includes('.') || result.has(path)) throw Error('Invalid catalog key')
      if (typeof child === 'string') result.set(path, child)
      else collect(path + '.', child)
    }
  }
  for (const file of files) {
    const feature = /^(?:src\/)?features\/([^/]+)\//.exec(file.path)?.[1]
    collect(feature ? feature + '.' : '', JSON.parse(file.content))
  }
  return result
}
export function copyLanguage(
  root: string,
  project: { directory: string; featureCatalogs?: Record<string, string> },
  source: string,
  code: string,
  files: FileProposal[],
) {
  const features = Object.fromEntries(
    Object.entries(project.featureCatalogs ?? {}).map(([name, path]) => [name, join(root, path)]),
  )
  jsonCatalogs(join(root, project.directory), [source], features).list()
  const copies = files.map((file) => ({
    ...file,
    content: readFileSync(
      projectFile(root, posix.join(posix.dirname(file.path), source + '.json')),
      'utf8',
    ),
  }))
  const messages = entries(copies)
  if (messages.size) {
    const path = projectFile(root, metadata)
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (stat && (!stat.isFile() || stat.nlink !== 1 || stat.size > 950000))
      throw Error('Unsupported metadata')
    const before = stat ? readFileSync(path, 'utf8') : undefined
    copies.push({
      path: metadata,
      action: before === undefined ? 'Create' : 'Update',
      ...(before !== undefined ? { before } : {}),
      content: copiedReviews(before, code, messages),
    })
  }
  return copies
}

// Recovery may remove copied catalogs only together with the matching generated draft update.
export function validCopyUndo(changes: Change[]) {
  try {
    const request = changes.find((change) =>
      /^(?:src\/)?shared\/i18n\/request\.ts$/.test(change.path),
    )
    if (!request?.from || !request.to) return false
    const policy = (text: string) =>
      JSON.parse(/const policy = (\{[\s\S]*?\n\}) as const/.exec(text)?.[1] ?? '{}')
    const after = policy(request.from)
    if (!after.lifecycle?.drafts?.length) return false
    const previous: string[] = policy(request.to).lifecycle?.drafts ?? []
    const added: string[] = after.lifecycle.drafts.filter(
      (code: string) => !previous.includes(code),
    )
    const code = added[0]
    if (added.length !== 1 || !code || !/^[a-zA-Z0-9-]+$/.test(code)) return false
    const expected = catalogFiles(posix.dirname(request.path), {
      locales: [code],
      features: after.features,
    })
    const files = changes
      .filter((row) => row.path.endsWith('.json') && row.path !== metadata)
      .reverse()
    if (
      files.length !== expected.length ||
      files.some((row, index) => row.to !== undefined || row.path !== expected[index]?.path)
    )
      return false
    const messages = entries(files.map((row) => ({ path: row.path, content: row.from! })))
    const review = changes.find((row) => row.path === metadata)
    if (changes.filter((row) => row.path === metadata).length > 1) return false
    return messages.size
      ? !!review && review.from === copiedReviews(review.to, code, messages)
      : !review
  } catch {
    return false
  }
}

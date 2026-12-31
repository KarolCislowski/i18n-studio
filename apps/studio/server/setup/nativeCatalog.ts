import { randomUUID } from 'node:crypto'
import { readFileSync, lstatSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { CatalogError, stringLeaves } from '@i18n-studio/adapter-json'
import { analyzeStack } from './analyze'
import { projectFile, commit } from './fileChanges'
import { discoverResources } from './i18nextResources'

const limit = 2 * 1024 * 1024
function tokens(value: string) {
  const pattern = /\{\{[^{}]+\}\}/g
  if (/\{\{|\}\}/.test(value.replace(pattern, '')))
    throw new CatalogError('Check the interpolation braces.')
  return (value.match(pattern) ?? []).sort()
}
function patch(text: string, edits: unknown) {
  if (!Array.isArray(edits) || !edits.length) throw Error('Missing edits')
  const entries = stringLeaves(text)
  const replacements = new Map<number, string>()
  for (const edit of edits) {
    const index = edit?.index
    const entry = entries[index]
    if (
      !Number.isInteger(index) ||
      !entry ||
      replacements.has(index) ||
      typeof edit.value !== 'string'
    )
      throw Error('Invalid edit')
    if (!isDeepStrictEqual(tokens(entry.value), tokens(edit.value)))
      throw new CatalogError('Keep all interpolation placeholders exactly as written.')
    replacements.set(index, JSON.stringify(edit.value))
  }
  let start = 0
  let result = ''
  entries.forEach(({ offset, length }, index) => {
    if (!replacements.has(index)) return
    result += text.slice(start, offset) + replacements.get(index)
    start = offset + length
  })
  result += text.slice(start)
  if (Buffer.byteLength(result) > limit) throw new CatalogError('Resource exceeds 2 MiB.')
  return result
}

export function nativeCatalog(root: string) {
  let review: { mapping: string; inventory: ReturnType<typeof discoverResources> } | undefined
  let active: { path: string; text: string; revision: string; previous?: string } | undefined
  function eligible() {
    const stack = analyzeStack(root)
    return (
      stack.framework === 'react' && stack.workspaceRole !== 'root' && stack.i18next === 'paired'
    )
  }
  function select(path: string, text: string, previous?: string) {
    const entries = stringLeaves(text).map(({ segments, value }) => ({ segments, value }))
    const revision = randomUUID()
    active = { revision, path, text, ...(previous !== undefined ? { previous } : {}) }
    return { path, revision, entries, canUndo: previous !== undefined }
  }
  return {
    preview() {
      active = undefined
      review = undefined
      const inventory = discoverResources(root)
      if (eligible()) review = { inventory, mapping: randomUUID() }
      return { ...inventory, mapping: review?.mapping ?? null }
    },
    resource(input: unknown) {
      if (!review || !eligible() || !isDeepStrictEqual(review.inventory, discoverResources(root)))
        throw new CatalogError('Resource mapping changed. Check existing setup again.')
      if (!input || typeof input !== 'object' || !('action' in input))
        throw Error('Invalid request')
      if (input.action === 'open') {
        if (!('mapping' in input) || input.mapping !== review.mapping || !('path' in input))
          throw Error('Invalid mapping')
        const path = input.path
        if (
          typeof path !== 'string' ||
          review.inventory.files.filter((file) => file.path === path).length !== 1 ||
          /(^|\/)(package(-lock)?|tsconfig(\.[^/]+)?|jsconfig)\.json$/i.test(path)
        )
          throw new CatalogError('Choose a unique translation resource.')
        const file = projectFile(root, path)
        const info = lstatSync(file)
        if (!info.isFile() || info.nlink !== 1 || info.size > limit) throw Error('Invalid file')
        return select(path, readFileSync(file, 'utf8'))
      }
      if (!active || !('revision' in input) || input.revision !== active.revision)
        throw new CatalogError('Reopen the resource before editing.')
      const { path, text, previous } = active
      const next =
        input.action === 'save' && 'edits' in input
          ? patch(text, input.edits)
          : input.action === 'undo'
            ? previous
            : undefined
      if (next === undefined || next === text) throw Error('No changes')
      try {
        commit(root, [{ path, from: text, to: next }])
      } catch {
        throw new CatalogError(
          'Cannot write this resource. Check for changes on disk and reopen the file.',
        )
      }
      return select(path, next, input.action === 'save' ? text : undefined)
    },
  }
}

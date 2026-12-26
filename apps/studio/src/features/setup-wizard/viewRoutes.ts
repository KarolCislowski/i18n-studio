import type { RouteInventory } from '../../../server/integrations/contracts'
import { validSegment } from './urlPath'

type Parameter = { name: string; multiple: boolean; optional: boolean }
type Segment = string | Parameter
export type ViewPage = { pattern: string; segments: Segment[]; parameters: Parameter[] }

function segment(value: string): Segment | undefined {
  if (validSegment(value) && !value.startsWith('_')) return value
  const optional = value.startsWith('[[...') && value.endsWith(']]')
  const multiple = optional || value.startsWith('[...')
  if (!value.startsWith('[') || !value.endsWith(']')) return
  const name = value.slice(optional ? 5 : multiple ? 4 : 1, optional ? -2 : -1)
  if (validSegment(name) && !name.startsWith('.')) return { name, multiple, optional }
}

export function discoverPages({ app, files }: RouteInventory) {
  const pages = new Map<string, ViewPage>()
  if (!app) return []
  for (const file of files) {
    if (!file.startsWith(app + '/') || !/\/page\.[jt]sx?$/.test(file)) continue
    const parts = file
      .slice(app.length + 1)
      .split('/')
      .slice(0, -1)
      .filter((part) => !/^\([^()]+\)$/.test(part))
    const segments = parts.map(segment)
    if (!segments.every((part): part is Segment => part !== undefined)) continue
    if (segments.slice(0, -1).some((part) => typeof part !== 'string' && part.multiple)) continue
    const pattern = '/' + parts.join('/')
    const parameters = segments.filter((part) => typeof part !== 'string')
    pages.set(pattern, { pattern, segments, parameters })
  }
  return [...pages.values()].sort((a, b) =>
    a.pattern < b.pattern ? -1 : a.pattern > b.pattern ? 1 : 0,
  )
}

export function resolvePage(page: ViewPage, values: readonly string[]) {
  const parts: string[] = []
  let index = 0
  for (const token of page.segments) {
    if (typeof token === 'string') {
      parts.push(token)
      continue
    }
    const value = values[index++] ?? ''
    if (!value && token.optional) continue
    const items = token.multiple ? value.split('/') : [value]
    if (!items.every(validSegment)) return
    parts.push(...items)
  }
  return '/' + parts.join('/')
}

function matches(page: ViewPage, parts: string[]) {
  for (const [index, token] of page.segments.entries()) {
    if (typeof token === 'string') {
      if (parts[index] !== token) return false
    } else if (token.multiple) return token.optional || index < parts.length
    else if (index >= parts.length) return false
  }
  return parts.length === page.segments.length
}

export function verifyViewPages(inventory: RouteInventory, paths: readonly string[]) {
  const pages = discoverPages(inventory)
  const fixed = new Set(pages.filter((page) => !page.parameters.length).map((page) => page.pattern))
  const dynamic = pages.filter((page) => page.parameters.length)
  for (const path of paths) {
    if (fixed.has(path)) continue
    const parts = path.split('/').filter(Boolean)
    if (!dynamic.some((page) => matches(page, parts)))
      throw Error('View no longer matches an App Router page.')
  }
}

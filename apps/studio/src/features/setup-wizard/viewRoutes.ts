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

export function reactPage(pattern: string): ViewPage | undefined {
  if (!pattern.startsWith('/') || pattern.length > 2048) return
  const segments: Segment[] = []
  const parameters: Parameter[] = []
  const parts = pattern === '/' ? [] : pattern.slice(1).split('/')
  for (const [index, part] of parts.entries()) {
    if (validSegment(part)) {
      segments.push(part)
      continue
    }
    const multiple = part === '*' && index === parts.length - 1
    if (!multiple && !/^:[a-zA-Z0-9_-]+[?]?$/.test(part)) return
    const optional = multiple || part.endsWith('?')
    const name = multiple ? '*' : part.slice(1, optional ? -1 : undefined)
    const parameter = { name, multiple, optional }
    parameters.push(parameter)
    segments.push(parameter)
  }
  return { pattern, segments, parameters }
}

export function discoverPages({ app, files, reactPatterns }: RouteInventory) {
  if (reactPatterns) return reactPatterns.map(reactPage).filter((page) => page !== undefined)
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
  let positions = new Set([0])
  for (const token of page.segments) {
    const next = new Set<number>()
    for (const index of positions) {
      if (typeof token === 'string') {
        if (parts[index] === token) next.add(index + 1)
      } else {
        if (token.multiple) return token.optional || index < parts.length
        if (token.optional) next.add(index)
        if (index < parts.length) next.add(index + 1)
      }
    }
    positions = next
  }
  return positions.has(parts.length)
}

export function verifyViewPages(inventory: RouteInventory, paths: readonly string[]) {
  const pages = discoverPages(inventory)
  const fixed = new Set(pages.filter((page) => !page.parameters.length).map((page) => page.pattern))
  const dynamic = pages.filter((page) => page.parameters.length)
  for (const path of paths) {
    if (
      inventory.reactPatterns &&
      path !== '/' &&
      (!path.startsWith('/') || !path.slice(1).split('/').every(validSegment))
    )
      throw Error('Invalid React view path.')
    if (fixed.has(path)) continue
    const parts = path.split('/').filter(Boolean)
    if (!dynamic.some((page) => matches(page, parts)))
      throw Error(
        inventory.reactPatterns
          ? 'View no longer matches a React route.'
          : 'View no longer matches an App Router page.',
      )
  }
}

export function viewName(source: string) {
  return source === '/'
    ? 'Home'
    : source
        .slice(1)
        .split('/')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1).replaceAll('-', ' '))
        .join(' / ')
}

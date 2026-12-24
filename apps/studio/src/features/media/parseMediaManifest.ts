import { validMarket, validSource } from './resolveMedia'
import { parseTree, type Node, type ParseError } from 'jsonc-parser'
import { localeCode } from '../../shared/localeCode'
import type { MediaAccessibility, MediaEntry, MediaManifest, MediaSources } from './resolveMedia'

function fields(node: Node, context: string) {
  if (node.type !== 'object') throw Error('Expected a media object at ' + context + '.')
  const result = new Map<string, Node>()
  for (const property of node.children ?? []) {
    const key: unknown = property.children?.[0]?.value
    const value = property.children?.[1]
    if (typeof key !== 'string' || !value || result.has(key))
      throw Error('Invalid or duplicate media field at ' + context + '.')
    result.set(key, value)
  }
  return result
}

function source(node: Node, context: string): string {
  const value: unknown = node.value
  if (!validSource(value)) throw Error('Invalid media source at ' + context + '.')
  return value
}

function parseEntry(key: string, node: Node): MediaEntry {
  const entry = fields(node, key)
  const type: unknown = entry.get('type')?.value
  if (
    type !== 'image' &&
    type !== 'video' &&
    type !== 'audio' &&
    type !== 'document' &&
    type !== 'subtitles'
  )
    throw Error('Unsupported media type at ' + key + '.')
  const metadata = entry.get('accessibility')
  entry.delete('accessibility')
  const extra = metadata ? { accessibility: bindings(metadata, type, key) } : {}
  entry.delete('type')
  const overrides = entry.get('markets')
  const required = entry.get('marketRequired')
  if (!overrides) return { type, ...extra, ...parseSources(entry, key) }
  const markets: Record<string, MediaSources> = {}
  for (const [id, value] of fields(overrides, key)) {
    if (!validMarket(id)) throw Error('Invalid media market at ' + key + '.')
    const path = key + ' (' + id + ')'
    markets[id] = parseSources(fields(value, path), path)
  }
  if (!Object.keys(markets).length || (required && required.type !== 'boolean'))
    throw Error('Invalid market settings at ' + key + '.')
  entry.delete('markets')
  entry.delete('marketRequired')
  if (!entry.size && required?.value === true)
    return { type, ...extra, markets, marketRequired: true }
  return {
    type,
    ...extra,
    ...parseSources(entry, key),
    markets,
    ...(required && { marketRequired: required.value === true }),
  }
}

function parseSources(entry: Map<string, Node>, key: string): MediaSources {
  const shared = entry.get('shared')
  const variants = entry.get('variants')
  if (entry.size === 1 && shared) return { shared: source(shared, key) }
  if (entry.size !== 1 || !variants)
    throw Error('Expected either shared or variants at ' + key + '.')
  const locales = fields(variants, key)
  if (!locales.size) throw Error('Empty media variants at ' + key + '.')
  const values: Record<string, string> = {}
  for (const [locale, variant] of locales) {
    if (localeCode(locale) !== locale) throw Error('Invalid media locale at ' + key + '.')
    values[locale] = source(variant, key + ' (' + locale + ')')
  }
  return { variants: values }
}

export function parseMediaManifest(text: string): MediaManifest {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { disallowComments: true })
  if (!root || errors.length) throw Error('Invalid media manifest JSON.')
  const manifest: Record<string, MediaEntry> = {}
  for (const [key, value] of fields(root, 'manifest')) {
    if (
      key
        .split('.')
        .some(
          (segment) =>
            !/^[\p{L}\p{N}_-]+$/u.test(segment) ||
            ['__proto__', 'constructor', 'prototype'].includes(segment),
        )
    )
      throw Error('Invalid media key.')
    manifest[key] = parseEntry(key, value)
  }
  for (const [key, { accessibility: links }] of Object.entries(manifest)) {
    if (!links) continue
    for (const [field, type] of [
      ['poster', 'image'],
      ['captions', 'subtitles'],
      ['transcript', 'document'],
    ] as const) {
      const target = links[field]
      if (!target) continue
      const linked = manifest[target]
      if (linked?.type !== type) throw Error('Choose a valid ' + field + ' key for ' + key + '.')
      if (
        field === 'captions' &&
        mediaSources(linked).some(
          (group) => !group.variants || !Object.values(group.variants).every(isVtt),
        )
      )
        throw Error('Choose localized WebVTT captions for ' + key + '.')
    }
  }
  return manifest
}

export function isVtt(source: string) {
  return /\.vtt$/i.test(source.split(/[?#]/, 1)[0] ?? '')
}
function bindings(node: Node, type: MediaEntry['type'], key: string) {
  const data = fields(node, key)
  const result: MediaAccessibility = {}
  function invalid(): never {
    throw Error('Invalid accessibility settings for ' + key + '.')
  }
  if (!data.size) invalid()
  for (const [field, child] of data) {
    const value: unknown = child.value
    if (type === 'image' && field === 'decorative' && value === true && data.size === 1) {
      result.decorative = true
      continue
    }
    if (typeof value !== 'string' || !value.trim() || value.trim() !== value) invalid()
    if (type === 'image' && field === 'altKey') result.altKey = value
    else if (type === 'video' && field === 'poster') result.poster = value
    else if (
      (type === 'video' || type === 'audio') &&
      (field === 'labelKey' || field === 'captions' || field === 'transcript')
    )
      result[field] = value
    else invalid()
  }
  return result
}

export function mediaSources(entry: MediaEntry): MediaSources[] {
  const markets = Object.values(entry.markets ?? {})
  return entry.shared !== undefined || entry.variants !== undefined ? [entry, ...markets] : markets
}

export function mediaUrls(entry: MediaEntry) {
  return mediaSources(entry).flatMap((group) =>
    group.shared !== undefined ? [group.shared] : Object.values(group.variants),
  )
}

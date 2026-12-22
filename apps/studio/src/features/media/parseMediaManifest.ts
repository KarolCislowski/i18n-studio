import { parseTree, type Node, type ParseError } from 'jsonc-parser'
import { localeCode } from '../../shared/localeCode'
import type { MediaEntry, MediaManifest } from './resolveMedia'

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

function validSource(value: string) {
  if (/[\s\\\p{Cc}]/u.test(value)) return false
  if (/^https:\/\//i.test(value)) {
    const authority = value.slice('https://'.length).split(/[/?#]/, 1)[0]
    return Boolean(authority && !authority.includes('@') && URL.canParse(value))
  }
  if (!value.startsWith('/')) return false
  const path = value.split(/[?#]/, 1)[0]
  if (!path) return false
  try {
    return path
      .slice(1)
      .split('/')
      .every((segment) => {
        const decoded = decodeURIComponent(segment)
        return (
          decoded !== '' &&
          decoded !== '.' &&
          decoded !== '..' &&
          !/[/\\\p{Cc}]|%[0-9a-f]{2}/iu.test(decoded)
        )
      })
  } catch {
    return false
  }
}

function source(node: Node, context: string): string {
  const value: unknown = node.value
  if (typeof value !== 'string' || !validSource(value))
    throw Error('Invalid media source at ' + context + '.')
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
  const shared = entry.get('shared')
  const variants = entry.get('variants')
  if (entry.size === 2 && shared) return { type, shared: source(shared, key) }
  if (entry.size !== 2 || !variants)
    throw Error('Expected either shared or variants at ' + key + '.')
  const locales = fields(variants, key)
  if (!locales.size) throw Error('Empty media variants at ' + key + '.')
  const values: Record<string, string> = {}
  for (const [locale, variant] of locales) {
    if (localeCode(locale) !== locale) throw Error('Invalid media locale at ' + key + '.')
    values[locale] = source(variant, key + ' (' + locale + ')')
  }
  return { type, variants: values }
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
  return manifest
}

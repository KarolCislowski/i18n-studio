import { readInterpolation } from '@i18n-studio/core'
import type { SourceLocation } from '../../shared/candidate'
import type { CatalogRow } from '../../shared/catalog'

function words(value: string) {
  return (
    value
      .normalize('NFKC')
      .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
      .match(/\p{L}[\p{L}\p{M}\d]*/gu)
      ?.slice(0, 5)
      .map((part) => part.toLowerCase()) ?? []
  )
}

function segment(value: string, separator = '') {
  return words(value)
    .map((part, i) => (!separator && i ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(separator)
}

function compatible(key: string, namespaces: readonly string[]) {
  return (
    !namespaces.length || namespaces.filter((ns) => !ns || key.startsWith(ns + '.')).length === 1
  )
}

function prefixes(path: string, view: string | undefined) {
  const parts = path.replace(/\.[jt]sx?$/, '').split('/')
  const file = parts.pop()!
  const app = parts.lastIndexOf('app')
  const feature = parts.lastIndexOf('features')
  const folders = parts.slice(app + 1).filter((part) => !/^[(\[@]/.test(part))
  const page = app >= 0 && file === 'page'
  const component = segment(['page', 'index', 'layout'].includes(file) ? '' : file)
  const area = feature >= 0 ? segment(parts[feature + 1] ?? '') : ''
  const route = page
    ? folders
        .map((part) => segment(part))
        .filter(Boolean)
        .join('.') || 'home'
    : ''
  const candidates = []
  if (component) candidates.push('ui.' + component)
  if (area) candidates.push('views.' + area)
  if (route) candidates.push('views.' + route)
  if (view && segment(view)) candidates.push('views.' + segment(view))
  return candidates.length ? candidates : ['ui.common']
}

function convention(keys: string[], prefix: string) {
  const counts = new Map<string, number>()
  for (const key of keys) {
    if (!key.startsWith(prefix + '.')) continue
    const leaf = key.slice(prefix.length + 1)
    if (leaf.includes('.')) continue
    const style = leaf.includes('-')
      ? '-'
      : leaf.includes('_')
        ? '_'
        : /[A-Z]/.test(leaf)
          ? ''
          : undefined
    if (style !== undefined) counts.set(style, (counts.get(style) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

export function keyIdeas(
  location: SourceLocation,
  text: string,
  view: string | undefined,
  rows: CatalogRow[],
) {
  const name = location.binding?.origin?.name
  const label =
    name && /^[a-z][a-zA-Z0-9]+$/.test(name)
      ? name.replace(/(Label|Text)$/, '')
      : (location.binding?.parts.join(' ') ?? text)
  const namespaces = location.namespaces ?? []
  const options =
    namespaces.length && !namespaces.includes('') ? namespaces : prefixes(location.path, view)
  const keys = rows.map((row) => row.key)
  const ideas: string[] = []
  for (const prefix of new Set(options)) {
    const leaf = segment(label, convention(keys, prefix))
    const key = prefix + '.' + leaf
    const parts = key.split('.')
    if (
      key.length > 512 ||
      parts.length > 32 ||
      parts.some((part) => !part.trim() || ['__proto__', 'constructor', 'prototype'].includes(part))
    )
      continue
    if (
      !compatible(key, namespaces) ||
      keys.some(
        (existing) =>
          existing === key || existing.startsWith(key + '.') || key.startsWith(existing + '.'),
      )
    )
      continue
    ideas.push(key)
    if (ideas.length === 2) break
  }
  return ideas
}

export function exactKeys(
  rows: CatalogRow[],
  drafts: CatalogRow['values'],
  locale: string,
  visible: string[],
  namespaces: string[],
) {
  const text = drafts[locale]
  if (!text?.trim()) return []
  const onScreen = new Set(visible)
  const filled = Object.entries(drafts).filter(([, value]) => value.trim())
  return rows
    .filter(
      ({ key, values }) =>
        values[locale] === text &&
        compatible(key, namespaces) &&
        filled.every(([code, value]) => values[code] === value) &&
        Object.values(values).every(
          (value) => value.trim() && readInterpolation(value)?.variables.length === 0,
        ),
    )
    .sort((a, b) => Number(onScreen.has(b.key)) - Number(onScreen.has(a.key)))
    .slice(0, 3)
}

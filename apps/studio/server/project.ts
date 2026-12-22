import { createHash } from 'node:crypto'
import { fallbackPolicy } from './setup/fallbackPolicy'
import { validateFeatureCatalogs } from '@i18n-studio/adapter-json'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { ClientConfig, StudioView } from 'dev-i18n-studio'

function record(input: unknown): input is Record<string, unknown> {
  return !!input && typeof input === 'object' && !Array.isArray(input)
}
function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}
function inside(root: string, directory: string) {
  const path = relative(root, directory)
  return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)
}
export function resolveProject(root: string, input: unknown) {
  if (!record(input)) throw new Error('Expected a default export in i18n-studio.config.ts.')
  const { appOrigin, studioPort = 4400, messages, languages, views, groups } = input
  if (
    !text(appOrigin) ||
    !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(appOrigin) ||
    new URL(appOrigin).port === '0' ||
    new URL(appOrigin).origin !== appOrigin
  )
    throw new Error('appOrigin must be a local HTTP origin with an explicit port.')
  if (
    typeof studioPort !== 'number' ||
    !Number.isInteger(studioPort) ||
    studioPort < 1 ||
    studioPort > 65535 ||
    studioPort === Number(new URL(appOrigin).port)
  )
    throw new Error('Choose a valid studioPort distinct from the application port.')
  if (!text(messages) || isAbsolute(messages) || !inside(root, resolve(root, messages)))
    throw new Error('messages must name a directory inside the project.')
  const features = input.featureCatalogs === undefined ? {} : input.featureCatalogs
  if (!record(features)) throw Error('Expected catalog directories by feature namespace.')
  const featureCatalogs = Object.fromEntries(
    Object.entries(features).map(([name, path]) => {
      if (!text(path) || isAbsolute(path) || !inside(root, resolve(root, path)))
        throw Error('Expected a feature catalog directory inside the project.')
      return [name, resolve(root, path)] as const
    }),
  )
  validateFeatureCatalogs(resolve(root, messages), featureCatalogs)
  if (!record(languages) || !Object.keys(languages).length)
    throw new Error('Configure at least one language.')
  const labels: Record<string, string> = {}
  for (const [code, label] of Object.entries(languages)) {
    if (!/^[a-zA-Z][\w-]*$/.test(code) || code === 'profile' || !text(label))
      throw new Error('Invalid language code or label.')
    labels[code] = label
  }
  if (!Array.isArray(views) || !views.length) throw new Error('Configure at least one view.')
  function parseView(view: unknown): StudioView {
    if (
      !record(view) ||
      !text(view.name) ||
      !text(view.path) ||
      !view.path.startsWith('/') ||
      view.path.startsWith('//') ||
      view.path.includes('\\') ||
      new URL(view.path, String(appOrigin)).origin !== appOrigin
    )
      throw new Error('Each view needs a name and a local path.')
    return { name: view.name, path: view.path }
  }
  const routes: [StudioView, ...StudioView[]] = [
    parseView(views[0]),
    ...views.slice(1).map(parseView),
  ]
  if (new Set(routes.map((view) => view.path)).size !== routes.length)
    throw new Error('View paths must be unique.')
  if (!record(groups)) throw new Error('Expected namespace groups.')
  const namespaces: Record<string, string[]> = {}
  for (const [name, values] of Object.entries(groups)) {
    if (!text(name) || !Array.isArray(values) || !values.every(text))
      throw new Error('Invalid namespace group.')
    namespaces[name] = values
  }
  const client: ClientConfig = { appOrigin, languages: labels, views: routes, groups: namespaces }
  if (input.fallbacks !== undefined)
    client.fallbacks = fallbackPolicy(input.fallbacks, Object.keys(labels))
  if (input.richTextTags !== undefined) {
    if (!record(input.richTextTags)) throw new Error('Expected rich text tag lists by key.')
    client.richTextTags = {}
    for (const [key, tags] of Object.entries(input.richTextTags)) {
      if (
        !text(key) ||
        key === '__proto__' ||
        !Array.isArray(tags) ||
        !tags.every((tag) => typeof tag === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(tag))
      )
        throw new Error('Invalid rich text tag list.')
      client.richTextTags[key] = tags
    }
  }
  return {
    client,
    directory: resolve(root, messages),
    featureCatalogs,
    origin: 'http://' + new URL(appOrigin).hostname + ':' + studioPort,
    studioPort,
  }
}

export async function loadProject(root: string) {
  const config = await import(
    /* @vite-ignore */ pathToFileURL(resolve(root, 'i18n-studio.config.ts')).href
  )
  const project = resolveProject(root, config.default)
  for (const path of [project.directory, ...Object.values(project.featureCatalogs)])
    if (!inside(realpathSync(root), realpathSync(path)))
      throw new Error('Catalog directory is outside the project.')
  return project
}

export function projectHtml(
  html: string,
  client: ClientConfig,
  id: 'studio-project' | 'catalog-project' = 'studio-project',
  directory?: string,
) {
  function digest(value: string) {
    return createHash('sha256').update(value).digest('hex')
  }
  const activity = directory
    ? { scope: digest(resolve(directory)), views: client.views.map(({ path }) => digest(path)) }
    : undefined
  const json = JSON.stringify({
    ...client,
    activity,
    nodeVersion: process.versions.node,
  }).replaceAll('<', '\\u003c')
  return html.replace(
    '</head>',
    () => '<script id="' + id + '" type="application/json">' + json + '</script></head>',
  )
}

export function parseCommand(args: string[]) {
  const [command, separator, executable, ...rest] = args
  if (command !== 'dev' || separator !== '--' || !executable)
    throw new Error('Usage: dev-i18n-studio dev -- next dev')
  return [executable, ...rest] as const
}

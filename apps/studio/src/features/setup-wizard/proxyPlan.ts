import type { routePlan } from './routePlan'
import type { UrlPolicy } from './urlPath'
import type { RouteInventory } from '../../../server/integrations/contracts'
const excluded = ['api', 'webhook', 'webhooks', 'assets', '_next', '.well-known']
export function excludedPath(parts: string[]) {
  return excluded.includes(parts[0] ?? '') || /\.[^/.[\]]+$/.test(parts.at(-1) ?? '')
}
export function proxyPlan(inventory: RouteInventory) {
  const files = inventory.routingFiles ?? []
  return {
    mode: files.length > 1 ? 'review' : files.length ? 'compose' : 'create',
    files,
    entry: files[0] ?? (inventory.app === 'src/app' ? 'src/proxy.ts' : 'proxy.ts'),
    methods: ['GET', 'HEAD'],
    excluded,
    publicAssets: inventory.publicAssets ?? [],
    skipFileExtensions: true,
    preserveExistingResponses: true,
    preserveQuery: true,
    pagesOnly: true,
  } as const
}

type Routes = ReturnType<typeof routePlan>
type RequestSample = { path: string; locale: string; method: string; handled: boolean }
function match(template: string, parts: string[]) {
  const tokens = template.split('/').filter(Boolean)
  const params = new Map<string, string[]>()
  for (const [index, token] of tokens.entries()) {
    const value = parts[index]
    if (token.startsWith('[[...') || token.startsWith('[...')) {
      if (!value && !token.startsWith('[[')) return
      params.set(token, parts.slice(index))
      return params
    }
    if (!value) return
    if (token.startsWith('[')) params.set(token, [value])
    else if (token !== value) return
  }
  return tokens.length === parts.length ? params : undefined
}

function requestPath(path: string) {
  const index = path.indexOf('?')
  const pathname = index < 0 ? path : path.slice(0, index)
  if (!pathname.startsWith('/') || pathname.includes('//') || path.includes('#')) return
  try {
    const parts = pathname
      .split('/')
      .filter(Boolean)
      .map((part) => decodeURIComponent(part))
    if (parts.some((part) => part === '.' || part === '..' || /[\\/\u0000-\u001f]/.test(part)))
      return
    return { parts, query: index < 0 ? '' : path.slice(index) }
  } catch {
    return
  }
}

export function previewRequest(
  proxy: ReturnType<typeof proxyPlan>,
  routes: Routes,
  policy: UrlPolicy & { locales: readonly string[] },
  sample: RequestSample,
) {
  const skip = { action: 'skip' } as const
  const review = { action: 'review' } as const
  if (proxy.mode === 'review') return review
  if (proxy.mode === 'compose' && sample.handled) return { action: 'preserve' } as const
  const request = requestPath(sample.path)
  if (!request || !proxy.methods.some((method) => method === sample.method)) return skip
  const { parts, query } = request
  const base = policy.basePath?.split('/').filter(Boolean) ?? []
  if (!base.every((segment, i) => parts[i] === segment)) return skip
  const local = parts.slice(base.length)
  if (excludedPath(local) || proxy.publicAssets.includes('/' + local.join('/'))) return skip
  const host = policy.prefix === 'domain' ? 'https://' + policy.domains?.[sample.locale] : ''
  const candidates = routes.filter((row) => row.action === 'prefix')
  for (const row of routes) {
    if (row.action === 'keep' && match(row.current, parts)) return skip
    if (row.action === 'review' && match(row.current, parts)) return review
  }
  for (const row of candidates) {
    for (const locale of policy.locales) {
      if (host && locale !== sample.locale) continue
      const address =
        row.targets?.[locale] ??
        (locale === policy.defaultLocale
          ? row.defaultTarget
          : row.target?.replace('[locale]', locale))
      if (address && match(address.slice(host.length), parts))
        return { action: 'serve', locale } as const
    }
    if (row.redirectWarning && match(row.current, parts)) return review
    for (const rule of row.redirects) {
      if (host && !rule.from.startsWith(host + '/')) continue
      const params = match(rule.from.slice(host.length), parts)
      if (!params) continue
      const target = rule.status === 307 ? rule.byLocale[sample.locale] : rule.to
      if (!target) return review
      const rendered = target
        .slice(host.length)
        .split('/')
        .filter(Boolean)
        .flatMap((part) => params.get(part) ?? [part])
      if (rendered.length === parts.length && rendered.every((part, i) => part === parts[i]))
        return review
      return {
        action: 'redirect',
        status: rule.status,
        to: host + '/' + rendered.map((part) => encodeURIComponent(part)).join('/') + query,
      } as const
    }
  }
  return skip
}

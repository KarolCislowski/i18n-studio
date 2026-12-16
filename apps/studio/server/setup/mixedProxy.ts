import { pageMatcher } from './urlTemplates'

export function mixedProxy(pages: string[], assets: string[]) {
  return `import { NextResponse, type NextRequest } from 'next/server'
import { policy } from './shared/i18n/routePolicy'
import { matchRoute } from './shared/i18n/routeRules'
import { resolveLanguage } from './shared/i18n/resolveLanguage'
import { mount, publicPath } from './shared/i18n/urlPath'

const pages: string[] = ${JSON.stringify(pages)}
const assets = new Set<string>(${JSON.stringify(assets)})

${pageMatcher}export default function proxy(request: NextRequest) {
  const headers = new Headers(request.headers)
  headers.delete('x-i18n-route')
  const next = () => NextResponse.next({request:{headers}})
  const { pathname, searchParams } = request.nextUrl
  const parts = pathname.split('/').filter(Boolean)
  const prefix = policy.locales.find(code => code === parts[0])
  const route = prefix ? parts.slice(1) : parts
  if (assets.has(pathname) || ['api','webhook','webhooks','_next','assets','.well-known'].includes(route[0] ?? '')) return next()
  if (!pages.some(pattern => matches(pattern,route))) return next()
  const path = '/' + route.join('/')
  let logical: string
  try {
    logical = '/' + route.map(part => {
      const decoded = decodeURIComponent(part)
      if (decoded.includes('/')) throw Error()
      return decoded
    }).join('/')
  } catch { return next() }
  const strategy = matchRoute(policy.routeRules,logical)?.strategy ?? policy.strategy
  if (prefix && strategy !== 'url') return next()
  const target = new URL(request.url)
  if (strategy === 'url' && ['GET','HEAD'].includes(request.method)) {
    const {locale} = resolveLanguage({...policy,strategy}, {
      prefix:prefix ?? '',
      cookie:request.cookies.get('NEXT_LOCALE')?.value ?? '',
      browser:request.headers.get('accept-language') ?? ''
    })
    target.pathname = publicPath(path,locale,policy)
    if (target.pathname !== mount(pathname,policy.basePath)) return NextResponse.redirect(target,prefix ? 308 : 307)
  }
  const query = new URLSearchParams(searchParams)
  query.delete('_rsc')
  headers.set('x-i18n-route', encodeURIComponent(JSON.stringify({logical,path,prefix,query:query.toString()})))
  if (!prefix) return next()
  target.pathname = mount(path,policy.basePath)
  return NextResponse.rewrite(target,{request:{headers}})
}
`
}

import { useState } from 'react'
import { previewRequest, type proxyPlan } from './proxyPlan'
import type { routePlan } from './routePlan'
import type { LanguagePolicy } from './resolveLanguage'
import type { UrlOptions } from './urlPath'

type Routes = ReturnType<typeof routePlan>
type Page = Extract<Routes[number], { action: 'prefix' }>

export function PagePublishing({ page, locale }: { page: Page; locale: string }) {
  const { seo, redirects, redirectWarning } = page
  return (
    <div className="page-publishing">
      <h3>Legacy redirects</h3>
      {redirectWarning ? (
        <p className="warning">{redirectWarning}</p>
      ) : redirects.length === 0 ? (
        <p>No redirect needed.</p>
      ) : (
        redirects.map((rule) => (
          <p key={rule.from}>
            <strong>{rule.status}</strong> <code>{rule.from}</code> →{' '}
            <code>{rule.status === 307 ? rule.byLocale[locale] : rule.to}</code>
            {rule.status === 307 && ' · Uses the visitor’s preferred language.'}
          </p>
        ))
      )}
      <h3>Search engine links</h3>
      {seo ? (
        <>
          <p>
            Canonical <code>{seo.canonical[locale]}</code>
          </p>
          <dl>
            {Object.entries(seo.hreflang).map(([code, url]) => (
              <div key={code}>
                <dt>hreflang · {code}</dt>
                <dd>
                  <code>{url}</code>
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p>Enter the site domain in Languages to see canonical and hreflang links.</p>
      )}
    </div>
  )
}

export function ProxyPreview({
  proxy,
  policy,
  routes,
  locale,
}: {
  proxy: ReturnType<typeof proxyPlan>
  policy: LanguagePolicy & UrlOptions
  routes: Routes
  locale: string
}) {
  const [path, setPath] = useState('')
  const [handled, setHandled] = useState(false)
  const result = path
    ? previewRequest(proxy, routes, policy, { path, locale, handled, method: 'GET' })
    : null
  return (
    <section className="proxy-preview">
      <h3>Proxy preview</h3>
      <p>
        {proxy.mode === 'review'
          ? 'Resolve competing routing files before migration.'
          : proxy.mode === 'compose'
            ? `Keep ${proxy.entry} first. Run language routing only when it passes the request through. Preserve its headers and cookies.`
            : `Use ${proxy.entry} for language routing.`}
      </p>
      <p>
        Test a GET request with the preview language. Only page requests using GET or HEAD qualify.
        Skip handlers, APIs, webhooks, assets, framework paths and file extensions. Existing code
        stays untouched.
      </p>
      <div className="fields">
        <label>
          Test request path
          <input
            placeholder={(policy.basePath ?? '') + '/projects/123'}
            value={path}
            onChange={(event) => setPath(event.target.value)}
          />
        </label>
        {proxy.mode === 'compose' && (
          <label>
            Existing proxy result
            <select
              value={handled ? 'handled' : 'continue'}
              onChange={(event) => setHandled(event.target.value === 'handled')}
            >
              <option value="continue">Continue</option>
              <option value="handled">Response, redirect or rewrite</option>
            </select>
          </label>
        )}
      </div>
      {result && (
        <output aria-label="Proxy decision">
          {result.action === 'preserve'
            ? 'Keep the existing response'
            : result.action === 'review'
              ? 'Review conflicting rules'
              : result.action === 'skip'
                ? 'Skip language routing'
                : result.action === 'serve'
                  ? 'Serve page · ' + result.locale
                  : result.status + ' → ' + result.to}
        </output>
      )}
    </section>
  )
}

import type { UrlDraft } from './urlDraft'
import { languageName } from './languages'

export default function UrlPreferences({
  draft,
  locales,
  onChange,
  detected,
}: {
  draft: UrlDraft
  locales: string[]
  onChange: (draft: UrlDraft) => void
  detected: string | undefined
}) {
  const { prefix, basePath, domains, segments } = draft
  function update(patch: Partial<UrlDraft>) {
    onChange({ ...draft, ...patch })
  }
  function edit(index: number, patch: Partial<UrlDraft['segments'][number]>) {
    update({ segments: segments.map((row, i) => (i === index ? { ...row, ...patch } : row)) })
  }
  return (
    <section className="dependency-review url-settings">
      <h2>Public addresses</h2>
      <div className="fields">
        <label>
          Prefix policy
          <select
            value={prefix}
            onChange={(event) => update({ prefix: event.target.value as UrlDraft['prefix'] })}
            aria-describedby="prefix-help"
          >
            <option value="always">Prefix every language</option>
            <option value="as-needed">Skip the default language</option>
            <option value="domain">One domain per language</option>
          </select>
        </label>
        <label>
          Base path
          <input
            placeholder="/store"
            value={basePath}
            onChange={(event) => update({ basePath: event.target.value })}
            aria-describedby="base-help"
          />
        </label>
      </div>
      {prefix !== 'domain' && (
        <label className="site-domain">
          Site domain
          <input
            placeholder="shop.example"
            value={draft.siteDomain ?? ''}
            onChange={(event) => update({ siteDomain: event.target.value })}
            aria-describedby="domain-info"
          />
          <small id="domain-info">
            Optional. Add the public hostname to preview absolute HTTPS links for search engines.
          </small>
        </label>
      )}
      <p id="prefix-help">
        {prefix === 'domain'
          ? 'Use a different HTTPS host for each language without a language prefix.'
          : prefix === 'always'
            ? 'A visit without a prefix uses the remembered language, browser preferences or the default.'
            : 'An address without a prefix always opens in the default language, even when the visitor prefers another language.'}
      </p>
      <p id="base-help">
        {detected
          ? 'Detected ' +
            detected +
            ' in your Next.js configuration. Confirm the value for this deployment.'
          : 'Enter the path where your app is mounted. Leave it empty for the site root.'}
      </p>
      {prefix === 'domain' && (
        <div className="fields">
          {locales.map((code) => (
            <label key={code}>
              {languageName(code)} ({code})
              <input
                aria-label={'Domain for ' + code}
                placeholder={'shop.' + code}
                value={domains[code] ?? ''}
                onChange={(event) =>
                  update({ domains: { ...domains, [code]: event.target.value } })
                }
              />
            </label>
          ))}
        </div>
      )}
      <h3>Translate URL segments</h3>
      <p>
        Replace a whole segment wherever it appears in page paths. Leave a translation blank to keep
        the original. Parameters and route handlers stay unchanged.
      </p>
      {segments.map(({ source, values }, i) => (
        <fieldset key={i}>
          <legend>Segment {i + 1}</legend>
          <div className="fields">
            <label>
              Original segment
              <input
                value={source}
                placeholder="projects"
                onChange={(event) => edit(i, { source: event.target.value })}
              />
            </label>
            {locales.map((code) => (
              <label key={code}>
                {languageName(code)} ({code})
                <input
                  aria-label={'Segment for ' + code}
                  value={values[code] ?? ''}
                  placeholder={source}
                  onChange={(event) =>
                    edit(i, { values: { ...values, [code]: event.target.value } })
                  }
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => update({ segments: segments.filter((_, index) => index !== i) })}
          >
            Remove segment
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => update({ segments: [...segments, { source: '', values: {} }] })}
      >
        Add segment
      </button>
    </section>
  )
}

import { strategies, type Strategy } from './strategies'
import { Download } from 'lucide-react'

type Plan = { sourceLocale: string; defaultLocale: string; locales: string[]; strategy: Strategy }
export default function Review({ plan }: { plan: Plan }) {
  const strategy = strategies.find((item) => item.id === plan.strategy)
  function download() {
    const data = JSON.stringify({ version: 1, ...plan }, null, 2) + '\n'
    const href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = href
    link.download = 'i18n-plan.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  return (
    <>
      <p>
        This draft records your choices. Download it for review before integrating translations into
        your project.
      </p>
      <dl className="review">
        <div>
          <dt>Source language</dt>
          <dd>{plan.sourceLocale}</dd>
        </div>
        <div>
          <dt>Default language</dt>
          <dd>{plan.defaultLocale}</dd>
        </div>
        <div>
          <dt>Supported languages</dt>
          <dd>{plan.locales.join(', ')}</dd>
        </div>
        <div>
          <dt>Language selection</dt>
          <dd>{strategy?.title}</dd>
        </div>
      </dl>
      <h2>Example addresses</h2>
      <div className="examples">
        {plan.locales.map((locale) => (
          <div key={locale}>
            <strong>{locale}</strong>
            <code>{strategy?.example.replace('{locale}', locale)}</code>
          </div>
        ))}
      </div>
      <p>
        {strategy?.detail}{' '}
        {plan.strategy === 'profile' && 'You will need to connect your server-side profile lookup.'}
      </p>
      <button className="primary" type="button" onClick={download}>
        <Download /> Download plan
      </button>
    </>
  )
}

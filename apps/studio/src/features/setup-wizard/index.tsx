import { useState, useEffect, useRef } from 'react'
import { Languages, ArrowRight, ArrowLeft, Check, ShieldCheck } from 'lucide-react'
import type { ProjectReport } from '../../../server/setup/analyze'
import ProjectSummary from './ProjectSummary'
import Preferences from './Preferences'
import Review from './Review'
import { parseLanguages } from './languages'
import type { Strategy } from './strategies'
import './setup.css'

const steps = ['Project', 'Languages', 'Review'] as const
export default function SetupWizard({ report }: { report: ProjectReport }) {
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step])
  const [source, setSource] = useState('en')
  const [extra, setExtra] = useState('')
  const [preferred, setPreferred] = useState('')
  const [strategy, setStrategy] = useState<Strategy>('browser')
  const [submitted, setSubmitted] = useState(false)
  const { locales, invalid } = parseLanguages(source, extra)
  const defaultLocale = locales.includes(preferred) ? preferred : (locales[0] ?? '')
  const plan = { sourceLocale: locales[0] ?? '', defaultLocale, locales, strategy }
  function next() {
    if (step === 1 && invalid.length) {
      setSubmitted(true)
      return
    }
    setSubmitted(false)
    setStep(step + 1)
  }
  return (
    <>
      <header>
        <span className="logo">
          <Languages />
        </span>
        <strong>i18n Studio</strong>
        <span>Setup wizard</span>
      </header>
      <main>
        <aside>
          <ol>
            {steps.map((label, i) => (
              <li key={label} aria-current={step === i ? 'step' : undefined}>
                <span>{step > i ? <Check /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
          <div className="local">
            <ShieldCheck />
            <strong>Local preview</strong>
            <p>No project files will change. This wizard only prepares a plan.</p>
          </div>
        </aside>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (step < 2) next()
          }}
        >
          <div className="eyebrow">
            Step {step + 1} of 3 · {steps[step]}
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {[report.name, 'Choose your languages', 'Review your plan'][step]}
          </h1>
          {step === 0 && <ProjectSummary report={report} />}
          {step === 1 && (
            <Preferences
              source={source}
              extra={extra}
              locales={locales}
              fallback={defaultLocale}
              strategy={strategy}
              onSource={setSource}
              onExtra={setExtra}
              onDefault={setPreferred}
              onStrategy={setStrategy}
            />
          )}
          {step === 2 && <Review report={report} plan={plan} />}
          {submitted && invalid.length > 0 && (
            <p role="alert">Check these language codes: {invalid.join(', ')}. Try en or pt-BR.</p>
          )}
          <footer>
            {step > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false)
                  setStep(step - 1)
                }}
              >
                <ArrowLeft />
                Back
              </button>
            )}
            {step < 2 && (
              <button className="primary" type="submit">
                {step === 0 ? 'Continue' : 'Review plan'}
                <ArrowRight />
              </button>
            )}
          </footer>
        </form>
      </main>
    </>
  )
}

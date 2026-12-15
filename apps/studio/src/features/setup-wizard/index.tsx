import { useState, useEffect, useRef } from 'react'
import { Languages, ArrowRight, ArrowLeft, Check, ShieldCheck } from 'lucide-react'
import type { ProjectReport } from '../../../server/setup/analyze'
import ProjectSummary from './ProjectSummary'
import Preferences from './Preferences'
import Review from './Review'
import { canApply, integrationPlan } from './integrationPlan'
import { parseLanguages } from './languages'
import type { Strategy } from './strategies'
import './setup.css'

const steps = ['Project', 'Languages', 'Review'] as const
export default function SetupWizard({
  report,
}: {
  report: ProjectReport & { token: string; applied: boolean }
}) {
  const [applied, setApplied] = useState(report.applied)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step, applied])
  useEffect(() => {
    if (message) window.scrollTo(0, 0)
  }, [message])
  const [source, setSource] = useState('en')
  const [extra, setExtra] = useState('')
  const [preferred, setPreferred] = useState('')
  const [strategy, setStrategy] = useState<Strategy>('browser')
  const [submitted, setSubmitted] = useState(false)
  const { locales, invalid } = parseLanguages(source, extra)
  const defaultLocale = locales.includes(preferred) ? preferred : (locales[0] ?? '')
  const plan = { sourceLocale: locales[0] ?? '', defaultLocale, locales, strategy }
  async function change() {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(applied ? '/api/setup/undo' : '/api/setup/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Session': report.token },
        body: JSON.stringify(applied ? {} : { locales, defaultLocale, strategy }),
      })
      if (!response.ok) {
        setMessage(
          applied
            ? 'Could not undo changes. Check for edits to the affected files before trying again.'
            : 'Could not apply changes. Check the project and restart the wizard to refresh the preview.',
        )
        return
      }
      if (applied) {
        setStep(0)
        setMessage('Changes undone.')
      }
      setApplied(!applied)
    } catch {
      setMessage('Connection lost. Reload this page and check the project files.')
    } finally {
      setBusy(false)
    }
  }
  function next() {
    if (busy || applied) return
    setMessage('')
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
              <li key={label} aria-current={!applied && step === i ? 'step' : undefined}>
                <span>{applied || step > i ? <Check /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
          <div className="local">
            <ShieldCheck />
            <strong>Local setup</strong>
            <p>Choose Apply changes to write files. Keep this session running to undo.</p>
          </div>
        </aside>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (step < 2) next()
          }}
        >
          {message && <p role="status">{message}</p>}
          {applied ? (
            <>
              <h1 ref={heading} tabIndex={-1}>
                Changes applied
              </h1>
              <p>
                Configuration files were saved. Restart your Next.js server to try them. Undo is
                available until this wizard process stops or a changed file is edited.
              </p>
              <button type="button" disabled={busy} onClick={change}>
                Undo changes
              </button>
            </>
          ) : (
            <>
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
                <p role="alert">
                  Check these language codes: {invalid.join(', ')}. Try en or pt-BR.
                </p>
              )}
              <footer>
                {step > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setMessage('')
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
                {step === 2 && canApply(report, integrationPlan(report, plan).files) && (
                  <button className="primary" type="button" disabled={busy} onClick={change}>
                    Apply changes
                  </button>
                )}
              </footer>
            </>
          )}
        </form>
      </main>
    </>
  )
}

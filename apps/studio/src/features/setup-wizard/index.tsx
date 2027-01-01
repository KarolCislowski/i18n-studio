import { ReactReview, FrameworkChoice } from './ReactSetup'
import { reactRequirements } from './reactRequirements'
import AgentIntegration, { useAgents } from './AgentIntegration'
import MediaDiscovery from '../media-discovery'
import ThemePicker from '../../shared/ThemePicker'
import { HelpLink } from '../../shared/HelpLink'
import { request } from './setupRequest'
import WorkspaceSettings from '../workspace-settings'
import { useRouteInventory } from './useRouteInventory'
import { ViewSelection, useViewSelection } from './ViewSelection'
import LaunchSettings, { useLaunchSettings } from './LaunchSettings'
import type { Launch } from './launch'
import LivePreviewLaunch from './LivePreviewLaunch'
import { supportsLivePreview } from './livePreview'
import ExistingSetup from './ExistingSetup'
import ProjectScan from './ProjectScan'
import { namespaceError } from './catalogPlan'
import RouteRuleEditor from './RouteRuleEditor'
import { usesProfile, ruleError, type RouteRule } from './routeRules'
import type { Verification } from '../../../server/setup/verification'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Languages, ArrowRight, ArrowLeft, Check, ShieldCheck } from 'lucide-react'
import type { ProjectReport } from '../../../server/setup/analyze'
import ProjectSummary from './ProjectSummary'
import Preferences from './Preferences'
import RecoveryActions from './RecoveryActions'
import Review from './Review'
import { canApply, canCreateOnly, integrationPlan } from './integrationPlan'
import { parseLanguages } from './languages'
import { urlPlan, type UrlDraft } from './urlDraft'
import UrlPreferences from './UrlPreferences'
import type { Strategy } from './strategies'
import './setup.css'

const steps = ['Project', 'Languages', 'Review'] as const
const stepHelp = ['project', 'selection', 'review'] as const
export default function SetupWizard({
  report: initial,
}: {
  report: ProjectReport & {
    token: string
    revision: string
    configured: boolean
    livePreview: boolean
    scriptAvailable: boolean
    launch?: Launch
    applied: boolean
    verification: Verification | null
    packageRecovery: boolean
    interrupted: boolean
    paths: string[]
  }
}) {
  const [report, setReport] = useState<ProjectReport & { scriptAvailable: boolean }>(initial)
  const [choice, setChoice] = useState('')
  const framework =
    choice ||
    (report.framework === 'ambiguous' ? '' : report.framework === 'react' ? 'react' : 'next')
  const existingNative = report.nativeSetup?.mode === 'existing' ? report.nativeSetup : undefined
  const react = framework === 'react'
  const unavailable = !framework || (react && !!reactRequirements(report))
  const [enabled, setEnabled] = useState(false)
  const [savedLaunch, setSavedLaunch] = useState(initial.launch)
  const [connected, setConnected] = useState(initial.livePreview)
  const [configured, setConfigured] = useState(initial.configured)
  const [verification, setVerification] = useState(initial.verification)
  const [revision, setRevision] = useState(initial.revision)
  const workspaceRequest = useCallback(
    (input: object) => request({ token: initial.token, revision }, 'workspaces', input),
    [initial.token, revision],
  )
  const [paths, setPaths] = useState(initial.paths)
  const [restored, setRestored] = useState(initial.applied)
  const applied = paths.length > 0
  const packageRecovery = restored && initial.packageRecovery
  const installer = packageRecovery
    ? paths.includes('package-lock.json')
      ? 'npm'
      : paths.includes('yarn.lock')
        ? 'yarn'
        : 'pnpm'
    : report.manager.toLowerCase()
  const [busy, setBusy] = useState(false)
  const [{ message, failed }, notify] = useState({ message: '', failed: false })
  const setMessage = (message: string) => notify({ message, failed: false })
  const setFailure = (message: string) => notify({ message, failed: true })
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
  const [rules, setRules] = useState<RouteRule[]>([])
  const [url, setUrl] = useState<UrlDraft>({
    prefix: 'always',
    basePath: initial.integration.basePath ?? '',
    domains: {},
    segments: [],
  })
  const [profileLookup, setProfileLookup] = useState('')
  const [profileWriter, setProfileWriter] = useState('')
  const showProfile = strategy === 'profile' || usesProfile(rules)
  const selection =
    showProfile && profileLookup
      ? { profileLookup, ...(profileWriter ? { profileWriter } : {}) }
      : {}
  const [submitted, setSubmitted] = useState(false)
  const { locales, invalid } =
    react && existingNative
      ? { locales: existingNative.locales, invalid: [] }
      : parseLanguages(source, extra)
  const defaultLocale = locales.includes(preferred) ? preferred : (locales[0] ?? '')
  const { options, error: urlError } = urlPlan(url, locales)
  const [names, setNames] = useState('')
  const features = names
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  const catalogs = features.length ? { features } : {}
  const error = namespaceError(features) || ruleError(rules, locales)
  const offerPreview =
    !react &&
    (strategy !== 'url' || (url.prefix !== 'domain' && !url.segments.length)) &&
    supportsLivePreview(report)
  const live = offerPreview && enabled
  const scan = useRouteInventory(
    initial.token,
    revision,
    step === 2 && !react && !applied && (live || (strategy === 'url' && !rules.length)),
  )
  const servers = useLaunchSettings(report.scriptAvailable)
  const settings = {
    ...(live ? { launch: servers.launch } : {}),
    ...catalogs,
    ...(rules.length ? { routeRules: rules } : {}),
    defaultLocale,
    locales,
    strategy,
    ...selection,
    ...(strategy === 'url' ? options : {}),
  }
  const views = useViewSelection(scan.inventory, settings)
  const blocked = live && (!!servers.error || !scan.inventory || !!views.error)
  const preview =
    live && !blocked
      ? { livePreview: true as const, launch: servers.launch, viewPaths: views.paths }
      : {}
  const plan = { ...settings, ...preview, sourceLocale: locales[0] ?? '' }
  const files =
    !react && step === 2 && !rules.length && !applied ? integrationPlan(report, plan).files : []
  const agents = useAgents(initial.token, revision, step === 2 && !applied && !blocked)
  const onlyNew = !react && canCreateOnly(report, files) && !live
  const editsAgents = agents.plan?.files.some((file) => file.from !== undefined)
  const plainPolicy = { locales, defaultLocale, strategy, ...selection, ...catalogs, ...preview }
  async function change(
    action: 'restart' | 'apply' | 'undo' | 'keep' | 'refresh' | 'install' | 'verify',
    reviewed?:
      | { createOnly: typeof plainPolicy }
      | { migration: string }
      | { maintenance: string }
      | { react: string },
  ) {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/setup/' + action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Studio-Session': initial.token,
          'X-Studio-Revision': revision,
        },
        body: JSON.stringify(
          action === 'apply'
            ? agents.id && !(reviewed && 'maintenance' in reviewed)
              ? { setup: reviewed ?? plainPolicy, skills: agents.id }
              : (reviewed ?? plainPolicy)
            : { confirm: action === 'restart' || action === 'keep' || action === 'install' },
        ),
      })
      if (response.status === 412) {
        setFailure('The setup has changed. Reload this page before continuing.')
        return
      }
      if (!response.ok) {
        if (action === 'restart') {
          setFailure('Could not start fresh. Reload the wizard to check for changes.')
          return
        }
        if (action === 'verify') {
          setFailure('Could not verify the current setup. Reload this page and try again.')
          return
        }
        if (action === 'install') {
          const { installation } = await response.json()
          if (installation === 'resolve')
            setFailure(
              `${installer} could not prepare next-intl. Check the package manager version and registry access. Project files were not changed.`,
            )
          else if (installation === 'restored')
            setFailure(
              `Installation failed. Package files were restored. Run ${installer} install to reconcile node_modules.`,
            )
          else if (installation === 'conflict') window.location.reload()
          else
            setFailure(
              'Installation unavailable. Review your package files and check dependencies again.',
            )
          return
        }
        if (action === 'refresh') {
          setFailure('Could not read the project. Check package.json and try again.')
          return
        }
        if (response.status === 409) {
          const { conflict } = await response.json()
          if (conflict) {
            setFailure(
              `Undo stopped before writing. Check ${conflict} for edits or missing content. Restore its expected contents to retry, or keep the current files.`,
            )
            return
          }
        }
        setFailure(
          action === 'keep'
            ? 'Could not clear the recovery record. Restart the wizard.'
            : applied
              ? 'Could not undo changes. Check for edits to the affected files before trying again.'
              : 'Could not apply changes. Check the project and restart the wizard to refresh the preview.',
        )
        return
      }
      const result = await response.json()
      setVerification(result.verification)
      setConfigured(result.configured)
      setConnected(result.livePreview)
      setSavedLaunch(result.launch)
      if (action === 'verify') return
      if (applied) {
        agents.select([])
        setStep(0)
        setMessage(
          action === 'restart'
            ? 'Setup record cleared. Project files unchanged.'
            : packageRecovery
              ? action === 'undo'
                ? `Package files restored. Run ${installer} install to reconcile node_modules.`
                : 'Package files kept. Check the installation before continuing.'
              : action === 'undo'
                ? 'Changes undone.'
                : 'Changes kept.',
        )
      }
      setRestored(false)
      setRevision(result.revision)
      setPaths(result.paths)
      setReport(result.report)
      if (action === 'install')
        setMessage('next-intl installed. Review the configuration before applying it.')
      if (action === 'refresh')
        setMessage('Project checked. Review the updated integration preview.')
    } catch {
      setFailure('Connection lost. Reload this page and check the project files.')
    } finally {
      setBusy(false)
    }
  }
  function next() {
    if (busy || applied || unavailable) return
    setMessage('')
    if (step === 1 && (invalid.length || (!react && (error || (strategy === 'url' && urlError))))) {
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
        <ThemePicker />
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
            <p>Run init again in this project to recover changes after a restart.</p>
            <HelpLink
              topic={failed ? 'setupError' : applied ? 'recovery' : (stepHelp[step] ?? 'project')}
            />
          </div>
        </aside>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (step < 2) next()
          }}
        >
          {message && <p role="status">{message}</p>}
          {configured && connected && (applied || step === 0) && (
            <LivePreviewLaunch
              session={{ token: initial.token, revision }}
              busy={busy}
              launch={savedLaunch}
              manager={report.manager}
            />
          )}
          {configured && (applied || step === 0) && (
            <div className="catalog-link">
              {!applied && <strong>Already configured</strong>}
              <p>
                Edit translations without starting your app.{' '}
                {applied && 'Saving changes to a catalog prevents setup undo.'}
              </p>
              <a href="/studio">Open in Studio</a>
            </div>
          )}
          {applied ? (
            <>
              <h1 ref={heading} tabIndex={-1}>
                {verification?.restored
                  ? 'Project files already restored'
                  : packageRecovery
                    ? 'Installation interrupted'
                    : restored
                      ? initial.interrupted
                        ? 'Setup interrupted'
                        : 'Previous setup found'
                      : verification?.manual
                        ? 'New files created'
                        : 'Changes applied'}
              </h1>
              <RecoveryActions
                verification={verification}
                packageRecovery={packageRecovery}
                paths={paths}
                busy={busy}
                interrupted={restored && initial.interrupted}
                onChange={change}
              />
            </>
          ) : (
            <>
              <div className="eyebrow">
                Step {step + 1} of 3 · {steps[step]}
              </div>
              <h1 ref={heading} tabIndex={-1}>
                {[report.name, 'Choose your languages', 'Review your plan'][step]}
              </h1>
              {step === 0 && (
                <>
                  <FrameworkChoice
                    report={report}
                    value={framework}
                    onChange={setChoice}
                    refresh={() => change('refresh')}
                    busy={busy}
                  />
                  {framework === 'next' && (
                    <ProjectSummary report={report} configured={configured} />
                  )}
                  {report.workspace && <WorkspaceSettings setupRequest={workspaceRequest} />}
                  <ExistingSetup
                    key={'existing-' + revision}
                    busy={busy}
                    token={initial.token}
                    revision={revision}
                    onApply={(maintenance) => change('apply', { maintenance })}
                  />
                  {configured && (
                    <MediaDiscovery
                      key={'media-' + revision}
                      run={(input) => request({ token: initial.token, revision }, 'media', input)}
                      load={(input) =>
                        request({ token: initial.token, revision }, 'file-review', input)
                      }
                    />
                  )}
                  <ProjectScan key={revision} token={initial.token} revision={revision} />
                </>
              )}
              {react && step === 1 && existingNative && (
                <section className="file-preview">
                  <h2>Keep existing languages</h2>
                  <p>
                    Studio uses your current language preferences and default namespace{' '}
                    <code>{existingNative.defaultNS}</code>. These files stay unchanged.
                  </p>
                  <ul>
                    {existingNative.files.map((file) => (
                      <li key={file.path}>
                        {file.locale} · {file.namespace} · <code>{file.path}</code>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {react && step === 1 && !existingNative && (
                <>
                  <p>
                    The source language is the default outside Studio. Add more languages with
                    comma-separated codes.
                  </p>
                  <label>
                    Source language
                    <input value={source} onChange={(event) => setSource(event.target.value)} />
                  </label>
                  <label>
                    Additional languages
                    <input
                      value={extra}
                      placeholder="pl, sv"
                      onChange={(event) => setExtra(event.target.value)}
                    />
                  </label>
                </>
              )}
              {react && step === 2 && (
                <>
                  <AgentIntegration agents={agents} busy={busy} />
                  <ReactReview
                    report={report}
                    session={{ token: initial.token, revision }}
                    locales={locales}
                    busy={busy || agents.blocked}
                    apply={(id) => change('apply', { react: id })}
                  />
                </>
              )}
              {!react && (
                <>
                  {step === 1 && (
                    <Preferences
                      source={source}
                      extra={extra}
                      locales={locales}
                      fallback={defaultLocale}
                      strategy={strategy}
                      showProfile={showProfile}
                      url={{ ...options, defaultLocale }}
                      onSource={setSource}
                      onExtra={setExtra}
                      onDefault={setPreferred}
                      onStrategy={setStrategy}
                      lookups={report.profileLookups}
                      profileLookup={profileLookup}
                      onProfileLookup={(value) => {
                        setProfileLookup(value)
                        setProfileWriter('')
                      }}
                      writers={report.profileWriters}
                      profileWriter={profileWriter}
                      onProfileWriter={setProfileWriter}
                    />
                  )}
                  {step === 1 && (
                    <div>
                      <label>
                        Feature namespaces (optional)
                        <input
                          value={names}
                          onChange={(event) => setNames(event.target.value)}
                          placeholder="cart, checkout"
                          aria-describedby="feature-help"
                        />
                      </label>
                      <p id="feature-help">
                        Separate names with commas. Leave blank to keep all translations in the
                        shared catalog.
                      </p>
                      {features.length > 0 && !namespaceError(features) && (
                        <p>
                          For example, <code>{features[0]}.title</code> stores <code>title</code> in{' '}
                          <code>
                            {report.directories[0] === 'src/app' ? 'src/' : ''}features/
                            {features[0]}
                            /i18n/{defaultLocale}.json
                          </code>
                          .
                        </p>
                      )}
                    </div>
                  )}
                  {step === 1 && strategy === 'url' && (
                    <UrlPreferences
                      draft={url}
                      onChange={setUrl}
                      locales={locales}
                      detected={report.integration.basePath}
                    />
                  )}
                  {step === 1 && (
                    <RouteRuleEditor rules={rules} locales={locales} onChange={setRules} />
                  )}
                  {submitted && error && <p role="alert">{error}</p>}
                  {submitted && strategy === 'url' && urlError && <p role="alert">{urlError}</p>}
                  {step === 2 && offerPreview && (
                    <section className="file-preview live-option">
                      <label>
                        <input
                          type="checkbox"
                          checked={enabled}
                          disabled={busy}
                          onChange={(event) => setEnabled(event.target.checked)}
                        />
                        Set up live preview
                      </label>
                      <p>
                        Inspect text and preview languages on selected pages during development.
                      </p>
                      {enabled && (
                        <LaunchSettings
                          settings={servers}
                          session={{ token: initial.token, revision }}
                          busy={busy}
                        />
                      )}
                      {enabled && !servers.error && (
                        <ViewSelection scan={scan} selection={views} busy={busy} />
                      )}
                    </section>
                  )}
                  {step === 2 && !blocked && (
                    <>
                      <AgentIntegration agents={agents} busy={busy} />
                      {onlyNew && editsAgents && (
                        <p role="alert">
                          This selection changes existing agent files. Skip agent integration or
                          choose agents that only need new files.
                        </p>
                      )}
                      <Review
                        scan={scan}
                        token={initial.token}
                        revision={revision}
                        report={report}
                        plan={plan}
                        onMigration={(id) => change('apply', { migration: id })}
                        busy={busy || agents.blocked}
                        onRefresh={() => change('refresh')}
                        onInstall={() => change('install')}
                      />
                    </>
                  )}
                </>
              )}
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
                  <button className="primary" type="submit" disabled={busy || !!unavailable}>
                    {step === 0 ? 'Continue' : 'Review plan'}
                    <ArrowRight />
                  </button>
                )}
                {!react && step === 2 && !rules.length && canApply(report, files) && (
                  <button
                    className="primary"
                    type="button"
                    disabled={busy || blocked || agents.blocked}
                    onClick={() => change('apply')}
                  >
                    Apply changes
                  </button>
                )}
                {onlyNew && (
                  <button
                    className="primary"
                    type="button"
                    disabled={busy || blocked || agents.blocked || editsAgents}
                    onClick={() => change('apply', { createOnly: plainPolicy })}
                  >
                    Create new files only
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

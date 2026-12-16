import { useState } from 'react'
import { request, type Session } from './setupRequest'
import { defaultLaunch, devCommand, portError, type Launch } from './launch'

export function useLaunchSettings(available: boolean) {
  const [app, setApp] = useState(String(defaultLaunch.appPort))
  const [studio, setStudio] = useState(String(defaultLaunch.studioPort))
  const [script, setScript] = useState(false)
  const launch: Launch = {
    appPort: Number(app),
    studioPort: Number(studio),
    ...(script && available ? { script: true as const } : {}),
  }
  const error =
    portError(launch.appPort, launch.studioPort) ||
    ([app, studio].some((value) => !/^\d+$/.test(value))
      ? 'Use whole port numbers.'
      : [launch.appPort, launch.studioPort].includes(Number(location.port))
        ? 'Choose ports different from the setup wizard port.'
        : '')
  return { app, studio, setApp, setStudio, setScript, available, launch, error }
}

function PortCheck({ session, launch, busy }: { session: Session; launch: Launch; busy: boolean }) {
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')
  async function check() {
    setChecking(true)
    try {
      const { issues } = await request(session, 'check-ports', launch)
      setMessage(
        issues.length ? issues.join(' ') : 'Both ports are available now. They are not reserved.',
      )
    } catch {
      setMessage('Could not check ports. Reload the wizard and try again.')
    } finally {
      setChecking(false)
    }
  }
  return (
    <>
      <button type="button" disabled={busy || checking} onClick={check}>
        {checking ? 'Checking…' : 'Check ports'}
      </button>
      {message && <p role="status">{message}</p>}
    </>
  )
}

export default function LaunchSettings({
  settings,
  busy,
  session,
}: {
  settings: ReturnType<typeof useLaunchSettings>
  busy: boolean
  session: Session
}) {
  const { app, studio, setApp, setStudio, launch, error, available, setScript } = settings
  return (
    <section className="launch-settings" aria-label="Development servers">
      <div className="fields">
        <label>
          Next.js port
          <input
            type="text"
            inputMode="numeric"
            disabled={busy}
            value={app}
            onChange={(event) => setApp(event.target.value)}
          />
        </label>
        <label>
          Studio port
          <input
            type="text"
            inputMode="numeric"
            disabled={busy}
            value={studio}
            onChange={(event) => setStudio(event.target.value)}
          />
        </label>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <PortCheck key={app + '-' + studio} launch={launch} busy={busy} session={session} />
      )}
      <label>
        <input
          type="checkbox"
          checked={!!launch.script}
          disabled={!available || busy}
          onChange={(event) => setScript(event.target.checked)}
        />
        Add dev:i18n to package.json
      </label>
      {!available && (
        <p>
          Existing scripts, related hooks or the manifest format prevent a safe edit. Use the direct
          command after setup.
        </p>
      )}
      {launch.script && !error && (
        <>
          <p>
            Setup will add this command under scripts.dev:i18n. It will run only when you start it.
          </p>
          <code>{devCommand(launch.appPort)}</code>
        </>
      )}
    </section>
  )
}

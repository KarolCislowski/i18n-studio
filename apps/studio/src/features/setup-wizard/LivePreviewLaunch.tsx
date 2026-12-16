import { useState } from 'react'
import { request, type Session } from './setupRequest'
import { CopyCommand } from './DependencyReview'
import { defaultLaunch, launchCommand, type Launch } from './launch'

export default function LivePreviewLaunch({
  manager,
  session,
  busy,
  launch = defaultLaunch,
}: {
  session: Session
  busy: boolean
  manager: string
  launch: Launch | undefined
}) {
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const url = 'http://localhost:' + launch.studioPort
  async function start() {
    setStarting(true)
    setError('')
    try {
      const result = await request(session, 'launch', launch)
      if (!result.ready) throw Error('Reload setup and try again.')
      window.location.assign(url)
    } catch (reason) {
      setError(
        reason instanceof TypeError
          ? 'Connection lost. Restart setup and try again.'
          : reason instanceof Error
            ? reason.message
            : 'Could not start Studio.',
      )
      setStarting(false)
    }
  }
  const command = launchCommand(manager, launch)
  return (
    <section className="catalog-link live-launch" aria-label="Live preview">
      <strong>Preview your app in Studio</strong>
      <p>
        Only launch trusted projects. This runs your app on port {launch.appPort} and Studio on port{' '}
        {launch.studioPort}. Next.js may update project files. Keep changes before editing
        translations.
      </p>
      <button type="button" disabled={busy || starting} onClick={start}>
        {starting ? 'Starting Studio…' : 'Launch Studio'}
      </button>
      {starting && (
        <p role="status">
          Waiting for the first preview page. Check the setup terminal for progress.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <p>
        Press Ctrl+C in the setup terminal to stop both servers. For manual startup, run the command
        below in a second terminal.
      </p>
      <code>{command}</code>
      <CopyCommand command={command} /> <a href={url}>Open live preview</a>
    </section>
  )
}

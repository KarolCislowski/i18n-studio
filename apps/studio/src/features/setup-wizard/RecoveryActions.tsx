import IntegrationChecks from './IntegrationChecks'
import type { Verification } from '../../../server/setup/verification'
import { useState } from 'react'

type Props = {
  verification: Verification | null
  packageRecovery: boolean
  paths: string[]
  interrupted: boolean
  busy: boolean
  onChange: (action: 'restart' | 'undo' | 'keep' | 'verify') => void
}

export default function RecoveryActions({
  verification,
  packageRecovery,
  paths,
  interrupted,
  busy,
  onChange,
}: Props) {
  const [confirm, setConfirm] = useState(false)
  if (verification?.restored)
    return (
      <>
        <p>
          All files from the previous setup are back to their original state. This can happen after
          a branch reset.
        </p>
        <p>
          Start fresh clears the old recovery record and returns to project setup. Your project
          files stay unchanged.
        </p>
        <footer>
          <button type="button" disabled={busy} onClick={() => onChange('verify')}>
            Run checks again
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => onChange('restart')}
          >
            Start fresh
          </button>
        </footer>
      </>
    )
  return (
    <>
      <p>
        {packageRecovery
          ? 'The installation was interrupted. Wait for the package manager to exit before continuing. Restore the original package files or keep the current versions. This does not restore node_modules.'
          : interrupted
            ? 'A previous operation stopped before it finished. Undo restores the original state of the files below.'
            : verification?.runtime === 'use-intl' || verification?.runtime === 'react-i18next'
              ? 'Restart Vite through dev-i18n-studio dev -- vite --host localhost --port 5173 --strictPort. Undo restores the original files and removes the generated files.'
              : 'If Next.js is already running, restart it to load the configuration. Undo restores the original files and removes the files created by the wizard.'}
      </p>
      {verification ? (
        <IntegrationChecks checks={verification} busy={busy} onVerify={() => onChange('verify')} />
      ) : (
        <ul className="recovery-files">
          {paths.map((path) => (
            <li key={path}>
              <code>{path}</code>
            </li>
          ))}
        </ul>
      )}
      <p>
        Recovery stops if it finds later edits. You can reopen this wizard on the same computer to
        decide later.
      </p>
      {confirm ? (
        <>
          <p role="alert">
            This removes the recovery record permanently. All project files will stay as they are.
          </p>
          <footer>
            <button type="button" disabled={busy} onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={() => onChange('keep')}>
              Forget undo history
            </button>
          </footer>
        </>
      ) : (
        <footer>
          <button type="button" disabled={busy} onClick={() => onChange('undo')}>
            {packageRecovery ? 'Restore package files' : 'Undo changes'}
          </button>
          <button
            className="primary"
            type="button"
            disabled={busy}
            onClick={() => setConfirm(true)}
          >
            {packageRecovery ? 'Keep package files' : 'Keep changes'}
          </button>
        </footer>
      )}
    </>
  )
}

import { useState } from 'react'
import { Copy, RefreshCw } from 'lucide-react'
import type { dependencyPlan } from './dependencyPlan'

type Props = {
  dependency: ReturnType<typeof dependencyPlan>['dependency']
  command: string | null
  busy: boolean
  onInstall: () => void
  onRefresh: () => void
}

export function CopyCommand({ command }: { command: string }) {
  const [label, setLabel] = useState('Copy command')
  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setLabel('Copied')
    } catch {
      setLabel('Select the command above to copy it')
    }
  }
  return (
    <button type="button" onClick={copy}>
      <Copy />
      {label}
    </button>
  )
}

export function RefreshDependencies({ busy, onRefresh }: Pick<Props, 'busy' | 'onRefresh'>) {
  return (
    <button type="button" disabled={busy} onClick={onRefresh}>
      <RefreshCw />
      Check dependencies again
    </button>
  )
}

export default function DependencyReview({
  dependency,
  command,
  busy,
  onRefresh,
  onInstall,
}: Props) {
  const { manager, version, action, lockfiles } = dependency
  return (
    <section className="dependency-review">
      <h3>Runtime dependency</h3>
      <dl className="review">
        <div>
          <dt>Package manager</dt>
          <dd>{manager}</dd>
        </div>
        <div>
          <dt>package.json</dt>
          <dd>
            {action} next-intl {version}
          </dd>
        </div>
        {lockfiles.map((item) => (
          <div key={item.scope + item.path}>
            <dt>{item.scope} lockfile</dt>
            <dd>
              {item.action} {item.path}
            </dd>
          </div>
        ))}
      </dl>
      {action !== 'Keep' && (
        <>
          <pre className="diff">
            {action === 'Move' && <del>− devDependencies.next-intl = "{version}"</del>}
            <ins>+ dependencies.next-intl = "{version}"</ins>
          </pre>
          {!dependency.canInstall && action === 'Add' && <h4>Manual installation required</h4>}
          {command && (
            <>
              <p>
                {dependency.canInstall
                  ? 'Install from the wizard or run this command manually.'
                  : 'Run this command in the Next.js app directory to add next-intl as a runtime dependency. Then click Check dependencies again.'}
              </p>
              <pre>{command}</pre>
              <CopyCommand key={command} command={command} />
            </>
          )}
          {!dependency.canInstall && action === 'Add' && (
            <details>
              <summary>Why can't Studio install this automatically?</summary>
              {dependency.workspace !== 'standalone' ? (
                <p>
                  Studio only installs dependencies automatically in standalone apps. Install
                  next-intl in the app package and review the shared lockfile.
                </p>
              ) : manager.startsWith('Yarn') ? (
                <>
                  <p>
                    Yarn 4 requires a stable 4.x release starting at 4.18.0. Pin the exact version
                    in packageManager and use a .yarnrc.yml containing only nodeLinker:
                    node-modules.
                  </p>
                  <p>
                    Yarn Classic supports exact 1.22.x versions without a project .yarnrc or
                    .yarnrc.yml.
                  </p>
                </>
              ) : (
                <p>
                  Automatic installation requires a supported package manager and compatible
                  lockfile.
                </p>
              )}
              {dependency.workspace === 'standalone' && dependency.managerName === 'npm' && (
                <p>
                  Use npm 10 or 11 with an exact packageManager version or a version 3
                  package-lock.json. Review custom settings and shrinkwrap files manually.
                </p>
              )}
            </details>
          )}
          <p>The package manager may save a more specific version range and update the lockfile.</p>
        </>
      )}
      {dependency.canInstall && (
        <InstallDependencies dependency={dependency} busy={busy} onInstall={onInstall} />
      )}
      <RefreshDependencies busy={busy} onRefresh={onRefresh} />
    </section>
  )
}

function InstallDependencies({
  busy,
  onInstall,
  dependency,
}: Pick<Props, 'busy' | 'onInstall' | 'dependency'>) {
  const manager = dependency.managerName
  const [confirm, setConfirm] = useState(false)
  if (!confirm)
    return (
      <button type="button" disabled={busy} onClick={() => setConfirm(true)}>
        Install dependencies
      </button>
    )
  return (
    <div className="confirm-install">
      <h3>Install next-intl 4 with {manager}?</h3>
      <p>
        {manager} may download packages and update package.json, {dependency.lockfiles[0]?.path} and
        node_modules. The wizard disables lifecycle scripts
        {manager === 'pnpm' ? ' and pnpm hooks.' : '.'}
        {manager === 'Yarn' && ' Yarn may update its cache and install state.'}
        {manager === 'npm' && ' npm may add, update or remove packages in node_modules.'}
      </p>
      <p>
        The wizard saves a local recovery copy of both package files before writing. It cannot
        restore node_modules. Undo changes only covers the later configuration step.
      </p>
      {busy ? (
        <p role="status">Installing dependencies… Keep the CLI running.</p>
      ) : (
        <>
          <button type="button" onClick={() => setConfirm(false)}>
            Cancel
          </button>
          <button type="button" onClick={onInstall}>
            Confirm installation
          </button>
        </>
      )}
    </div>
  )
}

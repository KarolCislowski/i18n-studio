import { useState } from 'react'
import { Copy, RefreshCw } from 'lucide-react'
import type { dependencyPlan } from './dependencyPlan'

type Props = {
  dependency: ReturnType<typeof dependencyPlan>['dependency']
  command: string | null
  busy: boolean
  onRefresh: () => void
}

function CopyCommand({ command }: { command: string }) {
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

export default function DependencyReview({ dependency, command, busy, onRefresh }: Props) {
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
          {command && (
            <>
              <p>Run this command in the app directory, then check dependencies again.</p>
              <pre>{command}</pre>
              <CopyCommand key={command} command={command} />
            </>
          )}
          <p>
            The package manager may save a more specific version range and update the lockfile. The
            wizard does not run installation commands.
          </p>
        </>
      )}
      <RefreshDependencies busy={busy} onRefresh={onRefresh} />
    </section>
  )
}

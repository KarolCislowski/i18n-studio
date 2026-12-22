import { useEffect, useState } from 'react'
import { CodeXml, ExternalLink } from 'lucide-react'
import type { SourceLocation } from '../../shared/candidate'
import { inspectSource } from '../../shared/catalog'
import WorkspaceSettings from '../workspace-settings'
import './source-inspector.css'

function Excerpt({ location }: { location: SourceLocation }) {
  const [result, show] = useState<Awaited<ReturnType<typeof inspectSource>>>()
  const [error, fail] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    inspectSource(location, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) show(data)
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) fail(reason.message)
      })
    return () => controller.abort()
  }, [location])
  if (error) return <p role="alert">{error}</p>
  if (!result) return <p role="status">Checking source…</p>
  return (
    <div role="region" aria-label="Component source" className="component-source">
      <strong>&lt;{result.component}&gt;</strong>
      <pre tabIndex={0}>
        {result.lines.map(({ line, text }, i) => (
          <span key={line} data-current={line === location.line}>
            {i > 0 && result.lines[i - 1]!.line + 1 !== line ? '…\n' : ''}
            {line} {text}
            {'\n'}
          </span>
        ))}
      </pre>
      <a href={result.editor}>
        <ExternalLink /> Open in VS Code
      </a>
      <small>Opens a local file. For SSH, use the path and line above in your remote editor.</small>
    </div>
  )
}

export function SourceInspector({
  location,
  messageKey,
  replace,
  chooseKey,
}: {
  location?: SourceLocation | undefined
  messageKey: string
  replace: boolean
  chooseKey: (key: string) => void
}) {
  const [open, toggle] = useState(false)
  if (!location)
    return (
      <div className="source-inspection">
        <strong>No verified source location</strong>
        <p>
          Studio can see this text but cannot tell which expression produced it. It may come from
          runtime data or a component outside the scanned packages.
        </p>
        <p>
          Check shared packages, then use Find in project to review possible matches. Creating a key
          here only updates the catalog.
        </p>
        <WorkspaceSettings packagesOnly />
      </div>
    )
  const { binding, namespaces = [] } = location
  const matching = namespaces.filter((ns) => !ns || messageKey.startsWith(ns + '.'))
  const suffix = messageKey.split('.').at(-1)
  return (
    <div className="source-inspection">
      {location.path.startsWith('@workspace/') && (
        <p>
          This shared component may also be used by other apps. Check their catalogs and providers
          before replacing text.
        </p>
      )}
      {binding && binding.kind !== 'plain' && (
        <p>
          <strong>{binding.kind === 'plural' ? 'Dynamic count' : 'Dynamic text'}</strong> ·{' '}
          {binding.kind === 'plural'
            ? 'Check the numeric expression before choosing plural forms.'
            : 'Check each variable against its source expression.'}{' '}
          Preview changes to verify the generated call.
        </p>
      )}
      {replace && suffix && namespaces.length > 0 && matching.length !== 1 && (
        <div className="namespace-help">
          <p>
            {matching.length
              ? 'Multiple translators match this key. Choose an unambiguous namespace or connect the key manually.'
              : 'No translator in this scope matches the key. Choose a namespace or create a catalog entry only.'}
          </p>
          {[...new Set(namespaces)]
            .filter(
              (ns) =>
                ns &&
                namespaces.filter((other) => !other || ns === other || ns.startsWith(other + '.'))
                  .length === 1,
            )
            .map((ns) => (
              <button type="button" key={ns} onClick={() => chooseKey(ns + '.' + suffix)}>
                Use {ns}.{suffix}
              </button>
            ))}
        </div>
      )}
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)}>
        <CodeXml />
        {open ? 'Hide source' : 'View source'}
      </button>
      {open && <Excerpt location={location} />}
    </div>
  )
}

import { analyzeStack } from '../setup/analyze'

function major(version: string | null) {
  const match = version?.match(/^[~^]?(\d+)(?:\.\d+){0,2}$/)
  return match ? Number(match[1]) : null
}

function identify(stack: ReturnType<typeof analyzeStack>) {
  const { framework, workspaceRole, libraries } = stack
  function unknown(reason: string) {
    return { integration: null, runtime: null, reason }
  }
  if (workspaceRole === 'root') return unknown('workspace-root')
  if (framework === 'ambiguous') return unknown('ambiguous-framework')
  if (framework === 'unknown') return unknown('unknown-framework')
  if (framework === 'next' && stack.router !== 'App Router') return unknown('unsupported-router')
  if (!libraries.length) return unknown('missing-runtime')
  const react = framework === 'react'
  if (stack.i18next === 'mixed') return unknown('ambiguous-runtime')
  if (react && stack.i18next === 'development-only') return unknown('development-only-runtime')
  if (react && (stack.i18next === 'missing-binding' || stack.i18next === 'missing-core'))
    return unknown('incomplete-i18next')
  const runtime = react ? 'use-intl' : 'next-intl'
  if (!libraries.includes(runtime)) return unknown('unsupported-runtime')
  if (libraries.length !== 1) return unknown('ambiguous-runtime')
  if (!(react ? stack.runtimeUseIntl : stack.runtimeIntl))
    return unknown('development-only-runtime')
  if (
    major(stack.react) !== 19 ||
    major(stack.reactDom) !== 19 ||
    (react ? major(stack.vite) !== 8 : major(stack.next) !== 16) ||
    major(react ? stack.useIntl : stack.intl) !== 4
  )
    return unknown('unsupported-version')
  return { integration: react ? 'react-vite' : 'next-app', runtime, reason: null }
}

export function skillContext(root: string) {
  const stack = analyzeStack(root)
  return {
    version: 1,
    ...identify(stack),
    framework: stack.framework,
    workspaceRole: stack.workspaceRole,
    configured: stack.studio,
    libraries: stack.libraries,
    router: stack.framework === 'next' ? stack.router : null,
  }
}

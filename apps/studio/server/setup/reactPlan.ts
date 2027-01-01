import { nativeProvider } from './nativeProvider'
import { base, type NativeSetup } from './nativeSetup'
import { lstatSync, readFileSync } from 'node:fs'
import { projectFile, verifyDestinations } from './fileChanges'
import { existingCatalogs } from './existing'
import { validatedPolicy } from './policy'
import { editReactFile } from './reactEdits'
import type { ProjectReport } from './analyze'
import type { RouteInventory } from '../integrations/contracts'
import { verifyViewPages, viewName } from '../../src/features/setup-wizard/viewRoutes'
import { manualReactViews } from '../../src/features/setup-wizard/reactViews'
import type { Change } from './recovery'

export class ReactReviewError extends Error {}

function integrationEdit(root: string, path: string, native?: NativeSetup): Change {
  const message =
    path === 'src/main.tsx'
      ? 'Check src/main.tsx. Expected one createRoot(…).render(<App />) call and no existing translation provider.'
      : 'Check vite.config.ts. Expected defineConfig with a literal plugins array and no existing Studio plugin.'
  try {
    const file = projectFile(root, path)
    const info = lstatSync(file)
    if (info.isFile() && info.nlink === 1 && info.size <= 128000) {
      const from = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
        readFileSync(file),
      )
      const to = editReactFile(path, from, native)
      if (to) return { path, from, to }
    }
  } catch {
    throw new ReactReviewError(
      'Cannot read ' + path + '. Check the file and its parent directories.',
    )
  }
  if (native?.mode === 'existing' && path === 'src/main.tsx')
    throw new ReactReviewError(
      'Check src/main.tsx. Import the i18next initialization directly and use a single root render with an optional outer I18nextProvider.',
    )
  throw new ReactReviewError(message)
}

function provider(locales: readonly string[]) {
  return `import type { ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
${locales.map((locale, i) => 'import messages' + i + " from './" + locale + ".json'").join('\n')}

const catalogs = { ${locales.map((locale, i) => JSON.stringify(locale) + ': messages' + i).join(', ')} }
const language = ${JSON.stringify(locales[0])}
const origin = import.meta.env.I18N_STUDIO_ORIGIN
const Preview = import.meta.env.DEV && origin
  ? (await import('dev-i18n-studio/react')).StudioPreview
  : null
if (import.meta.env.DEV && origin) await import('dev-i18n-studio/inspection.css')

export function StudioLanguages({ children }: { children: ReactNode }) {
  function render(locale: string, messages: typeof messages0) {
    return <IntlProvider locale={locale} messages={messages}>{children}</IntlProvider>
  }
  return Preview
    ? <Preview origin={origin} profileLocale={language} catalogs={catalogs}>{render}</Preview>
    : render(language, catalogs[language])
}
`
}

export function reactPlan(
  root: string,
  report: ProjectReport,
  inventory: RouteInventory,
  input: unknown,
) {
  if (
    !input ||
    typeof input !== 'object' ||
    !('locales' in input) ||
    !Array.isArray(input.locales) ||
    !('paths' in input) ||
    !Array.isArray(input.paths) ||
    !('manual' in input) ||
    !Array.isArray(input.manual)
  )
    throw Error('Invalid React review')
  const { locales } = validatedPolicy({
    locales: input.locales,
    defaultLocale: input.locales[0],
    strategy: 'browser',
  })
  if (
    !input.paths.every((path) => typeof path === 'string') ||
    !input.manual.every((item) => typeof item?.name === 'string' && typeof item.path === 'string')
  )
    throw Error('Invalid React views')
  try {
    verifyViewPages(inventory, input.paths)
  } catch {
    throw new ReactReviewError(
      'The selected paths no longer match the project. Choose Find pages again.',
    )
  }
  const views = [
    ...manualReactViews([
      ...input.manual,
      ...input.paths.map((path) => ({ path, name: viewName(path) })),
    ]).values(),
  ]
  if (!views.length) throw Error('Choose a view')
  const native = report.nativeSetup
  if (
    native &&
    (!native.mode ||
      locales.includes('profile') ||
      (native.mode === 'existing' &&
        (locales.length !== native.locales.length ||
          locales.some((locale) => !native.locales.includes(locale)))))
  )
    throw new ReactReviewError('Review the detected i18next languages before continuing.')
  if (!native) {
    const existing = existingCatalogs(root)
    if (
      report.studio ||
      existing.catalogs.length ||
      existing.skipped.length ||
      lstatSync(projectFile(root, 'src/shared/i18n'), { throwIfNoEntry: false })
    )
      throw new ReactReviewError(
        'Translation files already exist. Go back to Project and choose Check existing setup to review your catalogs.',
      )
  }
  const changes = ['vite.config.ts', 'src/main.tsx'].map((path) =>
    integrationEdit(root, path, native),
  )
  const config = {
    appOrigin: 'http://localhost:5173',
    studioPort: 4400,
    messages: native ? base : 'src/shared/i18n',
    ...(native ? { featureCatalogs: native.directories } : {}),
    languages: Object.fromEntries(locales.map((locale) => [locale, locale])),
    views,
    groups: {},
  }
  changes.push({
    path: 'i18n-studio.config.ts',
    from: undefined,
    to: 'export default ' + JSON.stringify(config, null, 2) + '\n',
  })
  if (native) changes.push(...nativeProvider(native, locales))
  else {
    changes.push({
      path: 'src/shared/i18n/StudioPreview.tsx',
      from: undefined,
      to: provider(locales),
    })
    for (const locale of locales)
      changes.push({ path: 'src/shared/i18n/' + locale + '.json', from: undefined, to: '{}\n' })
  }
  return { changes, dirs: verifyDestinations(root, changes) }
}

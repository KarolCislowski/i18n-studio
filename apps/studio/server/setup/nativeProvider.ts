import { posix } from 'node:path'
import type { Change } from './recovery'
import { base, shared, type NativeSetup } from './nativeSetup'

export function nativeProvider(native: NativeSetup, locales: readonly string[]) {
  const changes: Change[] = []
  const imports: string[] = []
  const catalogs = locales.map((locale, l) => {
    const group = Object.entries(native.directories).map(([namespace, dir], n) => {
      const path = posix.relative(shared, dir + '/' + locale + '.json')
      const name = 'bundle' + l + '_' + n
      imports.push(
        'import ' + name + ' from ' + JSON.stringify(path.startsWith('.') ? path : './' + path),
      )
      return JSON.stringify(namespace) + ': ' + name
    })
    return JSON.stringify(locale) + ': { ' + group.join(', ') + ' }'
  })
  const resources =
    imports.join('\n') + '\n\nexport const resources = { ' + catalogs.join(', ') + ' }\n'
  for (const locale of locales) {
    changes.push({ path: base + '/' + locale + '.json', from: undefined, to: '{}\n' })
    if (native.mode === 'new')
      changes.push({ path: shared + '/' + locale + '.json', from: undefined, to: '{}\n' })
  }
  if (native.mode === 'new') {
    changes.push({
      path: shared + '/index.ts',
      from: undefined,
      to: `import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
${resources}
await i18n.use(initReactI18next).init({
  resources,
  defaultNS: 'translation',
  lng: ${JSON.stringify(locales[0])},
  fallbackLng: ${JSON.stringify(locales[0])},
  interpolation: { escapeValue: false },
})

export default i18n
`,
    })
  }
  const fresh = native.mode === 'new'
  const preview = `import { useMemo, type ReactNode } from 'react'
import { I18nextProvider${fresh ? '' : ', useTranslation'} } from 'react-i18next'
${fresh ? "import instance, { resources } from './index'" : resources}

const origin = import.meta.env.I18N_STUDIO_ORIGIN
const Preview = import.meta.env.DEV && origin && window.parent !== window
  ? (await import('dev-i18n-studio/react')).StudioPreview
  : null
if (Preview) await import('dev-i18n-studio/inspection.css')

function Frame({ locale, children }: { locale: string; children: ReactNode }) {
  ${fresh ? '' : 'const { i18n: instance } = useTranslation()\n  '}const copy = useMemo(() => instance.cloneInstance({ lng: locale, forkResourceStore: true }), [instance, locale])
  return <I18nextProvider i18n={copy}>{children}</I18nextProvider>
}

export function StudioLanguages({ children }: { children: ReactNode }) {
  ${fresh ? '' : 'const { i18n: instance, ready } = useTranslation(undefined, { useSuspense: false })\n  '}const profile = instance.resolvedLanguage ?? instance.language
  if (!Preview${fresh ? '' : ' || !ready'} || !Object.hasOwn(resources, profile)) return ${fresh ? '<I18nextProvider i18n={instance}>{children}</I18nextProvider>' : '<>{children}</>'}
  return (
    <Preview origin={origin} profileLocale={profile} catalogs={resources}>
      {(locale) => <Frame locale={locale}>{children}</Frame>}
    </Preview>
  )
}
`
  return [...changes, { path: shared + '/StudioPreview.tsx', from: undefined, to: preview }]
}

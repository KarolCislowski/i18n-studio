import { useMemo, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StudioPreview } from 'dev-i18n-studio/react'
import 'dev-i18n-studio/inspection.css'
import { i18n, resources } from './index'

function IsolatedProvider({
  locale,
  messages,
  children,
}: {
  locale: string
  messages: typeof resources.sv
  children: ReactNode
}) {
  const instance = useMemo(() => {
    const copy = i18n.cloneInstance({ lng: locale, forkResourceStore: true })
    for (const [namespace, bundle] of Object.entries(messages))
      copy.addResourceBundle(locale, namespace, bundle)
    return copy
  }, [locale, messages])
  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>
}
export function Preview({ children }: { children: ReactNode }) {
  return (
    <StudioPreview
      origin={import.meta.env.I18N_STUDIO_ORIGIN}
      profileLocale={i18n.language}
      catalogs={resources}
    >
      {(locale, messages) => (
        <IsolatedProvider locale={locale} messages={messages}>
          {children}
        </IsolatedProvider>
      )}
    </StudioPreview>
  )
}

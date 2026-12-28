import { useEffect, useState, type ReactNode } from 'react'
import { IntlProvider, useLocale, useFormatter } from 'use-intl'
import { readSession, saveSession } from '../session'
import sv from './sv.json'
import pl from './pl.json'

const catalogs = { sv, pl }
export type Language = keyof typeof catalogs
const origin = import.meta.env.I18N_STUDIO_ORIGIN
const Preview =
  import.meta.env.DEV && origin ? (await import('dev-i18n-studio/react')).StudioPreview : null
if (import.meta.env.DEV && origin) await import('dev-i18n-studio/inspection.css')

export function Languages({
  children,
}: {
  children: (change: (code: Language) => void) => ReactNode
}) {
  const [language, setLanguage] = useState<Language>(() =>
    readSession('fika.language') === 'pl' ? 'pl' : 'sv',
  )
  function change(code: Language) {
    saveSession('fika.language', code)
    setLanguage(code)
  }
  function render(locale: string, messages: typeof sv) {
    return (
      <IntlProvider locale={locale} messages={messages} timeZone="Europe/Stockholm">
        {children(change)}
      </IntlProvider>
    )
  }
  return Preview ? (
    <Preview origin={origin} profileLocale={language} catalogs={catalogs}>
      {render}
    </Preview>
  ) : (
    render(language, catalogs[language])
  )
}

export function useLabels() {
  const language = useLocale()
  const format = useFormatter()
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  const regions = new Intl.DisplayNames(language, { type: 'region' })
  return {
    language,
    price: (value: number) =>
      format.number(value, { style: 'currency', currency: 'SEK', maximumFractionDigits: 0 }),
    country: (code: string) => regions.of(code) ?? code,
  }
}
export type Labels = ReturnType<typeof useLabels>

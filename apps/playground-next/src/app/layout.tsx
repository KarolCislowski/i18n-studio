import type { ReactNode } from 'react'
import { getLanguage } from '../shared/i18n/request'
import './globals.css'

export default async function Layout({ children }: { children: ReactNode }) {
  const { locale } = await getLanguage()
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  )
}

import type { ReactNode } from 'react'
import { profile } from '../shared/i18n/profile'
import './globals.css'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang={profile.locale}>
      <body>{children}</body>
    </html>
  )
}

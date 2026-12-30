import '@fontsource-variable/inter/index.css'
const beforePaint = `try { const theme=localStorage.getItem('docs-theme'); if(theme==='dark'||theme==='light')document.documentElement.dataset.theme=theme } catch {}`
export const metadata = {
  title: {
    default: 'i18n Studio · Visual translation for Next.js and React + Vite',
    template: '%s · i18n Studio',
  },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body>{children}</body>
    </html>
  )
}

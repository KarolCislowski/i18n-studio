import { readFileSync } from 'node:fs'
import { join } from 'node:path'

function generatedClient(source: string) {
  return /^['"]use client['"];?\s+import ['"]dev-i18n-studio\/inspection.css['"];?\s+export \{ Inspection \} from ['"]dev-i18n-studio\/client['"];?$/.test(
    source.trim(),
  )
}

export function refreshLoader(
  path: string,
  source: string,
  root: string,
  watch?: (file: string) => void,
) {
  if (/^(src\/)?shared\/i18n\/StudioPreview\.tsx$/.test(path) && generatedClient(source)) {
    return (
      source +
      `
import { NextIntlClientProvider as StudioProvider, useLocale as useStudioLocale, useMessages as useStudioMessages } from 'next-intl'
import { useRefreshMessages } from 'dev-i18n-studio/client'
export function StudioRefresh({origin,children}) {
  const locale = useStudioLocale()
  const messages = useRefreshMessages(origin, locale, useStudioMessages())
  return <StudioProvider locale={locale} messages={messages}>{children}</StudioProvider>
}
`
    )
  }
  if (
    !/^(src\/)?app\/(\[locale\]\/)?layout\.tsx$/.test(path) ||
    source.includes('StudioRefresh') ||
    source.split('<NextIntlClientProvider>').length !== 2 ||
    source.split('</NextIntlClientProvider>').length !== 2
  )
    return source
  const preview = source.match(
    /\(await import\(['"]((?:\.\.\/)+shared\/i18n\/StudioPreview)['"]\)\)\.Inspection/,
  )
  const directory = path.includes('/[locale]/') ? '../../' : '../'
  if (
    preview?.[1] !== directory + 'shared/i18n/StudioPreview' ||
    !source.includes('const inspection =')
  )
    return source
  const file = join(root, path.startsWith('src/') ? 'src' : '', 'shared/i18n/StudioPreview.tsx')
  try {
    watch?.(file)
    if (!generatedClient(readFileSync(file, 'utf8'))) return source
  } catch {
    return source
  }
  return (
    `import { StudioRefresh } from '${preview[1]}'\n` +
    source
      .replace(
        '<NextIntlClientProvider>',
        '<NextIntlClientProvider><StudioRefresh origin={inspection?.origin}>',
      )
      .replace('</NextIntlClientProvider>', '</StudioRefresh></NextIntlClientProvider>')
  )
}

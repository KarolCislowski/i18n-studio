export function withHandbook(
  html: string,
  value = process.env.I18N_STUDIO_DOCS_ORIGIN ?? 'https://dev-i18n-studio.cislowski-karol.com',
) {
  if (!value || !URL.canParse(value)) return html
  const { origin, protocol, hostname } = new URL(value)
  if (value !== origin && value !== origin + '/') return html
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  if (protocol !== 'https:' && !(local && protocol === 'http:')) return html
  if (!/^[a-z0-9.:[\]-]+$/i.test(hostname)) return html
  return html.replace(
    '</head>',
    () => '<meta name="studio-handbook" content="' + origin + '"></head>',
  )
}

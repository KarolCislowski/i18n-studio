import type { IncomingMessage } from 'node:http'

export function frameLanguage(url: string) {
  const query = url.indexOf('?')
  if (query < 0) return 'single'
  const values = new URLSearchParams(url.slice(query + 1)).getAll('__i18nLanguage')
  if (!values.length) return 'single'
  const [locale] = values
  return (
    'frame:' + (values.length === 1 && locale && /^[a-zA-Z0-9-]{1,64}$/.test(locale) ? locale : '')
  )
}

// Layouts cannot read page searchParams. Carry the frame locale on this request only.
export function enableFrameLanguages() {
  const port = Number(process.env.I18N_STUDIO_APP_PORT)
  if (!port) return
  const channel = process
    .getBuiltinModule('node:diagnostics_channel')
    .channel('http.server.request.start')
  const key = Symbol.for('dev-i18n-studio.frameLanguages')
  if (Reflect.has(channel, key)) return
  channel.subscribe((message) => {
    const { request } = message as { request: IncomingMessage }
    if (request?.socket?.localPort !== port || !request.url) return
    if (request.headers['sec-fetch-dest'] !== 'iframe' && request.headers.rsc !== '1') return
    request.headers['x-i18n-studio-frame'] = frameLanguage(request.url)
  })
  Reflect.set(channel, key, true)
}

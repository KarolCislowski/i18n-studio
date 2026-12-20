import { withHandbook } from './handbook'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { RequestListener } from 'node:http'

export function studioAssets(
  page: string,
  render: (html: string) => string,
  pagePath = '/',
): RequestListener {
  const root = join(import.meta.dirname, '../studio')
  const index = withHandbook(readFileSync(join(root, page), 'utf8'))
  const assets = new Map(
    readdirSync(join(root, 'assets')).map((name) => [
      '/assets/' + name,
      {
        mime: name.endsWith('.css') ? 'text/css' : 'text/javascript',
        content: readFileSync(join(root, 'assets', name)),
      },
    ]),
  )
  return (req, res) => {
    const asset = assets.get(req.url ?? '')
    if (req.method !== 'GET' || (!asset && req.url !== pagePath)) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': (asset?.mime ?? 'text/html') + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(asset?.content ?? render(index))
  }
}

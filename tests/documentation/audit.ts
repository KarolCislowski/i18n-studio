export type DocumentInfo = { path: string; ids: string[]; links: string[]; assets: string[] }

export function audit(documents: DocumentInfo[], inventory: string[], files: string[]): string[] {
  const problems = new Set<string>()
  const origin = 'https://handbook.invalid'
  const assets = new Set(files)
  const pages = new Map(documents.map((doc) => [doc.path, doc]))
  const edges = new Map<string, string[]>()
  for (const path of inventory) if (!pages.has(path)) problems.add('Missing page ' + path)
  for (const doc of documents) {
    if (!inventory.includes(doc.path)) problems.add('Unlisted page ' + doc.path)
    const children: string[] = []
    edges.set(doc.path, children)
    for (const link of doc.links) {
      const url = new URL(link, origin + doc.path)
      if (url.origin !== origin) continue
      const target = pages.get(url.pathname)
      if (!target && assets.has(url.pathname)) continue
      if (!target || (url.hash && !target.ids.includes(decodeURIComponent(url.hash.slice(1)))))
        problems.add(doc.path + ' → ' + link)
      else children.push(target.path)
    }
    for (const asset of doc.assets) {
      const url = new URL(asset, origin + doc.path)
      if (url.origin === origin && !assets.has(url.pathname)) problems.add(doc.path + ' → ' + asset)
    }
  }
  const reachable = new Set(['/'])
  for (const path of reachable) for (const child of edges.get(path) ?? []) reachable.add(child)
  for (const path of pages.keys())
    if (!reachable.has(path)) problems.add('Unreachable page ' + path)
  return [...problems]
}

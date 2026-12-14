export type Branch = { children: Map<string, Branch>; key?: string }

export function buildTree(keys: string[]): Branch {
  const root: Branch = { children: new Map() }
  for (const key of keys) {
    let node = root
    for (const part of key.split('.')) {
      const child: Branch = node.children.get(part) ?? { children: new Map() }
      node.children.set(part, child)
      node = child
    }
    node.key = key
  }
  return root
}

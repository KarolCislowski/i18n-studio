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

export type KeySuggestion = { name: string; value: string; namespace: boolean }

export function suggestKeys(root: Branch, input: string): KeySuggestion[] {
  const parts = input.split('.')
  const prefix = parts.pop()?.toLowerCase() ?? ''
  let parent = root
  for (const part of parts) {
    const child = parent.children.get(part)
    if (!child) return []
    parent = child
  }
  const suggestions: KeySuggestion[] = []
  for (const [name, node] of parent.children) {
    if (!name.toLowerCase().startsWith(prefix)) continue
    const namespace = node.children.size > 0
    const value = [...parts, name].join('.') + (namespace ? '.' : '')
    if (value !== input && value.length <= 512) suggestions.push({ name, namespace, value })
  }
  return suggestions.sort((a, b) => a.name.localeCompare(b.name))
}

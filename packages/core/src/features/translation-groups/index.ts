export type NamespaceGroups = Readonly<Record<string, readonly string[]>>

export function resolveGroup(key: string, groups: NamespaceGroups): string | undefined {
  for (const [group, namespaces] of Object.entries(groups)) {
    if (namespaces.some((namespace) => key.startsWith(namespace + '.'))) return group
  }
  return undefined
}

export function repeatedPhrases<
  T extends { text: string; excluded: boolean; role?: string | undefined },
>(items: T[]) {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    if (item.excluded || !item.role) continue
    if (!groups.has(item.text)) groups.set(item.text, [])
    groups.get(item.text)!.push(item)
  }
  return [...groups].filter(([, rows]) => rows.length > 1).sort((a, b) => b[1].length - a[1].length)
}

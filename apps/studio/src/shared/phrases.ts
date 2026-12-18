export function repeatedPhrases<
  T extends { text: string; excluded: boolean; role?: string | undefined },
>(items: T[], target?: string) {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    if (item.excluded || !item.role) continue
    if (!groups.has(item.text)) groups.set(item.text, [])
    groups.get(item.text)!.push(item)
  }
  return [...groups]
    .filter(([text, rows]) => rows.length > 1 || text === target)
    .sort((a, b) => b[1].length - a[1].length)
}

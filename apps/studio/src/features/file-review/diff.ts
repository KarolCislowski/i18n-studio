type Part = { kind: 'add' | 'remove' | 'context'; text: string }
export function diff(from: string, to: string) {
  const before = from.match(/[^\n]*\n|[^\n]+$/g) ?? []
  const after = to.match(/[^\n]*\n|[^\n]+$/g) ?? []
  const parts: Part[] = []
  function append(kind: Part['kind'], text: string) {
    const last = parts.at(-1)
    if (last?.kind === kind) last.text += text
    else parts.push({ kind, text })
  }
  let i = 0,
    j = 0
  // Bound alignment work on large generated files. Unmatched spans remain visible in full.
  while (i < before.length || j < after.length) {
    if (i < before.length && before[i] === after[j]) {
      append('context', before[i++]!)
      j++
      continue
    }
    let remove = Math.min(64, before.length - i)
    let add = Math.min(64, after.length - j)
    const positions = new Map<string, number>()
    for (let k = remove - 1; k >= 0; k--) positions.set(before[i + k]!, k)
    for (let k = 0; k < add; k++) {
      const offset = positions.get(after[j + k]!)
      if (offset !== undefined) {
        remove = offset
        add = k
        break
      }
    }
    if (remove) append('remove', before.slice(i, i + remove).join(''))
    if (add) append('add', after.slice(j, j + add).join(''))
    i += remove
    j += add
  }
  return parts
}

export function markedLines(text: string, prefix: string) {
  return prefix + text.replaceAll('\r\n', '↵\n').replace(/\n(?=[\s\S])/g, '\n' + prefix)
}

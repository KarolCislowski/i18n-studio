export type Version = { value: string; replacedAt: number; action: 'save' | 'undo' }
export type History = { current: string; versions: Version[]; undo: Version[] }
const LIMIT = 20
export function recordSave(
  history: History | undefined,
  version: Version,
  current: string,
): History {
  const versions = [version, ...(history?.versions ?? [])]
  const previous = history?.current === version.value ? history.undo : []
  const undo = version.action === 'undo' ? previous.slice(1) : [version, ...previous]
  return { current, versions: versions.slice(0, LIMIT), undo: undo.slice(0, LIMIT) }
}

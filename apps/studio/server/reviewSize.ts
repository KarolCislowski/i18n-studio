export const reviewBodyLimit = 1024 * 1024

const occurrenceId = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/

// UUIDs and their JSON delimiters are ASCII in both request formats.
export function selectionSize(input: unknown) {
  if (!input || typeof input !== 'object' || !('ids' in input)) return 0
  const { ids } = input
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string' && occurrenceId.test(id)))
    return 0
  return JSON.stringify(ids).length - 2
}

import { requestEntry, type Entry } from '../../shared/catalog'

export function createDraftSaver() {
  const localRevisions = new Map<string, string>()
  return async function saveDraft(locale: string, key: string, entry: Entry, value: string) {
    let base = entry
    const revision = localRevisions.get(locale)
    // A sibling draft may have changed the file. Only adopt a signed entry
    // from our own last save and only if this translation is still unchanged.
    if (revision && revision !== entry.revision) {
      const current = await requestEntry(locale, key)
      if (current.revision === revision && current.value === entry.value) base = current
    }
    const updated = await requestEntry(locale, key, { ...base, value })
    localRevisions.set(locale, updated.revision)
    return updated
  }
}

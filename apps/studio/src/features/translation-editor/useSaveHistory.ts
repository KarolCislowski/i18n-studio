import { useState } from 'react'
import type { Entry } from '../../shared/catalog'
import { createDraftSaver } from './createDraftSaver'
import { recordSave, type History, type Version } from './history'

export function useSaveHistory() {
  const [save] = useState(createDraftSaver)
  const [records, setRecords] = useState(() => new Map<string, History>())
  return function forMessage(locale: string, messageKey: string): MessageHistory {
    const id = JSON.stringify([locale, messageKey])
    return {
      history: records.get(id),
      async persist(entry, value, action) {
        const updated = await save(locale, messageKey, entry, value)
        const version = { value: entry.value, replacedAt: Date.now(), action }
        setRecords((previous) =>
          new Map(previous).set(id, recordSave(previous.get(id), version, updated.value)),
        )
        return updated
      },
    }
  }
}
export type MessageHistory = {
  history: History | undefined
  persist: (entry: Entry, value: string, action: Version['action']) => Promise<Entry>
}

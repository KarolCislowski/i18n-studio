import { useState, useEffect } from 'react'
import { listCatalog, type CatalogRow } from '../../shared/catalog'
import type { NewMessage } from './CreateDialog'

export function useExplorer() {
  const [rows, setRows] = useState<CatalogRow[]>([])
  const [dialog, setDialog] = useState<NewMessage | null>(null)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let current = true
    listCatalog()
      .then((data) => {
        if (current) {
          setRows(data)
          setError(false)
        }
      })
      .catch(() => {
        if (current) setError(true)
      })
    return () => {
      current = false
    }
  }, [revision])
  function update({ key, locale }: NewMessage, value: string) {
    setRows((previous) => {
      const row = previous.find((item) => item.key === key)
      if (row?.values[locale] === value) return previous
      const updated = { key, values: { ...row?.values, [locale]: value } }
      return [...previous.filter((item) => item.key !== key), updated].sort((a, b) =>
        a.key.localeCompare(b.key),
      )
    })
  }
  return {
    rows,
    dialog,
    error,
    update,
    setDialog,
    refresh: () => setRevision((count) => count + 1),
  }
}

import type { Candidate } from '../../shared/candidate'
import { useState, useEffect, useCallback } from 'react'
import { listCatalog, type CatalogRow } from '../../shared/catalog'
import type { NewMessage, CreateDraft } from './CreateDialog'

export function useExplorer() {
  const [rows, setRows] = useState<CatalogRow[]>([])
  const [dialog, setDialog] = useState<CreateDraft | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let current = true
    listCatalog()
      .then((data) => {
        if (current) {
          setRows(data)
          setError('')
        }
      })
      .catch((reason: unknown) => {
        if (current)
          setError(
            reason instanceof Error ? reason.message : 'Cannot load catalogs. Try refreshing.',
          )
      })
    return () => {
      current = false
    }
  }, [revision])
  function update({ key, locale }: NewMessage, value: string) {
    merge({ key, values: { [locale]: value } })
  }
  function merge({ key, values }: CatalogRow) {
    setRows((previous) => {
      const row = previous.find((item) => item.key === key)
      if (row && Object.entries(values).every(([code, value]) => row.values[code] === value))
        return previous
      const updated = { key, values: { ...row?.values, ...values } }
      return [...previous.filter((item) => item.key !== key), updated].sort((a, b) =>
        a.key.localeCompare(b.key),
      )
    })
  }
  const addStatic = useCallback(
    (candidate: Candidate, locale: string) =>
      setDialog((current) => current ?? { key: '', locale, candidate }),
    [],
  )
  return {
    addStatic,
    rows,
    dialog,
    error,
    update,
    merge,
    setDialog,
    refresh: () => setRevision((count) => count + 1),
  }
}

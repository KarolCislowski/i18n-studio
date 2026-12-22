import type { Candidate } from '../../shared/candidate'
import { useState, useEffect, useCallback } from 'react'
import { catalogOnly } from '../../shared/project'
import { textExclusions, listCatalog, type CatalogRow } from '../../shared/catalog'
import type { NewMessage, CreateDraft } from './CreateDialog'

export function useExplorer() {
  const [ready, setReady] = useState(false)
  const [rows, setRows] = useState<CatalogRow[]>([])
  const [dialog, setDialog] = useState<CreateDraft | null>(null)
  const [error, setError] = useState('')
  const [excluded, setExcluded] = useState<string[]>([])
  const [exclusionError, setExclusionError] = useState('')
  useEffect(() => {
    if (catalogOnly) return
    let current = true
    textExclusions()
      .then((ids) => {
        if (current) setExcluded(ids)
      })
      .catch((reason: Error) => {
        if (current) setExclusionError(reason.message)
      })
    return () => {
      current = false
    }
  }, [])
  async function exclude(occurrence: string, excluded: boolean) {
    setExcluded(await textExclusions({ occurrence, excluded }))
    setExclusionError('')
  }
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let current = true
    listCatalog()
      .then((data) => {
        if (current) {
          setRows(data)
          setReady(true)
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
    excluded,
    exclude,
    exclusionError,
    async restore(id: string) {
      try {
        await exclude(id, false)
      } catch (e) {
        setExclusionError((e as Error).message)
      }
    },
    addStatic,
    ready,
    rows,
    dialog,
    error,
    update,
    merge,
    setDialog,
    refresh: () => setRevision((count) => count + 1),
  }
}

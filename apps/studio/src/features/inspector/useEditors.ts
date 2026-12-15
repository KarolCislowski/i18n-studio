import { useEffect, useState } from 'react'
import { locales } from '../../shared/languages'
import type { InspectorSelection } from './selection'

export type EditorId = { key: string; locale: string }

function same(a: EditorId, b: EditorId) {
  return a.key === b.key && a.locale === b.locale
}

function initialVisit(selection: InspectorSelection | null) {
  const locale = selection?.editRequest?.locale ?? selection?.locale
  return {
    key: selection?.key,
    preview: selection?.locale,
    request: selection?.editRequest,
    languages: locale ? [locale] : [],
  }
}

function visit(languages: string[], locale: string) {
  return [...languages.filter((code) => code !== locale), locale]
}

export function useEditors(selection: InspectorSelection | null) {
  const [current, setCurrent] = useState(() => initialVisit(selection))
  const [drafts, setDrafts] = useState<EditorId[]>([])
  if (current.key !== selection?.key || current.preview !== selection?.locale) {
    setCurrent(initialVisit(selection))
  } else if (current.request !== selection?.editRequest) {
    const request = selection?.editRequest
    setCurrent({
      ...current,
      request,
      languages: request ? visit(current.languages, request.locale) : current.languages,
    })
  }
  const editing = current.languages.at(-1) ?? ''
  const hasDrafts = drafts.length > 0
  useEffect(() => {
    if (!hasDrafts) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasDrafts])

  // Keep dirty editors mounted with their original revision, even outside the selected key.
  const editors = [...drafts]
  if (selection) {
    for (const locale of current.languages) {
      const id = { key: selection.key, locale }
      if (Object.hasOwn(selection.values, locale) && !editors.some((editor) => same(editor, id)))
        editors.push(id)
    }
  }
  return {
    editors,
    drafts,
    editing,
    unsaved: locales.filter((locale) =>
      drafts.some((draft) => draft.key === selection?.key && draft.locale === locale),
    ),
    edit(locale: string) {
      setCurrent((previous) => ({ ...previous, languages: visit(previous.languages, locale) }))
    },
    markDirty(id: EditorId, dirty: boolean) {
      setDrafts((previous) => {
        const rest = previous.filter((editor) => !same(editor, id))
        return dirty ? [...rest, id] : rest
      })
    },
  }
}

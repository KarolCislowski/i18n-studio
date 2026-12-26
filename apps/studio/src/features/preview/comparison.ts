import type { MediaMarket } from '../media'
import { useRef, useState } from 'react'
import { locales } from '../../shared/languages'
import { project } from '../../shared/project'
import { isLanguageState } from '../language-preview'
import { isSelection } from '../inspector'

export function comparisonUrl(url: string, locale: string) {
  const target = new URL(url)
  target.searchParams.set('__i18nLanguage', locale)
  return target.href
}

export function useComparison(options: MediaMarket[], clearMedia: () => void) {
  const [ids, setIds] = useState<string[]>([])
  const markets = ids.map((id) => (options.some((item) => item.id === id) ? id : ''))
  const [languages, setLanguages] = useState<string[]>([])
  const [revisions, setRevisions] = useState<number[]>([])
  const frames = useRef(new Map<number, HTMLIFrameElement>())
  const source = useRef(0)
  const [unavailable, setUnavailable] = useState<number[]>([])
  function toggleGrid() {
    clearMedia()
    if (languages.length > 2) {
      const retained =
        source.current > 1 ? [languages[0], languages[source.current]] : languages.slice(0, 2)
      setIds([markets[0] ?? '', markets[source.current > 1 ? source.current : 1] ?? ''])
      source.current = Math.min(source.current, 1)
      setLanguages(retained.filter((item): item is string => !!item))
      setUnavailable([])
    } else {
      setLanguages(
        [...languages, ...locales.filter((code) => !languages.includes(code))].slice(0, 4),
      )
    }
  }
  function post(index: number, data: unknown) {
    frames.current.get(index)?.contentWindow?.postMessage(data, project.appOrigin)
  }
  function broadcast(data: unknown, except?: number) {
    for (const index of frames.current.keys()) if (index !== except) post(index, data)
  }
  function send(data: unknown) {
    if (
      data &&
      typeof data === 'object' &&
      'type' in data &&
      (data.type === 'i18n:inspect' ||
        data.type === 'i18n:pin' ||
        data.type === 'i18n:exclusions' ||
        data.type === 'i18n:prepare-message' ||
        data.type === 'i18n:cancel-message')
    )
      broadcast(data)
    else post(source.current, data)
  }
  function receive(
    event: MessageEvent<unknown>,
    active: boolean,
    followRoute: (path: unknown, kind?: unknown) => boolean,
    key?: string,
    excluded: string[] = [],
  ) {
    const index = languages.findIndex(
      (_, i) => frames.current.get(i)?.contentWindow === event.source,
    )
    if (index < 0 || event.origin !== project.appOrigin) return false
    const data = event.data
    if (isLanguageState(data)) {
      if (data.mode !== languages[index] || !data.comparison) {
        setUnavailable((previous) => (previous.includes(index) ? previous : [...previous, index]))
        return false
      }
      setUnavailable((previous) =>
        previous.includes(index) ? previous.filter((i) => i !== index) : previous,
      )
      post(index, { type: 'i18n:inspect', active })
      if (active && key) post(index, { type: 'i18n:highlight', key })
      return index === source.current
    }
    if (
      data &&
      typeof data === 'object' &&
      'type' in data &&
      data.type === 'i18n:route' &&
      'path' in data
    ) {
      if (followRoute(data.path, 'kind' in data ? data.kind : undefined)) {
        // Ordinary app links can drop the per-frame locale. Reload that pane too.
        const retained =
          typeof data.path === 'string' &&
          new URL(data.path, project.appOrigin).searchParams.get('__i18nLanguage') ===
            languages[index] &&
          (new URL(data.path, project.appOrigin).searchParams.get('__i18nMarket') ?? '') ===
            (markets[index] ?? '')
        setRevisions((previous) =>
          languages.map((_, i) => (previous[i] ?? 0) + (retained && index === i ? 0 : 1)),
        )
      }
      return false
    }
    if (unavailable.includes(index)) return false
    if (isSelection(data, locales)) {
      if (data.locale !== languages[index]) return false
      source.current = index
      broadcast({ type: 'i18n:inspect', active: true }, index)
      broadcast({ type: 'i18n:highlight', key: data.key }, index)
      return true
    }
    if (!data || typeof data !== 'object' || !('type' in data)) return false
    if (
      data.type === 'i18n:scroll' &&
      'ratio' in data &&
      typeof data.ratio === 'number' &&
      data.ratio >= 0 &&
      data.ratio <= 1
    ) {
      broadcast({ type: 'i18n:scroll', ratio: data.ratio }, index)
      return false
    }
    if (data.type === 'i18n:keys' && index !== source.current)
      post(index, { type: 'i18n:exclusions', ids: excluded })
    if (data.type === 'i18n:escape') broadcast({ type: 'i18n:inspect', active: false })
    if (data.type === 'i18n:media') {
      if (!active || !('locale' in data) || data.locale !== languages[index]) return false
      source.current = index
      return true
    }
    if (data.type === 'i18n:static') return 'locale' in data && data.locale === languages[index]
    return index === source.current
  }
  return {
    languages,
    markets,
    selectedMarket: () => markets[source.current] ?? '',
    changeMarket(index: number, id: string) {
      clearMedia()
      setIds(languages.map((_, i) => (i === index ? id : (markets[i] ?? ''))))
    },
    revisions,
    unavailable,
    toggleGrid,
    send,
    receive,
    register(index: number, frame: HTMLIFrameElement | null) {
      if (frame) frames.current.set(index, frame)
      else frames.current.delete(index)
    },
    toggle(current: string, market: string) {
      setIds([market, market])
      source.current = 0
      setUnavailable([])
      setLanguages(
        languages.length ? [] : [current, locales.find((code) => code !== current) ?? current],
      )
    },
    change(index: number, locale: string) {
      clearMedia()
      setUnavailable((previous) => previous.filter((i) => i !== index))
      setLanguages((previous) => previous.map((lang, i) => (i === index ? locale : lang)))
    },
  }
}

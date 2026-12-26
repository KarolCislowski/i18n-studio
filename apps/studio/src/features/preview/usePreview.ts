import { readTarget, type MediaTarget } from '../media-inspector/target'
import { useMarkets } from './useMarkets'
import { createHistory } from './history'
import { previewRoute } from './route'
import { useComparison } from './comparison'
import type { RegionalSettings } from 'dev-i18n-studio'
import { previewUrl } from './pseudolocalization'
import { isCandidate, type Candidate } from '../../shared/candidate'
import { useCallback, useEffectEvent, useEffect, useRef, useState } from 'react'
import { isLanguageState, type LanguageState } from '../language-preview'
import { isSelection, type InspectorSelection } from '../inspector'

import { project, catalogOnly } from '../../shared/project'
import { locales } from '../../shared/languages'
const origin = project.appOrigin

export function usePreview(
  onStatic: (text: Candidate, locale: string) => void,
  excluded: string[],
  onInspect: () => void,
  initialView: string,
  initialLanguage: string,
) {
  const [pinned, pin] = useState(false)
  const [media, setMedia] = useState<MediaTarget>()
  const restore = useRef(initialLanguage)
  const [version, setVersion] = useState(0)
  const { markets, market, selectMarket } = useMarkets(version)
  const comparison = useComparison(markets, () => setMedia(undefined))
  const comparing = comparison.languages.length > 0
  const [history, setHistory] = useState(() => createHistory(initialView))
  const { route, back, forward } = history
  const [pseudo, setPseudo] = useState('off')
  const [regional, setRegional] = useState<RegionalSettings>()
  const [requestSample, setRequestSample] = useState<string>()
  const url = origin + route
  const frame = useRef<HTMLIFrameElement>(null)
  const pendingFocus = useRef<string | null>(null)
  const external = useRef<Window | null>(null)
  const [detached, setDetached] = useState(false)
  const [selection, setSelection] = useState<InspectorSelection | null>(null)
  const [language, setLanguage] = useState<LanguageState | null>(null)
  const [active, setActive] = useState(false)
  const [texts, setTexts] = useState<Candidate[]>([])
  const [sampleKeys, setSampleKeys] = useState<string[]>([])
  const key = selection?.key
  const locale = selection?.locale
  const showSample = useCallback(
    (text: string | null) => {
      frame.current?.contentWindow?.postMessage({ type: 'i18n:sample', key, locale, text }, origin)
    },
    [key, locale],
  )
  const [keys, setKeys] = useState<string[]>([])
  const [error, setError] = useState('')
  function send(data: unknown) {
    if (catalogOnly) return
    if (comparing) return comparison.send(data)
    const target = external.current ?? frame.current?.contentWindow
    if (!target || target.closed) {
      setError('Preview closed. Reload to reconnect.')
      return
    }
    target.postMessage(data, origin)
  }
  const syncPin = useEffectEvent(() => {
    if (language) send({ type: 'i18n:pin', pinned })
  })
  useEffect(() => syncPin(), [language, pinned])
  const syncExclusions = useEffectEvent(() => {
    if (texts.length) send({ type: 'i18n:exclusions', ids: excluded })
  })
  useEffect(() => syncExclusions(), [excluded, texts])
  function open(outside = false, path = route) {
    load(history.visit(path), outside)
  }
  function load(destination: typeof history, outside = false) {
    const target = outside ? window.open(origin + destination.route, '_blank') : null
    if (outside && !target) {
      setError('Allow pop-ups to open the external preview.')
      return
    }
    pendingFocus.current = null
    pin(false)
    external.current = target
    setRequestSample(undefined)
    setMedia(undefined)
    setDetached(outside)
    setVersion((v) => v + 1)
    setError('')
    setLanguage(null)
    setKeys([])
    setSampleKeys([])
    setTexts([])
    setActive(false)
    if (outside || destination.route !== route) setSelection(null)
    setHistory(destination)
  }
  useEffect(() => {
    if (catalogOnly || language) return
    const timer = setTimeout(
      () => setError('Preview unavailable. Check the application server or open externally.'),
      10000,
    )
    return () => clearTimeout(timer)
  }, [version, language])
  function followRoute(path: unknown, kind?: unknown) {
    const next = previewRoute(path, origin)
    if (!next || next === route) return false
    if (next.split('#')[0] !== route.split('#')[0]) {
      pin(false)
      pendingFocus.current = null
      setSelection(null)
      setMedia(undefined)
    }
    setHistory((current) => current.visit(next, kind))
    return true
  }
  const receive = useEffectEvent((event: MessageEvent<unknown>) => {
    const target = external.current ?? frame.current?.contentWindow
    if (comparing) {
      if (!comparison.receive(event, active, followRoute, key, excluded)) return
    } else if (!target || event.source !== target || event.origin !== origin) return
    const data = event.data
    if (isLanguageState(data)) {
      const preferred = restore.current
      restore.current = ''
      if (preferred && !comparing && preferred !== data.mode)
        send({ type: 'i18n:preview', mode: preferred })
      if (media) pin(false)
      setMedia(undefined)
      setLanguage(data)
      setError('')
      const locale = data.mode === 'profile' ? data.profileLocale : data.mode
      setSelection((current) =>
        current && current.locale !== locale
          ? {
              type: current.type,
              key: current.key,
              values: current.values,
              locale,
              ...(current.parts ? { parts: current.parts } : {}),
            }
          : current,
      )
    } else if (isSelection(data, locales)) {
      if (pinned) return
      setMedia(undefined)
      onInspect()
      const { type, key, locale, values, parts } = data
      if (comparing) setLanguage((current) => (current ? { ...current, mode: locale } : current))
      setSelection({ type, key, locale, values, ...(parts ? { parts } : {}) })
    } else if (data && typeof data === 'object' && 'type' in data) {
      if (!pinned && active && data.type === 'i18n:media') {
        const target = readTarget(data, locales, comparing ? comparison.selectedMarket() : market)
        if (target) {
          pendingFocus.current = null
          setSelection(null)
          setMedia(target)
          onInspect()
        }
      }
      if (data.type === 'i18n:route' && 'path' in data && typeof data.path === 'string') {
        if (
          followRoute(data.path, 'kind' in data ? data.kind : undefined) &&
          market &&
          !detached &&
          new URL(data.path, origin).searchParams.get('__i18nMarket') !== market
        )
          setVersion((v) => v + 1)
      }
      if (
        data.type === 'i18n:keys' &&
        'keys' in data &&
        Array.isArray(data.keys) &&
        data.keys.every((key) => typeof key === 'string')
      ) {
        setTexts(
          'texts' in data && Array.isArray(data.texts) && data.texts.every(isCandidate)
            ? data.texts
            : [],
        )
        setSampleKeys(
          'sampleKeys' in data &&
            Array.isArray(data.sampleKeys) &&
            data.sampleKeys.every((item) => typeof item === 'string')
            ? data.sampleKeys
            : [],
        )
        setKeys(data.keys)
        const pending = pendingFocus.current
        pendingFocus.current = null
        if (pending && data.keys.includes(pending)) send({ type: 'i18n:focus', key: pending })
      }
      if (
        !pinned &&
        data.type === 'i18n:static' &&
        'text' in data &&
        isCandidate(data.text) &&
        !excluded.includes(data.text.location?.occurrence ?? '') &&
        'locale' in data &&
        typeof data.locale === 'string' &&
        locales.includes(data.locale)
      ) {
        setMedia(undefined)
        onStatic(data.text, data.locale)
      }
      if (data.type === 'i18n:mode' && 'active' in data && typeof data.active === 'boolean')
        setActive(data.active)
    }
  })
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      !document.querySelector('dialog[open], :popover-open')
    )
      send({ type: 'i18n:inspect', active: false })
  })
  useEffect(() => {
    if (catalogOnly) return
    window.addEventListener('message', receive)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('message', receive)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  return {
    market,
    markets,
    changeMarket(id: string) {
      selectMarket(id)
      open()
    },
    pinned,
    pin,
    focusPart(key: string) {
      pin(false)
      send({ type: 'i18n:focus', key })
    },
    media,
    comparing,
    canCompare:
      !detached &&
      (comparing || Boolean(language?.comparison && (locales.length > 1 || markets.length))),
    comparison,
    toggleComparison() {
      comparison.toggle(
        language?.mode === 'profile'
          ? language.profileLocale
          : (language?.mode ?? locales[0] ?? ''),
        market,
      )
      open()
    },
    showSample:
      !comparing && !detached && key && sampleKeys.includes(key)
        ? {
            local: showSample,
            ...(language?.requestSampleKeys?.includes(key) && !regional && pseudo === 'off'
              ? { server: { active: !!requestSample, render: setRequestSample, key, locale } }
              : {}),
          }
        : undefined,
    route,
    recent: history.recent,
    clearHistory: () => setHistory(createHistory(route)),
    back: !detached && back ? () => load(back()) : undefined,
    forward: !detached && forward ? () => load(forward()) : undefined,
    renderingSample: !!requestSample,
    url: previewUrl(url, pseudo, regional, requestSample),
    regional,
    changeRegional(settings: RegionalSettings | undefined) {
      setRegional(settings)
      open()
    },
    pseudo,
    changePseudo(mode: string) {
      setPseudo(mode)
      open()
    },
    frame,
    version,
    detached,
    selection,
    language,
    active,
    keys,
    texts,
    error,
    send,
    async withPreviewMessage<T>(
      key: string,
      values: Record<string, string>,
      save: () => Promise<T>,
    ) {
      const id = crypto.randomUUID()
      send({ type: 'i18n:prepare-message', id, key, values })
      try {
        return await save()
      } catch (error) {
        send({ type: 'i18n:cancel-message', id })
        throw error
      }
    },
    open,
    filesChanged() {
      setSelection(null)
      open()
    },
    keyChanged(changed: string, mergedInto?: string) {
      if (selection?.key === changed || selection?.key === mergedInto) setSelection(null)
      open()
    },
    selectKey(key: string, values: Record<string, string>, editing?: string) {
      pin(false)
      setMedia(undefined)
      const locale =
        language && (language.mode === 'profile' ? language.profileLocale : language.mode)
      setSelection({
        type: 'i18n:select',
        ...(editing ? { editRequest: { locale: editing } } : {}),
        key,
        values,
        locale: locale ?? Object.keys(values)[0] ?? locales[0] ?? '',
      })
      if (editing) {
        pendingFocus.current = null
        if (active) send({ type: 'i18n:inspect', active: false })
        return
      }
      pendingFocus.current = keys.length ? null : key
      if (keys.includes(key)) send({ type: 'i18n:focus', key })
      else if (active) send({ type: 'i18n:inspect', active: false })
    },
    updateValue({ key, locale }: { key: string; locale: string }, value: string) {
      setSelection((current) =>
        current?.key === key
          ? { ...current, values: { ...current.values, [locale]: value } }
          : current,
      )
    },
  }
}

import { inspectedMedia, mediaHint } from './inspectMedia.js'
import { renderedText } from './renderedText.js'
import { watchRoute } from './route.js'
import { scrollSync } from './scrollSync.js'
import { attributes, elementParts, inspectable, markers, references } from './elementParts.js'
import { isSampleRequest } from './preview.js'
import { createSampleText } from './sampleText.js'
import { isOccurrence, isLocation, type Candidate } from './location.js'
import { studioWindow } from './studioWindow.js'
export type Connection = {
  origin: string
  locale: string
  catalogs: Record<string, unknown>
  renderedCatalog?: unknown
}
function readValues(key: string, catalogs: Connection['catalogs']) {
  const values: Record<string, string> = {}
  for (const [locale, messages] of Object.entries(catalogs)) {
    let value: unknown = messages
    for (const part of key.split('.')) {
      if (!value || typeof value !== 'object' || !Object.hasOwn(value, part)) {
        value = undefined
        break
      }
      value = Reflect.get(value, part)
    }
    if (typeof value === 'string') values[locale] = value
  }
  return values
}

function staticCopy(node: HTMLElement): Candidate | undefined {
  if (
    !node.hasAttribute('data-i18n-static') ||
    node.isContentEditable ||
    node.closest('[data-i18n-key], :not(html)[translate="no"], [hidden]') ||
    !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  )
    return
  const text = node.textContent?.trim()
  if (!text) return
  const marker = node.dataset.i18nStatic
  if (marker) {
    try {
      const location: unknown = JSON.parse(marker)
      if (isLocation(location)) {
        if ('expected' in location) {
          if (
            location.expected !== text.replace(/\s+/gu, ' ') ||
            node.querySelector(
              '[data-i18n-key], [data-i18n-static], [translate="no"], [hidden], [contenteditable]',
            )
          )
            return
          const { expected, ...source } = location
          return { text: expected, location: source }
        }
        if (!node.childElementCount) return { text, location }
        return
      }
    } catch {
      /* Allow a catalog-only entry for invalid metadata. */
    }
  }
  if (!node.childElementCount) return { text }
}

export function connectStudio({ origin, locale, catalogs, renderedCatalog }: Connection) {
  const studio = studioWindow()
  if (!studio) return
  const rendered = renderedText(renderedCatalog ?? catalogs[locale])
  const host = studio
  const route = watchRoute(host, origin)
  const samples = host === window.parent ? createSampleText() : null
  const scroll =
    host === window.parent && new URL(location.href).searchParams.has('__i18nLanguage')
      ? scrollSync(host, origin)
      : null
  let located: HTMLElement | undefined
  let pinned = false
  let selected: HTMLElement | undefined
  let selectedKey: string | undefined
  const elements = () =>
    Array.from(document.querySelectorAll<HTMLElement>(inspectable)).filter(
      (node) => node.getClientRects().length,
    )
  function publish() {
    // Also cover client routers in browsers without the Navigation API.
    route.publish()
    const visible = elements()
    const sampleKeys = samples?.sync(visible) ?? []
    const keys = [...new Set(visible.flatMap((node) => elementParts(node).map((part) => part.key)))]
    const candidates = new Map<string, Candidate>()
    const inspecting = document.body.classList.contains('inspecting')
    if (inspecting && pinned && selectedKey && !selected?.isConnected) {
      const replacement = visible.find((node) =>
        elementParts(node).some((part) => part.key === selectedKey),
      )
      if (replacement) select(replacement, selectedKey, true)
    }
    for (const node of document.querySelectorAll<HTMLElement>('[data-i18n-static]')) {
      const candidate = staticCopy(node)
      node.toggleAttribute('data-studio-copy', inspecting && !!candidate)
      if (candidate) candidates.set(JSON.stringify(candidate.location ?? candidate.text), candidate)
    }
    const texts = [...candidates.values()]
    if (inspecting) texts.push(...rendered.scan())
    else rendered.clear()
    host.postMessage({ type: 'i18n:keys', keys, texts, sampleKeys }, origin)
  }
  const hint = mediaHint()
  function inspect(active: boolean) {
    if (!active) hint.clear()
    document.body.classList.toggle('inspecting', active)
    if (!active) selected?.removeAttribute('data-studio-selected')
    host.postMessage({ type: 'i18n:mode', active }, origin)
  }
  function select(node: HTMLElement, requested?: string, silent = false) {
    const parts = elementParts(node)
    const key = requested ?? parts[0]?.key
    if (!key) return
    selected?.removeAttribute('data-studio-selected')
    selected = node
    selectedKey = key
    node.setAttribute('data-studio-selected', '')
    if (silent) return
    host.postMessage(
      { type: 'i18n:select', locale, key, parts, values: readValues(key, catalogs) },
      origin,
    )
  }
  function receive(event: MessageEvent<unknown>) {
    if (event.origin !== origin || event.source !== host) return
    const data = event.data
    if (!data || typeof data !== 'object' || !('type' in data)) return
    if (
      samples &&
      isSampleRequest(data, locale) &&
      Object.hasOwn(readValues(data.key, catalogs), locale)
    )
      samples.update(data, elements())
    if (data.type === 'i18n:pin' && 'pinned' in data && typeof data.pinned === 'boolean')
      pinned = data.pinned
    if (data.type === 'i18n:inspect' && 'active' in data && typeof data.active === 'boolean')
      inspect(data.active)
    if (
      data.type === 'i18n:exclusions' &&
      'ids' in data &&
      Array.isArray(data.ids) &&
      data.ids.every(isOccurrence)
    ) {
      const excluded = new Set(data.ids)
      for (const node of document.querySelectorAll<HTMLElement>('[data-i18n-static]')) {
        const id = staticCopy(node)?.location?.occurrence
        node.toggleAttribute('data-studio-excluded', !!id && excluded.has(id))
      }
    }
    if (data.type === 'i18n:locate' && 'occurrence' in data) {
      located?.removeAttribute('data-studio-located')
      located = undefined
      if (isOccurrence(data.occurrence)) {
        for (const node of document.querySelectorAll<HTMLElement>(
          '[data-i18n-static]:not([data-studio-excluded])',
        )) {
          if (staticCopy(node)?.location?.occurrence !== data.occurrence) continue
          located = node
          node.setAttribute('data-studio-located', '')
          node.scrollIntoView({ block: 'center', inline: 'nearest' })
          break
        }
      }
    }
    if (data.type === 'i18n:scroll' && 'ratio' in data) scroll?.apply(data.ratio)
    if (
      (data.type === 'i18n:focus' || data.type === 'i18n:highlight') &&
      'key' in data &&
      typeof data.key === 'string'
    ) {
      const matches = (node: HTMLElement) =>
        elementParts(node).some((part) => part.key === data.key)
      const target =
        selected?.getClientRects().length && matches(selected) ? selected : elements().find(matches)
      if (data.type === 'i18n:highlight') {
        selected?.removeAttribute('data-studio-selected')
        if (target) select(target, data.key, true)
        return
      }
      if (target) {
        inspect(true)
        target.scrollIntoView({ block: 'center' })
        select(target, data.key)
      }
    }
  }
  function click(event: MouseEvent) {
    if (!document.body.classList.contains('inspecting') || !(event.target instanceof Element))
      return
    const media = inspectedMedia(event.target)
    if (media) {
      const { node, ...info } = media
      event.preventDefault()
      event.stopPropagation()
      if (pinned) return
      selected?.removeAttribute('data-studio-selected')
      selected = node
      selectedKey = undefined
      node.setAttribute('data-studio-selected', '')
      host.postMessage({ type: 'i18n:media', ...info, locale }, origin)
      return
    }
    const target = event.target.closest<HTMLElement>(inspectable + ', [data-i18n-static]')
    if (!target) {
      const match = rendered.hit(event.target, event)
      if (match) {
        event.preventDefault()
        event.stopPropagation()
        if (pinned) return
        host.postMessage({ type: 'i18n:static', text: match, locale }, origin)
      }
      return
    }
    const text = target.hasAttribute('data-studio-excluded') ? undefined : staticCopy(target)
    if (!text && !elementParts(target).length) return
    if (
      target.matches(
        'input:not([type=button],[type=submit],[type=reset],[type=image]),textarea,select',
      )
    ) {
      if (!pinned) select(target)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (pinned) return
    if (text) host.postMessage({ type: 'i18n:static', text, locale }, origin)
    else select(target)
  }
  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      inspect(false)
      if (scroll) host.postMessage({ type: 'i18n:escape' }, origin)
    }
  }
  let scheduled = 0
  const observer = new MutationObserver(() => {
    if (!document.body.classList.contains('inspecting')) {
      cancelAnimationFrame(scheduled)
      scheduled = 0
      publish()
    } else if (!scheduled)
      scheduled = requestAnimationFrame(() => {
        scheduled = 0
        publish()
      })
  })
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
    attributeFilter: [
      ...markers,
      ...attributes,
      ...references,
      'id',
      'for',
      'data-i18n-static',
      'hidden',
      'aria-hidden',
      'inert',
      'contenteditable',
      'role',
      'translate',
      'class',
      'style',
    ],
  })
  window.addEventListener('message', receive)
  window.addEventListener('resize', publish)
  document.addEventListener('click', click, true)
  document.addEventListener('keydown', escape)
  publish()
  inspect(document.body.classList.contains('inspecting'))
  return () => {
    hint.dispose()
    route.dispose()
    scroll?.dispose()
    observer.disconnect()
    cancelAnimationFrame(scheduled)
    rendered.clear()
    for (const node of document.querySelectorAll('[data-studio-copy]'))
      node.removeAttribute('data-studio-copy')
    samples?.dispose()
    located?.removeAttribute('data-studio-located')
    selected?.removeAttribute('data-studio-selected')
    window.removeEventListener('message', receive)
    window.removeEventListener('resize', publish)
    document.removeEventListener('click', click, true)
    document.removeEventListener('keydown', escape)
  }
}

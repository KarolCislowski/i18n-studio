import { translatedAttributes } from './attributes.js'
import { elementParts } from './elementParts.js'

function sourceUrl(raw: string | null) {
  if (!raw || !URL.canParse(raw, document.baseURI)) return ''
  const url = new URL(raw, document.baseURI)
  if (url.username || url.password) return ''
  const local = url.origin === location.origin
  const src =
    local && url.pathname === '/_next/image'
      ? url.searchParams.get('url')
      : local
        ? url.pathname + url.search + url.hash
        : url.href
  return src && /^(?:\/(?!\/)|https:\/\/)/i.test(src) && src.length <= 4096 ? src : ''
}

function attributes(node: HTMLElement) {
  const parts: ({ label: string; key: string } | { label: string; text: string })[] =
    elementParts(node)
  for (const [name, label] of translatedAttributes) {
    const text = node.getAttribute(name)?.trim()
    if (text && text.length <= 4096 && !node.hasAttribute('data-i18n-' + name))
      parts.push({ label, text })
  }
  const parent = node.parentElement?.closest<HTMLElement>('a,button,[role="button"],[role="link"]')
  if (parent) {
    const control = parent.matches('a,[role="link"]') ? 'Link' : 'Button'
    for (const { key, label } of elementParts(parent)) {
      parts.push({ key, label: control + ' ' + label.toLowerCase() })
    }
  }
  return parts.slice(0, 24)
}

export function inspectedMedia(target: Element) {
  const node = target.closest('img,video,audio')
  if (node instanceof HTMLImageElement || node instanceof HTMLMediaElement) {
    const image = node instanceof HTMLImageElement
    const kind = image ? 'image' : node.localName
    const source = sourceUrl(
      node.currentSrc ||
        node.getAttribute('src') ||
        node.querySelector('source[src]')?.getAttribute('src') ||
        null,
    )
    const resources = []
    if (node instanceof HTMLVideoElement && node.poster)
      resources.push({ label: 'Poster', source: sourceUrl(node.poster) })
    for (const track of node.querySelectorAll('track[src]')) {
      if (resources.length >= 12) break
      resources.push({
        label: track.getAttribute('kind') === 'subtitles' ? 'Subtitles' : 'Track',
        source: sourceUrl(track.getAttribute('src')),
      })
    }
    return { node, kind, source, parts: attributes(node), resources }
  }
  if (!(target instanceof HTMLElement) || target.matches('html,body') || target.textContent?.trim())
    return
  const background = getComputedStyle(target).backgroundImage
  if (!background.includes('url(')) return
  const raw = /^url\("([^"]+)"\)$/.exec(background)?.[1]
  return {
    node: target,
    kind: 'image',
    background: true,
    source: sourceUrl(raw ?? null),
    parts: attributes(target),
    resources: [],
  }
}

export function mediaHint() {
  const hint = document.createElement('span')
  hint.setAttribute('aria-hidden', 'true')
  hint.className = 'studio-media-hint'
  function clear() {
    hint.remove()
  }
  function hover(event: PointerEvent) {
    if (!document.body.classList.contains('inspecting') || !(event.target instanceof Element))
      return
    const media = inspectedMedia(event.target)
    if (!media) return
    const rect = media.node.getBoundingClientRect()
    hint.textContent = media.kind === 'video' ? 'Video' : media.kind === 'audio' ? 'Audio' : 'Image'
    hint.style.left = Math.max(0, Math.min(innerWidth - 70, rect.left)) + 'px'
    hint.style.top = Math.max(0, Math.min(innerHeight - 24, rect.top)) + 'px'
    document.body.append(hint)
  }
  document.addEventListener('pointerover', hover, true)
  document.addEventListener('pointerout', clear, true)
  window.addEventListener('scroll', clear, true)
  return {
    clear,
    dispose() {
      clear()
      document.removeEventListener('pointerover', hover, true)
      document.removeEventListener('pointerout', clear, true)
      window.removeEventListener('scroll', clear, true)
    },
  }
}

import type { Candidate } from './location.js'

const name = 'studio-rendered'
const ignore = [
  '[data-i18n-key]',
  '[data-i18n-static]',
  '[data-studio-excluded]',
  ':not(html)[translate="no"]',
  '[hidden]',
  '[inert]',
  '[aria-hidden="true"]',
  '[contenteditable]',
  '[role="textbox"]',
  'input',
  'textarea',
  'select',
  'option',
  'script',
  'style',
  'template',
  'noscript',
  'code',
  'pre',
  'svg',
  'canvas',
  'nextjs-portal',
].join(',')

function normalized(value: string) {
  return value.trim().replace(/\s+/gu, ' ')
}

function catalogStrings(value: unknown, strings = new Set<string>()) {
  if (typeof value === 'string') strings.add(normalized(value))
  else if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) catalogStrings(entry, strings)
  }
  return strings
}

// Ranges leave React's DOM untouched, even when a text node has siblings or no wrapper.
export function renderedText(catalog: unknown) {
  let translated: Set<string> | undefined
  let ranges = new WeakMap<Element, Range[]>()
  function clear() {
    ranges = new WeakMap()
    CSS.highlights?.delete(name)
  }
  function scan(): Candidate[] {
    translated ??= catalogStrings(catalog)
    ranges = new WeakMap()
    const highlight = typeof Highlight === 'function' ? new Highlight() : undefined
    const labels = new Set<string>()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = normalized(node.nodeValue ?? '')
      if (
        !text ||
        text.length > 500 ||
        !/\p{L}/u.test(text) ||
        translated.has(text) ||
        /^(?:\S+@\S+|https?:\/\/\S+|[A-Z]{3}\s*[\d.,\s]+|[\d.,\s]+\s*[A-Z]{3})$/.test(text)
      )
        continue
      const parent = node.parentElement
      if (!(parent instanceof HTMLElement) || parent.closest(ignore) || parent.isContentEditable)
        continue
      if (
        !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
        getComputedStyle(parent).display !== 'contents'
      )
        continue
      const range = document.createRange()
      range.selectNodeContents(node)
      if (!Array.from(range.getClientRects()).some((rect) => rect.width && rect.height)) continue
      const group = ranges.get(parent) ?? []
      group.push(range)
      ranges.set(parent, group)
      highlight?.add(range)
      labels.add(text)
    }
    if (highlight) CSS.highlights.set(name, highlight)
    return Array.from(labels, (text) => ({ text, rendered: true }))
  }
  function hit(target: Element, event: MouseEvent): Candidate | undefined {
    const group = ranges.get(target)
    if (!group || target.closest(ignore)) return
    const range = group.find((item) =>
      Array.from(item.getClientRects()).some(
        (rect) =>
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom,
      ),
    )
    if (range) return { text: normalized(range.toString()), rendered: true }
  }
  return { scan, hit, clear }
}

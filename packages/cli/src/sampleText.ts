import type { SampleRequest } from './preview.js'

function textNode(element: HTMLElement) {
  if (
    element.isContentEditable ||
    element.closest('script,style,textarea,select,template,noscript') ||
    element.childNodes.length !== 1
  )
    return null
  return element.firstChild instanceof Text ? element.firstChild : null
}

export function createSampleText() {
  let active: SampleRequest | null = null
  const originals = new Map<Text, { original: string; sample: string }>()

  function sync(elements: HTMLElement[]) {
    const keys = new Set<string>()
    const targets = new Set<Text>()
    for (const element of elements) {
      const key = element.dataset.i18nKey
      const node = textNode(element)
      if (!node || !key) continue
      keys.add(key)
      if (active?.key === key) targets.add(node)
    }
    for (const [node, previous] of originals) {
      // A render can replace the application's text while a sample is active.
      if (node.data !== previous.sample) originals.delete(node)
      else if (!targets.has(node)) {
        node.data = previous.original
        originals.delete(node)
      }
    }
    const sample = active?.text
    if (sample != null) {
      for (const node of targets) {
        const original = originals.get(node)?.original ?? node.data
        originals.set(node, { original, sample })
        if (node.data !== sample) node.data = sample
      }
    }
    return [...keys]
  }
  return {
    sync,
    update(request: SampleRequest, elements: HTMLElement[]) {
      if (request.text === null && request.key !== active?.key) return
      active = request.text === null ? null : request
      sync(elements)
    },
    dispose() {
      active = null
      sync([])
    },
  }
}

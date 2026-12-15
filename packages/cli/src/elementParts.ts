import { translatedAttributes } from './attributes.js'

export const attributes = [...translatedAttributes.keys()]
export const markers = ['data-i18n-key', ...attributes.map((name) => 'data-i18n-' + name)]
export const references = ['aria-labelledby', 'aria-describedby']
export const inspectable = [
  ...[...markers, ...references].map((name) => '[' + name + ']'),
  'input',
  'textarea',
  'select',
].join(',')

export function elementParts(node: HTMLElement) {
  const parts: { label: string; key: string }[] = []
  function add(label: string, key?: string | null) {
    if (key && !parts.some((part) => part.key === key && part.label === label))
      parts.push({ label, key })
  }
  function related(label: string, element: HTMLElement) {
    add(label, element.dataset.i18nKey)
    for (const child of element.querySelectorAll<HTMLElement>('[data-i18n-key]')) {
      if (child !== node) add(label, child.dataset.i18nKey)
    }
  }
  add('Text', node.dataset.i18nKey)
  if (
    node instanceof HTMLInputElement ||
    node instanceof HTMLTextAreaElement ||
    node instanceof HTMLSelectElement
  ) {
    for (const label of node.labels ?? []) related('Label', label)
  }
  for (const ref of references) {
    for (const id of node.getAttribute(ref)?.split(/\s+/) ?? []) {
      const element = document.getElementById(id)
      if (element && element !== node)
        related(ref === 'aria-labelledby' ? 'Accessible name' : 'Description', element)
    }
  }
  for (const [name, label] of translatedAttributes) {
    if (node.hasAttribute(name)) add(label, node.getAttribute('data-i18n-' + name))
  }
  return parts
}

import ts from 'typescript'

const excluded = new Set([
  'code',
  'pre',
  'script',
  'style',
  'textarea',
  'template',
  'noscript',
  'title',
  'option',
])

export function skipsStaticText({
  tagName,
  attributes,
}: ts.JsxOpeningElement | ts.JsxSelfClosingElement) {
  return (
    excluded.has(tagName.getText()) ||
    attributes.properties.some((attr) => {
      if (!ts.isJsxAttribute(attr)) return false
      const name = attr.name.getText()
      return (
        name === 'contentEditable' ||
        name === 'data-i18n-key' ||
        name === 'data-i18n-static' ||
        (name === 'translate' &&
          tagName.getText() !== 'html' &&
          attr.initializer &&
          ts.isStringLiteral(attr.initializer) &&
          attr.initializer.text === 'no')
      )
    })
  )
}

export function literalCopy(child: ts.JsxChild) {
  return ts.isJsxText(child)
    ? child.text
    : ts.isJsxExpression(child) && child.expression && ts.isStringLiteralLike(child.expression)
      ? child.expression.text
      : ''
}
export function isStaticCopy(child: ts.JsxChild) {
  const text = literalCopy(child).trim()
  return (
    /\p{L}/u.test(text.replace(/&(?:\w+|#\d+);/g, '')) &&
    !/^(?:[A-Z]{3}\s*[\d.,\s]+|[\d.,\s]+\s*[A-Z]{3})$/.test(text)
  )
}

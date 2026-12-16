import ts from 'typescript'

const roles = new Map(
  Object.entries({
    button: 'Button',
    a: 'Link',
    label: 'Label',
    legend: 'Legend',
    option: 'Option',
    summary: 'Summary',
    p: 'Paragraph',
    li: 'List item',
    th: 'Column header',
    td: 'Table cell',
    h1: 'Heading',
    h2: 'Heading',
    h3: 'Heading',
    h4: 'Heading',
    h5: 'Heading',
    h6: 'Heading',
  }),
)
export function copyContext(node: ts.Node) {
  let role: string | undefined
  let component: string | undefined
  let tag: string | undefined
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isJsxElement(parent)) {
      const opening = parent.openingElement
      const name = opening.tagName.getText()
      tag ??= name
      const attr = opening.attributes.properties.find(
        (prop) => ts.isJsxAttribute(prop) && prop.name.getText() === 'role',
      )
      const explicit =
        attr && ts.isJsxAttribute(attr) && attr.initializer && ts.isStringLiteral(attr.initializer)
          ? attr.initializer.text
          : undefined
      const semantic = explicit ?? name.toLowerCase()
      if (!role || ['button', 'a', 'label', 'link'].includes(semantic))
        role = roles.get(semantic) ?? (semantic === 'link' ? 'Link' : role)
    }
    if (
      ts.isFunctionDeclaration(parent) ||
      ts.isFunctionExpression(parent) ||
      ts.isArrowFunction(parent)
    ) {
      const name =
        parent.name ?? (ts.isVariableDeclaration(parent.parent) ? parent.parent.name : undefined)
      if (name && ts.isIdentifier(name) && /^[A-Z]/.test(name.text)) {
        component = name.text
        break
      }
    }
  }
  return { role: role ?? 'Text', tag, component }
}

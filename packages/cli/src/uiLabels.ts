import ts from 'typescript'

const headings = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6']
const labels = new Set([
  ...headings,
  'Typography',
  'Text',
  'Heading',
  'Title',
  'Subtitle',
  'Paragraph',
  'Button',
  'Link',
  'Label',
  'FormLabel',
  'InputLabel',
  'DialogTitle',
  'DialogContentText',
  'ListItemText',
  'MenuItem',
  'TableCell',
])

// Heading components can be local. Other controls must be explicitly imported.
export function uiLabels(file: ts.SourceFile, mode: 'preview' | 'review' = 'preview') {
  const names = new Set(headings)
  // A reviewed edit can target a component without injecting any new props into it.
  const review = mode === 'review'
  for (const statement of file.statements) {
    if (review && ts.isFunctionDeclaration(statement) && statement.name)
      names.add(statement.name.text)
    if (review && ts.isVariableStatement(statement)) {
      for (const binding of statement.declarationList.declarations)
        if (ts.isIdentifier(binding.name)) names.add(binding.name.text)
    }
    if (!ts.isImportDeclaration(statement)) continue
    const clause = statement.importClause
    if (!clause || clause.isTypeOnly) continue
    if (clause.name && (review || labels.has(clause.name.text))) names.add(clause.name.text)
    const bindings = clause.namedBindings
    if (!bindings || !ts.isNamedImports(bindings)) continue
    for (const item of bindings.elements) {
      if (!item.isTypeOnly && (review || labels.has((item.propertyName ?? item.name).text)))
        names.add(item.name.text)
    }
  }
  return names
}

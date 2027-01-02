import { nativeTranslators } from './i18nextReferences.js'
import { literalCopy } from './staticText.js'
import { occurrenceIds } from './occurrence.js'
import { createHash } from 'node:crypto'
import { relative, isAbsolute, sep } from 'node:path'
import { localTranslators, visitLabels } from './jsx.js'

export type BundlerAdapter = {
  instrument(
    source: string,
    context: {
      root: string
      path: string
      workspaces?: { directory: string; path: string }[]
      watch?: (file: string) => void
    },
  ): string
}

export function createBundler(
  refresh?: (path: string, source: string, root: string, watch?: (file: string) => void) => string,
  native?: { defaultNS: string },
): BundlerAdapter {
  return {
    instrument(source, context) {
      let path = context.path ? relative(context.root, context.path).split(sep).join('/') : ''
      if (context.path && (path.startsWith('../') || isAbsolute(path))) {
        for (const entry of context.workspaces ?? []) {
          const local = relative(entry.directory, context.path).split(sep).join('/')
          if (local && !local.startsWith('../') && !isAbsolute(local)) {
            path = '@workspace/' + entry.path + '/' + local
            break
          }
        }
      }
      const identify = occurrenceIds(path)
      let revision: string | undefined
      const edits: { position: number; attribute: string }[] = []
      visitLabels(
        source,
        (element, child, checker, binding) => {
          const position = element.openingElement.tagName.end
          if (!path || path.startsWith('../') || isAbsolute(path)) {
            edits.push({ position, attribute: 'data-i18n-static=""' })
            return
          }
          revision ??= createHash('sha256').update(source).digest('hex')
          const offset = child.getStart()
          const line = child.getSourceFile().getLineAndCharacterOfPosition(offset).line + 1
          const expected =
            !binding && /^[A-Z]/.test(element.openingElement.tagName.getText())
              ? literalCopy(child).trim().replace(/\s+/gu, ' ')
              : undefined
          const scopes =
            native && source.includes('react-i18next')
              ? nativeTranslators(child, checker(), {
                  options: native,
                  initialized: true,
                  uncertain: false,
                })
              : []
          const namespaces = native
            ? scopes?.length === 0
              ? [native.defaultNS]
              : (scopes?.map((item) => item.prefix) ?? [])
            : source.includes('next-intl') || source.includes('use-intl')
              ? localTranslators(child, checker()).map((item) => item.namespace)
              : []
          const marker = JSON.stringify({
            ...(namespaces.some(Boolean) ? { namespaces } : {}),
            path,
            line,
            offset,
            revision,
            occurrence: identify(child),
            expected,
            binding,
          })
          edits.push({ position, attribute: 'data-i18n-static={' + JSON.stringify(marker) + '}' })
        },
        (position, key, marker) =>
          edits.push({ position, attribute: marker + '={' + JSON.stringify(key) + '}' }),
        path && !path.startsWith('../') && !isAbsolute(path) ? 'instrument' : 'preview',
        native,
      )
      for (const { position, attribute } of edits.reverse()) {
        source = source.slice(0, position) + ' ' + attribute + source.slice(position)
      }
      return context.path && refresh ? refresh(path, source, context.root, context.watch) : source
    },
  }
}

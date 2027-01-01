# React and i18next delivery plan

Studio 1.8 targets existing and new React + Vite applications using react-i18next. Keep one package and wizard. Preserve the application's runtime, catalog syntax and namespace layout. The following stages describe planned work.

## Current behavior in development

The React wizard reads the app manifest without importing application code. It recognizes the core package and React binding together. It flags a missing package, a development-only declaration or a competing runtime. Detection confirms declarations only. It cannot verify the active provider.

Studio does not offer automatic use-intl setup for these apps. Source edits that need an ICU translator are blocked, including edits reviewed before the manifest changed. Keep i18next resources in their original format. The wizard supports native JSON editing. Live application preview is pending.

## Review existing resources

Run `dev-i18n-studio init` in the application workspace. Choose **Check existing setup** on the Project step. For i18next declarations this opens a native resource preview. Check the detected options and the source of each proposal.

| Source    | Example                                 | How Studio maps it                                                                                               |
| --------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Import    | `import cart from './copy/basket.json'` | A literal `resources: {en: {checkout: cart}}` maps the import to English and the checkout namespace.             |
| Backend   | `/assets/lang/{{lng}}/{{ns}}.json`      | Studio checks local files such as `public/assets/lang/pl/cart.json`. It never requests the URL.                  |
| Directory | `public/locales/pl/cart.json`           | The language directory supplies the locale and the filename supplies the namespace.                              |
| Directory | `src/locales/en.json`                   | Review the inferred namespace. Studio suggests a literal defaultNS, the first declared namespace or translation. |

If several files map to one language and namespace, select a file before choosing **Confirm preview**. **Review files** reopens the alternatives. Confirmation filters the preview in memory. Scanning again or closing the wizard clears these choices. Confirmation leaves application settings and files unchanged.

### Edit existing translations

1. In a React + Vite app with both packages in dependencies and no competing runtime, choose **Edit** beside a confirmed file. Other setups remain read-only. Check the path before editing, especially if several files share a language and namespace.
2. Filter by key or saved text. Use **Show more translations** to load another 100 results. A slash separates nested properties. For example, `cart / title` and the quoted property `"cart.title"` can coexist. Studio uses the physical JSON path regardless of key and namespace separators.
3. Edit each existing string separately. To update a Polish context and plural family, filter for `item_female_` and edit `item_female_one`, `item_female_few` and `item_female_many`. Keep every placeholder, including spaces, formatting and escaping flags such as `{{count, number}}` and `{{- name}}`. You can reorder placeholders. Check custom interpolation syntax manually.
4. Expand **Review changes** to see all edits, including hidden results. **Save translations** replaces only the changed string literals in this file. It preserves keys, indentation, line endings and other resources. There is no ICU conversion.
5. **Undo save** restores the exact previous file while it remains open. Leaving the editor, rescanning or restarting ends this undo session. If the file or detected mapping changes externally, copy any draft you need, discard the edits and check the setup again.

The editor skips arrays and non-string values. It rejects duplicate object keys, shared file bindings and links. Limits include 20,000 strings, 64 levels, 8 MiB of expanded key paths and 1 MiB per save request. Use smaller batches for large changes.

### Discovery limits

- With TypeScript installed, the scanner reads common JS and TS entry points including `src/i18n.ts`, `src/i18n/index.ts` and `src/main.tsx`. It recognizes a default i18next import, chained use calls, literal options and same-file constants. It reports explicit ns, defaultNS, keySeparator, nsSeparator and fallbackLng values. Inspect custom initialization, computed options and remote loaders manually.
- Directory suggestions use the [catalog locations](../apps/studio/server/setup/existing.ts) under the selected app. Studio checks local JSON objects and skips links and imports outside that app. The preview contains paths and settings, with no translation values.
- Review warnings for unreadable files, multiple initializers and partial results. The scan limits each source to 512,000 bytes, each resource to 2 MiB and combined reads to 16 MiB. It examines up to 2,000 directory entries and lists up to 500 resources.

## Find translation references

Run `dev-i18n-studio init` in the React + Vite application and choose **Scan project text** on the Project step. For a detected react-i18next pair, the **i18next references** section lists calls separately from untranslated text. Filter by namespace, key, file, component or review reason. The scan includes explicitly enabled shared packages under `@workspace/` and respects directory exclusions. It reads local source without running the application.

```tsx
import { Trans as Message, useTranslation as useText } from 'react-i18next'

export function Cart({ action }: { action: string }) {
  const { t: label } = useText('cart', { keyPrefix: 'summary' })
  return (
    <>
      <h2>{label('title')}</h2>
      <Message ns="common" i18nKey="shipping">
        Free shipping
      </Message>
      <button>{label(action)}</button>
    </>
  )
}
```

With the default separators, **Static references** shows `summary.title` in `cart` and `shipping` in `common`. The fallback inside the message stays out of the untranslated text list. **Needs review** points to the button call with **Dynamic key**. Use the file, line and column to inspect how the application chooses the action.

- Studio follows named and namespace imports, local constant aliases, object and tuple destructuring and direct access to the hook result. It checks lexical scope to distinguish unrelated functions with the same name.
- Literal hook namespaces, the first namespace in a hook list, literal call options, explicit key namespaces, key prefixes and literal Trans attributes are supported. Review dynamic options, competing bindings and Trans elements without explicit keys. When initialization is missing, verify default separators and provide a namespace for unscoped references.
- Results describe source calls. They do not prove that a translation exists, resolve fallback languages, expand plural and context variants or evaluate providers. Check custom hooks, re-exports, cross-file aliases, selectors and runtime reassignment manually.
- The report lists up to 10,000 references and skips entries with keys, namespaces or component names longer than 500 characters. Check the partial-results warning and skipped count. Each scan uses the current detected settings.

## Delivery order

1. **Runtime detection.** Recognize i18next and react-i18next as one family. Distinguish incomplete and mixed declarations. Explain the result in React setup and agent context. Block incompatible ICU adapter selection and automatic source edits, including after a manifest change. Preserve legacy Next.js defaults.
2. **Resource discovery.** Read local configuration without executing project code. Map locales, namespaces, default namespace, separators and fallback settings to JSON files. Preview and confirm uncertain mappings. Report dynamic loaders and unsupported formats.
3. **Catalog editing.** Support nested and flat keys, interpolation, contexts and plural families. Preserve native syntax and untouched files. Test Swedish, Polish and English round trips, conflicts and undo.
4. **Source analysis.** Resolve useTranslation, aliases, t calls, key prefixes and Trans components. Show dynamic or ambiguous references without guessing. Test shared packages.
5. **Preview.** Add a real React playground fixture. Verify Inspect, Compare, language changes, resource refresh and production isolation. Keep existing providers and locale preferences intact.
6. **Wizard.** Connect existing projects and initialize new ones. Review dependency and file changes, apply, restart and undo. Cover workspaces and conflicting edits.
7. **Studio tools.** Verify Creator, repeated text, exclusions, refactoring, media, table editing, import and export, diagnostics and project health against native resources.
8. **Agents and release.** Update skills, CLI checks, illustrated guides and compatibility tests. Verify the packed package with both existing integrations and react-i18next before release approval.

## Completion criteria

Start each stage with a failing behavior test. Cover the successful path and the unsafe case. Record regression results and update the documentation before moving on. Detection alone never authorizes catalog conversion or code generation.

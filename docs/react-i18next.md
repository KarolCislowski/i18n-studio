# React and i18next delivery plan

Studio 1.8 targets existing and new React + Vite applications using react-i18next. Keep one package and wizard. Preserve the application's runtime, catalog syntax and namespace layout. The following stages describe planned work.

## Current behavior in development

The React wizard reads the app manifest without importing application code. It recognizes the core package and React binding together. It flags a missing package, a development-only declaration or a competing runtime. Detection confirms declarations only. It cannot verify the active provider.

Studio keeps native JSON and blocks source edits that require an ICU translator, including edits reviewed before the manifest changed. Use the wizard's resource editor for native translations.

## Set up React and i18next

Run `dev-i18n-studio init` from the application workspace. Automatic setup targets client-rendered TypeScript apps with React 19, React DOM 19, Vite 8 and Studio declared in the app. It expects a direct `createRoot(...).render(...)` in `src/main.tsx` and a literal plugins array in `defineConfig` in `vite.config.ts`.

1. On **Project**, choose **react-i18next** under **Translation runtime** for a fresh app. Run the displayed command in the app workspace, for example `npm install i18next@^25 react-i18next@^16`, then choose **Check dependencies again**. Studio detects an existing pair automatically. Setup leaves package manifests and lockfiles unchanged.
2. Choose **Continue**. For a fresh app, choose the source language and enter any additional languages. For an existing app, check the detected languages, namespaces and file paths. The wizard keeps these mappings fixed.
3. Choose **Review plan**. Select detected views or choose **Add manual view**. Choose **Preview files** and review the entry point, Vite plugin, `i18n-studio.config.ts`, preview wrapper and catalogs. Choose **Apply changes**. If a reviewed file changes before you apply, refresh the plan.
4. Restart development with `dev-i18n-studio dev -- vite --host localhost --port 5173 --strictPort` for the default Vite port. Open Studio at `http://localhost:4400` and change the preview language. Each frame has its own instance, so the app keeps its language preference.
5. To undo setup after a restart, run `dev-i18n-studio init` again and choose **Undo changes**. Recovery checks for later edits before restoring files. Dependencies you installed separately remain installed.

A fresh setup creates `src/shared/i18n/index.ts` and `src/shared/i18n/<locale>.json` for the default `translation` namespace. Both flows add `src/shared/i18n/StudioPreview.tsx` and empty base catalogs in `src/shared/i18n/studio/`. Existing app resources and initialization stay in place.

### Existing app requirements

Use a single initializer in `src/i18n.ts`, `src/i18next.ts`, `src/i18n/index.ts` or `src/shared/i18n/index.ts`. Import it directly from the entry point, for example with `import './i18n'`. An existing outer `I18nextProvider` can sit inside `StrictMode`. Studio places its preview inside the provider.

For example, this initializer uses the same directory for both languages of the shop namespace.

```ts
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './copy/en.json'
import pl from './copy/pl.json'

i18n.use(initReactI18next).init({
  defaultNS: 'shop',
  lng: 'pl',
  resources: { en: { shop: en }, pl: { shop: pl } },
})
```

Each namespace needs its own directory of locally imported `<locale>.json` files with the same languages and string values in nested objects. Automatic setup requires the default key and namespace separators. For custom separators, additional plugins, remote resources or dynamic mappings, use **Check existing setup** to review what Studio can detect before integrating manually.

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

## Extract plain JSX labels

Use a connected React + Vite app with local JSON imports and one feature catalog per namespace. The first segment of the Studio key identifies the namespace. For example, `shop.checkout.back` writes `checkout.back` in the shop files.

1. Choose **Inspect** and click a hardcoded label. Check the suggested key against the component's namespace and key prefix. For a new installation with the default namespace, start keys with `translation.`.
2. Enter the translations and leave **Replace text in component** selected. Choose **Preview changes**. Check the generated call and the JSON changes before choosing **Apply changes**.
3. Switch the preview language to verify the result. Use **File history** to undo the extraction if needed.

For a component with this binding, Studio replaces `<button>Back</button>` with `<button>{label('back')}</button>`.

```tsx
const { t: label } = useTranslation('shop', { keyPrefix: 'checkout' })
```

With no existing translator, Studio can add the import and `const { t } = useTranslation('shop')` to a supported exported synchronous component. The same key then produces `t('checkout.back')`. If multiple bindings match, the namespace is dynamic or the prefix conflicts, check the component before retrying. Studio checks the mapping against the initializer's JSON imports, even when other language files exist nearby.

### Repeated labels and exclusions

Choose **Find repeated text** and select the occurrences that share the same meaning. Review each component before applying a new key or reusing an existing one. For batch changes, supply plain text for every configured language. Studio adds a hook only once per component and preserves excluded JSX labels when the hook changes their position. Use **Exclude from translation** to skip an occurrence and restore it from **Hardcoded text** when needed.

This workflow covers plain labels. For existing interpolation, plural and context entries, use the [native resource editor](#edit-existing-translations). Creator does not generate native argument bindings or plural families yet.

## Rename a native key

Open **Key usage** in a connected project. Studio reads direct calls from `useTranslation` and literal `i18nKey` attributes on `Trans`. It resolves imported aliases, the default namespace, explicit namespace qualifiers and static key prefixes.

1. Filter for the full key, for example `shop.checkout.title`. Choose **Manage shop.checkout.title** and inspect the references. **Review deletion** is unavailable for keys with known or possible uses.
2. Enter `shop.checkout.heading` in **New key** and choose **Review move**. Check the affected language files and each replacement. Keep the namespace and every selected translator's key prefix.
3. Choose **Apply move**. Studio scans again before saving. If a reviewed reference changed, review a fresh preview. Use **File history** to undo the batch.

| Before                                         | After                                            |
| ---------------------------------------------- | ------------------------------------------------ |
| `label('title')` with `keyPrefix: 'checkout'`  | `label('heading')` with the same prefix          |
| `t('shop:checkout.title')`                     | `t('shop:checkout.heading')`                     |
| `<Trans ns="shop" i18nKey="checkout.title" />` | `<Trans ns="shop" i18nKey="checkout.heading" />` |

Use **Split key** to copy translations and change only selected references. **Merge into existing key** checks native interpolation placeholders, including formatting and escaping, before you resolve conflicting values. Review rich text markup manually.

### When a change needs manual review

- A computed key, unknown translator or a translator passed to another function can block changes across the project. Resolve ambiguous references and scan again.
- Automatic refactoring stays within one mapped namespace. Studio blocks detected plural and context families, indirect lookups such as `returnObjects`, and changes in catalogs containing nested `$t(...)` references.
- The scan covers supported source files in the application and enabled shared packages. Check external consumers, custom wrappers and runtime-generated keys separately before removing a key.

## Try the live preview

Run `pnpm dev:i18n:i18next` at the repository root. Open [Studio](http://localhost:4404) and the [checkout](http://localhost:5174) in the same browser.

1. Choose **Polski** directly in the checkout to save a profile preference. Reload Studio and choose **Profile**. The heading reads **Twoje zamówienie**.
2. Select **Inspect** and click the heading. The inspector shows `shop.checkout.title` from an aliased translator with a key prefix. Inspect the shipping line to see `common.shipping` from a Trans element.
3. Choose Swedish in Studio. In [the Swedish catalog](../apps/playground-i18next/src/shared/shop/sv.json), change the title and save. Vite refreshes the preview. Restore the original text after testing.
4. Choose **Compare languages** and check both translations side by side. Switch back to **Profile**. The standalone checkout still uses Polish.

The [Vite plugin](../apps/playground-i18next/vite.config.ts) opts into native markers with `studioVite({ i18next: { defaultNS: 'shop' } })`. Existing use-intl callers keep `studioVite()`. This preview uses the default dot key separator and colon namespace separator, nested JSON objects and one feature catalog per namespace. Match the plugin default to your application's default namespace. A direct static call or Trans must be the only meaningful child of a native HTML element. Dynamic expressions, mixed containers and custom separators require manual review.

The [development wrapper](../apps/playground-i18next/src/shared/i18n/Preview.tsx) creates a separate i18next instance and resource store per frame from the app's initialized instance. The checkout language buttons are disabled inside Studio. Standalone and production builds use the application's provider. The preview fixture demonstrates inspection and resource refresh. Use the wizard's native editor for i18next-specific syntax until the Studio editing tools support it.

Run `pnpm test:i18next` to exercise the development server and the production build on a disposable copy of the development sources.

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

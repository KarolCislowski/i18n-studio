# React and Vite delivery plan

## Product decision

Keep one public package, `dev-i18n-studio`, one `init` wizard and one release cycle. Start with a client-rendered React application built by Vite. Existing Next.js projects keep their imports, scripts and configuration. Separate internal packages are an implementation option. Consumers should never need to choose an adapter package.

Studio stays a development dependency. The app owns its production translation runtime and catalogs. A normal production build must work without the Studio server or its inspection code. React Router is optional. Support manually supplied views even when route discovery cannot infer a URL.

The React playground uses `use-intl`. [Parity tests](../tests/playground/icu.test.ts) compare plurals, ordinals, selections, formatting, rich text and missing keys with next-intl in Swedish, Polish and English. Detect existing runtimes before offering installation. Preserve unsupported projects and explain their options. Full `react-i18next` editing is a separate milestone. Never rewrite its plural suffixes or interpolation as ICU automatically.

## Try the React playground

Run `pnpm dev:i18n:react` at the repository root and open [Studio](http://localhost:4403). The [React shop](http://localhost:5173/shop) uses Vite and ordinary links. Its [four views](../apps/playground-react/i18n-studio.config.ts) are configured manually.

1. Open **Coffee shop** and filter by **Espresso**. Select **Duna** or open **Product details** from Studio.
2. Select **Polski** in the shop, then **Dodaj do koszyka**. Open **Shopping cart** and increase the quantity to two. Delivery becomes free at 250 SEK.
3. Open **Empty cart** to see a sample empty state. Return to **Shopping cart** to find both bags. The test order clears the cart without taking payment.

The shop reads its own Swedish and Polish JSON files. The language and cart persist across page loads in the same tab when session storage is available. If storage is blocked, changes last only on the current page. Choose **Preview language → Polish** in Studio. Select **Profile** to return to the shop preference. Choose **Compare languages** and follow a product link to compare the same product in both languages. Use **Inspect** on the catalog heading to find `views.shop.catalog.title`.

Run `pnpm test:react` with Chromium installed and ports 4403, 5173 and 4173 available. The [browser suite](../tests/playground/react.e2e.ts) checks manual views, shopping, mobile layout, blocked storage and direct navigation in the production build. For the existing Next.js shop, use `pnpm dev:i18n:next` or `pnpm dev:i18n` and open [Studio on port 4400](http://localhost:4400).

## Manual React setup

These steps apply to the development build for 1.7. The published 1.6.0 package lacks the React and Vite entry points. Start with a client-rendered React 19 app, Vite 8, TypeScript and `use-intl` 4. Keep `use-intl` in the app dependencies and Studio in development dependencies.

1. Copy the structure of the [playground configuration](../apps/playground-react/i18n-studio.config.ts). Set the app origin, Studio port, catalog directory, locales and manual views for your app.
2. Add `studioVite()` from `dev-i18n-studio/vite` to the existing Vite plugins. Put it before other JSX transforms. See the [Vite configuration](../apps/playground-react/vite.config.ts).
3. Follow the [provider example](../apps/playground-react/src/shared/i18n/index.tsx). Only import `StudioPreview` from `dev-i18n-studio/react` and the inspection stylesheet when `import.meta.env.DEV` and `import.meta.env.I18N_STUDIO_ORIGIN` are both set. Pass the origin, the profile locale and a stable map of locale codes to messages. Render your own `IntlProvider` using the locale and messages passed to the child function. Outside Studio, render it directly with your app's locale and messages.
4. Use `useTranslations` from `use-intl` with literal namespaces and keys for inspection. Run `dev-i18n-studio dev -- vite --host localhost --port 5173 --strictPort` through a package script, matching the configured app port.

The plugin processes local JSX and TSX files. Dynamic calls can render without an inspectable key. Test production with `vite build` and keep Studio out of your production imports.

## Editing text and media

Run Studio from the React app with `use-intl` declared in its own package.json. The development build uses the app's runtime when introducing a translator and creating media helpers. If both `next-intl` and `use-intl` are declared, review the intended runtime before adding imports. A dependency in a sibling workspace does not select the runtime for this app.

1. Choose **Inspect** and click a hardcoded label. Enter a key and translations, then choose **Create & replace**. Check the JSX and catalog changes before applying. In a supported exported synchronous component, Studio can add `useTranslations()` from `use-intl` or reuse an imported alias. With an existing `useTranslations('cart')`, choose a key such as `cart.pay` to generate `t('pay')`.
2. Choose **Find repeated text** and select individual occurrences by role and component. Review the selection before linking it to one key. To skip a label, select **Exclude from translation** in the creation dialog. Restore it from the excluded list in **Hardcoded text**.
3. Use **Media Library → Discover media** or run `dev-i18n-studio media init` in the configured app. React gets a resolver and a client helper using `useLocale` from `use-intl`. A server helper is only generated for Next.js. Keep any custom helpers and review them manually.
4. Inspect a local image, choose **Link media**, select the correct source occurrence and review the change. The generated call uses `useLocalizedMedia()` and keeps the original URL as a fallback. Set language variants in Media Library and switch preview languages to verify the result. Use **Compare languages** to check text and media side by side.

Automatic hook insertion skips async React components, unsafe callbacks and conflicting bindings. Move the hook into a synchronous component and pass the translated text or resolved URL down when needed. Media rewriting also skips external workspace files. Previewing a change does not edit the application.

The [React browser tests](../tests/playground/react.e2e.ts) edit a dedicated copy of the shop. They check JSX extraction, Compare, selected repetitions, exclusions and image variants. The production preview uses the original shop build.

## View discovery

The [React adapter](../apps/studio/server/integrations/react/routes.ts) can suggest views for setup. The React wizard shows these suggestions on the review screen. Scanning reads source files without importing the app, running the router or writing configuration.

- Without router declarations, the planner suggests Home at `/` if there are no configured views. For a shop using ordinary links, list each screen in `views`.
- With React Router, the scanner recognizes imports from `react-router` and `react-router-dom`. It reads `<Routes>` and `<Route>`, route arrays passed to `createBrowserRouter` or `useRoutes`, and JSX passed through `createRoutesFromElements`. It follows same-file constants, nested routes, pathless layouts and index routes.
- A literal `basename` on an enclosing `BrowserRouter` or in `createBrowserRouter` options prefixes the suggested paths. Check the prefix manually when the router and its routes live in separate modules. Use manual entries for computed paths, imported route arrays, hash routers and memory routers. The scan stops collecting new patterns at 1,000.

The [view planner](../apps/studio/src/features/setup-wizard/reactViews.ts) preserves configured names, order and query strings. A configured path takes precedence over an identical suggestion. Supply public examples in parameter order. Never save tokens or private identifiers in views.

| Pattern                   | Example values    | Preview path            |
| ------------------------- | ----------------- | ----------------------- |
| `/teams/:team/posts/:id?` | `['north']`       | `/teams/north/posts`    |
| `/teams/:team/posts/:id?` | `['north', '42']` | `/teams/north/posts/42` |
| `/files/*`                | `['guide/start']` | `/files/guide/start`    |

Routes with required parameters wait for examples. If the pattern changes after examples are supplied, scan again before planning views.

## React setup wizard

Use the development build for 1.7. Run `dev-i18n-studio init` through the package manager in the app directory. In a monorepo, choose the application workspace that declares React, React DOM, Vite and Studio. A shared lockfile does not select a framework for every app.

1. **Project.** Check the detected versions. When both Next.js and React + Vite are present, choose the framework for this app. If you already have translations, choose **Check existing setup** and connect compatible JSON catalogs for this session. This leaves your provider and routing in place. Review message semantics before editing catalogs from another runtime.
2. **Dependencies.** Automatic React setup targets React 19, React DOM 19 and Vite 8. Declare Studio as a development dependency. Add `use-intl` 4 to application dependencies with your package manager, for example `yarn add use-intl@^4`, then choose **Check dependencies again**. React setup leaves package files and lockfiles unchanged.
3. **Languages.** Enter the source language and optional comma-separated languages. The generated provider uses the source language outside Studio. Connect your application's language preference separately.
4. **Review.** Select detected paths, enter public examples or choose **Add manual view**. With no router, keep Home or replace it with your own paths. Choose **Preview files**. Expand each file to inspect the proposed changes. Review the empty catalogs, provider, Studio configuration and changes to the entry point and Vite plugins.
5. **Apply changes.** Restart development with `dev-i18n-studio dev -- vite --host localhost --port 5173 --strictPort`. Studio uses port 4400. Reopen `init` in the same directory to verify, undo or keep the changes. Later edits, including saved translations, can prevent undo.

Automatic edits expect a named `createRoot` import from `react-dom/client` and a single top-level `createRoot(…).render(<App />)` in `src/main.tsx`. The app may wrap the JSX in StrictMode. The wizard inserts the Studio plugin first in the literal `plugins` array of `export default defineConfig({ plugins: […] })` in `vite.config.ts`. It expects a named `defineConfig` import from `vite`. Use [manual React setup](#manual-react-setup) for custom entry points, existing providers or a nonstandard Vite configuration. Setup does not replace existing catalogs or migrate another translation runtime.

## Agent guidance

Bundle 1.3.0 uses [skills context](agent-skills.md#identify-the-application) to distinguish React + Vite from Next.js. For an existing installation, preview `dev-i18n-studio skills update` in the same workspace. The installed skill files stay unchanged until you confirm the preview. The CLI checks managed file ownership and preserves local edits by blocking conflicting updates.

## Dependency audit

| Boundary               | Current behavior                                                                                                                                                                | Planned change                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package                | The [manifest](../packages/cli/package.json) marks Next.js and React as optional peers. The CLI uses Vite for its own build.                                                    | Keep [installation checks](package-compatibility.md#compatibility-matrix) in both directions when adding live Vite support.                                   |
| Configuration          | [defineConfig](../packages/cli/src/config.ts) shares its public module with Turbopack rules. Only calling the rules activates request tracking.                                 | Preserve both exports. Keep the shared declaration independent of Next.js.                                                                                    |
| Studio and data        | Studio already runs on React and Vite. Core and the JSON adapter handle catalogs, editing and validation.                                                                       | Reuse the editor, history, file protections and JSON format. Check runtime capabilities before offering writes.                                               |
| Browser                | [connectStudio](../packages/cli/src/bridge.ts) collects rendered markers and communicates with the parent. The pseudo helper reads development environment flags.               | Reuse the message protocol. Verify browser execution and explicit development flags in Vite separately from module imports.                                   |
| Preview                | The client entry uses Next navigation. The Next entry uses request cookies and headers. Compare isolates frame languages.                                                       | Let each React frame own its preview state. Keep user preferences unchanged and prevent language leaks across frames.                                         |
| Source instrumentation | The [loader](../packages/cli/src/loader.ts) tracks JSX locations. Refresh injection and translator recognition know next-intl.                                                  | Share location and revision logic. Move bundler hooks and runtime-specific imports behind separate adapters.                                                  |
| Code edits             | First translator insertion, key usage and media rewriting recognize Next.js conventions.                                                                                        | Generate client hooks only in valid component scopes. Report ambiguous edits without modifying files.                                                         |
| Setup                  | [Project detection](../apps/studio/server/setup/analyze.ts) checks Next configuration, app and pages paths. Setup generates Next-specific routes, providers and launch scripts. | Detect framework, build tool and runtime independently in the selected workspace. Show evidence and allow a manual choice. Never load app code for detection. |

## Ordered acceptance criteria

1. **Shared imports.** Compile and run the packed configuration, bridge and pseudo imports without Next.js, Vite or next-intl. Verify the existing Next.js rule assignment and consumers.
2. **Contracts.** Separate framework, bundler, runtime and storage responsibilities. Test unsupported combinations and capability-based UI choices. Keep adapter loading lazy.
3. **Next.js baseline.** Route current App Router and next-intl behavior through the contracts. Preserve Pages Router catalog mode, configured views, URL and server language selection, Compare and recovery.
4. **Packaging.** Install in a clean Vite app without Next.js and a Next.js app without Vite. Check npm, Yarn and pnpm, public types and entry points. Keep the existing root and Next.js imports.
5. **Playgrounds.** Add a React shop with the same translation tasks as the Next.js shop. Expose `pnpm dev:i18n:react` and `pnpm dev:i18n:next`. Keep `pnpm dev:i18n` as the Next.js alias.
6. **React runtime.** Prove ICU plurals, variables, selections, formatting, rich text and fallback parity. Connect the React provider and Vite plugin. Test refresh, locale switching and production exclusion.
7. **Views.** Test an app without routing and a React Router app, including parameters, public sample values, nested routes and manual entries.
8. **Wizard.** Cover new, existing, ambiguous and unsupported integrations, including monorepos. Review file changes and dependencies before applying. Test undo, restart and conflict recovery.
9. **Editing.** Exercise text and media inspection, JSX extraction, repeated text, exclusion, catalog updates, frame isolation and Compare on both stacks.
10. **Agent guidance.** Verify skills detect the chosen integration and avoid Next.js assumptions in React projects.
11. **Release readiness.** Ship illustrated instructions, consumer and production build checks, regression evidence and a reviewed archive. Require separate approval for publication.

For each stage, reproduce the missing behavior first. Finish the acceptance tests, relevant builds and documentation before starting the next stage. Track release evidence separately from planned capabilities.

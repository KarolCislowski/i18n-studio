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

The plugin processes local JSX and TSX files. Dynamic calls can render without an inspectable key. Configure views manually until the wizard supports React. Automated setup and full source editing coverage are later steps. Test production with `vite build` and keep Studio out of your production imports.

## View discovery

The [React adapter](../apps/studio/server/integrations/react/routes.ts) can suggest views for setup. This is an internal planning step. The current wizard still uses Next.js discovery. Scanning reads source files without importing the app, running the router or writing configuration.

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

## Planned wizard choices

Run `yarn add -D dev-i18n-studio` and `yarn dev-i18n-studio init` in the application workspace. The wizard should present its findings before proposing changes. A workspace root may contain both Next.js and Vite. Resolve the selected application's dependencies and scripts before suggesting an integration.

| Evidence                                     | Suggested path                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Next.js App Router                           | Keep the current Next.js and next-intl workflow.                                                              |
| Pages Router or mixed routers                | Preserve the existing catalog connection and review any unsupported changes manually.                         |
| React and Vite without a translation runtime | Offer use-intl. Start with a manual view when no router is present.                                           |
| React Router in a Vite app                   | Suggest discovered routes and ask for examples for dynamic segments.                                          |
| Existing supported runtime                   | Connect existing messages before proposing new files.                                                         |
| Existing unsupported runtime                 | Offer catalog access only when file format and message semantics are compatible. Explain unavailable actions. |
| Conflicting or missing evidence              | Show the evidence and allow a manual choice. Do not write files on detection alone.                           |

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

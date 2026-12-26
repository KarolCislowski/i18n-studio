# React and Vite delivery plan

## Product decision

Keep one public package, `dev-i18n-studio`, one `init` wizard and one release cycle. Start with a client-rendered React application built by Vite. Existing Next.js projects keep their imports, scripts and configuration. Separate internal packages are an implementation option. Consumers should never need to choose an adapter package.

Studio stays a development dependency. The app owns its production translation runtime and catalogs. A normal production build must work without the Studio server or its inspection code. React Router is optional. Support manually supplied views even when route discovery cannot infer a URL.

The target first runtime is `use-intl`, subject to ICU compatibility tests. Detect existing runtimes before offering installation. Preserve unsupported projects and explain their options. Full `react-i18next` editing is a separate milestone. Never rewrite its plural suffixes or interpolation as ICU automatically.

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

Proposed subpaths are `dev-i18n-studio/react` for the provider and `dev-i18n-studio/vite` for the development plugin. These names are reserved for planning and are not exports in 1.6.0.

## Dependency audit

| Boundary               | Current behavior                                                                                                                                                                | Planned change                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package                | The [manifest](../packages/cli/package.json) requires Next.js and React. The CLI uses Vite for its own build.                                                                   | Make framework peers optional and check only the selected integration. Verify a normal installation in both directions.                                       |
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

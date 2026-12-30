# Roadmap

## Release themes

| Version | Theme                                                        | Status   |
| ------- | ------------------------------------------------------------ | -------- |
| 1.7.0   | React + Vite and the foundations of the adapter architecture | Released |
| 1.8.0   | Full integration with `react-i18next`                        | Next     |
| 1.9.0   | Visual regression testing and automated QA                   | Planned  |
| 1.10.0  | Component Explorer and design system integration             | Planned  |
| 2.0.0   | Public API for adapters and plugins                          | Planned  |

## 1.8.0 delivery order · React and i18next

Follow the [integration plan and completion criteria](react-i18next.md).

## 1.7.0 delivery order · React and Vite

Follow the [dependency audit and ordered acceptance criteria](react-vite.md). Keep a single public package and wizard. Establish shared imports and adapter contracts first. Preserve Next.js compatibility before adding the React playground, Vite integration, route discovery, setup, editing and agent support. Finish with cross-framework consumer tests and illustrated guides. Follow the [release checklist](release-1.7.md).

## 1.6.0 delivery order · Workspace and Inspector

1. Introduce movable, resizable tool windows with keyboard controls, minimize, maximize, reset and per-project placement. Start with Media Library. Keep confirmations modal.
2. Adapt Media Library content to its container width, including compact panels and touch screens.
3. Inspect media sources alongside text attributes, market variants and accessibility resources. Explain ambiguous matches.
4. Introduce right-side tool tabs with docking and detaching. Preserve unsaved input.
5. Migrate remaining workspace tools and verify interactions between them.
6. Add vertical splits, layout presets, pinned inspection and a temporary unobstructed preview.
7. Verify accessibility, migrations, regressions and package compatibility. Refresh the illustrated handbook and follow the [release checklist](release-1.6.md).

## 1.5.0 delivery order · Markets for localized media

A customer can watch a Swedish store’s checkout video with Polish captions. The application supplies the market separately from the language. This milestone focuses on media. Market-specific message catalogs remain a separate proposal.

1. Define [market overrides and lookup](media-localization.md#market-overrides-in-15), including required markets, language fallbacks and matching accessibility assets.
2. Connect market selection to generated Next.js helpers and project settings. Provide a reviewed upgrade path for existing integrations.
3. Manage markets in Settings and edit overrides in the Media Library with preview and undo.
4. Preview and compare stores independently of language in Studio and the playground.
5. Report coverage in Media Health and update agent guidance.
6. Verify existing projects and packaged consumers, update the illustrated handbook and complete the [release checklist](release-1.5.md).

## 1.4.0 delivery order · AI Agent Integration

Released in [1.4.0](../CHANGELOG.md#140). Teams can delegate translation batches to coding agents and review selected proposals in Studio. See the [agent guide](agent-skills.md) for verified scope and limitations.

1. Define the versioned skill bundle, project preferences and ownership manifest. Verify each supported agent’s project conventions. Reuse Studio configuration, terminology and exclusions. Start with the [read-only audit and skill contract](agent-skills.md).
2. Ship skills in the npm package. Provide `skills init`, `skills doctor`, `skills update`, `skills remove` and an export option. Preview file changes, preserve local edits and support undo. Package installation and upgrades must leave agent configuration untouched.
3. Offer **AI Agent Integration** during first-time setup. Suggest detected agents, let users change the selection or skip integration, and include all proposed files in **Review**.
4. Let existing projects opt in through **Settings → AI Agents** or `skills init` without repeating setup. Offer a dismissible onboarding prompt and show installed versions, available updates and local conflicts.
5. Add skills for setup, migration, translation, refactoring, language management, media and review. Use the same validation, preview and recovery rules for automated changes as for Studio edits.
6. Add **Agent Review** for recorded batches. Compare changes in context, approve individual items or groups and export feedback. Distinguish existing issues from regressions.
7. Test fresh installs, upgrades, conflicts and recovery with packaged consumers and synthetic projects. Document verified agent support, examples and limitations in the handbook.

## 1.3.0 delivery order · Media localization

Released in [1.3.0](../CHANGELOG.md#130). The [media guide](media-localization.md) covers the manifest and optional app integration. The Media Library, discovery from setup and Settings, generated fallback synchronization and reviewed media source migration from Inspect or the library are available in Studio. Media Library also links catalog descriptions, decorative images, posters, captions and transcripts to media keys. Compare and Media Health are available in the library.

1. Validate media manifests and resolve shared assets and localized variants with explicit language fallbacks.
2. Generate an optional application resolver for client and server usage without a production dependency on Studio.
3. Support project files, external URLs, uploads, change previews, history and undo.
4. Build the Media Library with thumbnails, language coverage, filters, drag-and-drop and keyboard controls.
5. Discover media during setup and from Settings. Review repeated references, mark universal assets in bulk and integrate language management.
6. Inspect media and migrate selected component references with source review and conflict checks.
7. Connect alternative text, posters, transcripts and WebVTT subtitles to media.
8. Compare localized media and diagnose missing, unused, duplicated and outdated assets.
   - Before release, expose discovery in Media Library with variant grouping, persistent exclusions, style and configuration scanning, and batch JSX migration.
9. Extend the playground and handbook, verify accessibility, package compatibility and production builds, then request release approval.

Independent market selection, storage adapters, timeline editing, multiple audio tracks and translation memory are candidates for a later release.

## 1.2.0 delivery order

Released in [1.2.0](../CHANGELOG.md#120).

1. Share semantic colors and System, Light and Dark preferences between the Studio UI and setup wizard. Keep the application preview independent.
2. Resize panels, select compact density and reset saved layout preferences.
3. Search views, keys and actions with a keyboard-accessible command palette.
4. Pin views and keys, manage recent activity and restore project-specific navigation.
5. Explain inspection failures and offer safe recovery, source previews and editor navigation.
6. Connect the hosted handbook, contextual help, onboarding and release highlights.
7. Preview and copy a privacy-preserving local diagnostics report.
8. Refresh guides and screenshots, verify both themes and test packed consumers and production builds.

## Documentation before 1.2.0

The [documentation map](documentation-map.md) connects product tours and tutorials to the 1.2.0 guides, source material and test scenarios. The [handbook audit](../CONTRIBUTING.md#verify-the-handbook) covers the static export and contextual help. The [handbook](https://dev-i18n-studio.cislowski-karol.com/) is hosted on Netlify.

## 1.1.0 delivery order

The [1.0 delivery order](release-1.0.md) is complete. The following stages define the scope of 1.1.0.

1. Manage languages in live Settings. Search languages and variants, check catalog coverage, review files, apply and undo additions in supported generated projects.
2. Expand integration support and conflict guidance for custom configurations, URL routing, profile storage and workspaces.
3. Manage draft, active and archived languages. Allow starting from a copy flagged for review.
4. Configure fallback chains with cycle detection and show where each displayed value came from.
5. Edit a translation table with keyboard navigation, filters, bulk actions and links to source.
6. Flag translations for review when their source changes and show the differences.
7. Import and export JSON, CSV and XLSX with scope selection, ICU validation and conflict review.
8. Check coverage, reviews, variables, ICU messages and routes before activation.
9. Verify the release with regression tests, packaged consumers and production builds.

## Project history

The workspace includes a React view catalog, a Next.js checkout fixture and a core package. Inspection, language preview and creating and editing JSON messages work inside the Studio workspace or with an external preview tab.

## 1. Development baseline (complete)

- Choose workspace tooling and a test runner. Configure strict TypeScript, linting, formatting and repeatable checks.
- Document the commands in [Contributing](../CONTRIBUTING.md) and verify them from a clean checkout.
- Start with a failing test for grouping a translation key by a configured namespace. Complete the first red, green, refactor cycle.

## 2. Prove click-to-inspect

- [x] Mark identical checkout labels with distinct keys across Server and Client Components.
- [x] Verify embedded and external previews, highlighting, selection and exit with Playwright.
- [x] Replace the pnpm launcher with a dedicated CLI for external applications.

**Exit criterion** Selecting either label reliably shows its own key, effective locale and raw value in Studio.

## 3. Complete the first edit

- [x] Preview a different locale without changing the route or saved preference.
- [x] Save a single JSON translation and refresh the view. Reject invalid ICU and stale writes.
- [x] Automate the [first acceptance scenario](testing-strategy.md#first-acceptance-scenario).

**Exit criterion** The preview displays the saved value and the Git diff contains only the intended change.

## 4. Expand the editor

- [x] Browse nested namespaces, search keys and filter by the current view.
- [x] Identify missing locales and create translation keys.
- [x] Create a key in multiple languages with one submission.
- [x] Add view variants using configured paths and query strings.
- [x] Infer static next-intl keys in native JSX elements during Studio development.
- [x] Discover hardcoded JSX text and create keys from the preview or sidebar.
- [x] Exclude and restore individual hardcoded occurrences across preview and project scan.
- [x] Review and apply a JSX replacement at the selected source location together with a new catalog entry.

## 5. Internationalization tools

See the [internationalization plan](internationalization-plan.md) for the sequence, dependencies and acceptance checks.

- [x] Edit and preview cardinal plurals in the inspector.
- [x] Create and preview messages with text and number variables in multiple languages.
- [x] Preview formatted drafts in the embedded application and restore application text.
- [ ] Add request-scoped argument overrides for components that opt into rendering with sample values.
- [x] Diagnose missing translations and ICU differences across configured catalogs.
- [x] Create and preview select options and ordinal forms.
- [ ] Extend the message editor to more sample types.
- [x] Test layouts with accents, expansion, keys, missing labels and RTL direction.
- [x] Compare formatting presets across project languages and additional locales.
- [x] Inspect translated labels, placeholders, image alternatives, titles and ARIA names and descriptions.
- [x] Simulate regional settings independently of the preview language.
- [x] Compare isolated languages in a pair or grid with synchronized selection and page scrolling.
- [x] Suggest compatible translations for copying or reusing an existing key.
- [x] Store shared key context, per-language reviews and preferred terminology outside application catalogs.
- [x] Support structured rich text editing.

## Next.js setup wizard

- [x] Analyze a project without running its configuration, select languages and a strategy, and export a draft.
- [x] Simulate language selection for guests and signed-in users before generating code.
- [x] Preview file and dependency changes for an App Router integration with unchanged URLs.
- [x] Apply reviewed configuration changes to simple TypeScript layouts with conflict detection and session undo.
- [x] Recover after a CLI restart and protect subsequent edits during undo.
- [x] Preview the runtime dependency and expected lockfile changes, then refresh after manual installation.
- [x] Install next-intl on supported standalone pnpm 12 projects and restore package files on failure.
- [x] Recover package files after an interrupted pnpm installation.
- [x] Install and recover next-intl on standalone Yarn Classic 1.22 and Yarn 4 node_modules projects.
- [x] Check dependency metadata, generated configuration and catalogs after applying changes.
- [x] Install and recover next-intl in standalone npm 10 and 11 projects.
- [x] Recognize generated catalogs after keeping changes and restarting setup. Open them in Studio without launching the app.
- [x] Verify server rendering, client hydration and language changes in a production build of a generated TypeScript App Router project without Studio markers.
- [x] Generate a server-side profile adapter with cookie, browser and default fallbacks.
- [x] Select an existing typed server locale function and verify the binding after a restart.
- [x] Connect an optional authenticated profile writer to a server-only save helper for explicit language changes.
- [x] Preview an always-prefixed App Router migration and export route conflicts without changing files.
- [x] Simulate and export optional default-language prefixes, redundant prefix redirects and legacy route conflicts.
- [x] Preview and export base paths, translated static segments and one domain per language with collision checks.
- [x] Preview legacy redirects, canonical URLs, hreflang and existing proxy decisions with route exclusions.
- [x] Apply reviewed prefix routing and proxy changes with recovery for simple App Router projects.
- [x] Verify production navigation, language switching, static generation and metadata for both prefix policies.
- [x] Edit, simulate and export page and section language rules.
- [x] Add starter presets and simulate tenant preferences, custom sources and explicit priority.
- [x] Plan optional per-route language switchers and simulate persistence conflicts across sign-in and organization changes.
- [x] Integrate per-route language policies into generated projects and verify production behavior.
- [x] Generate and edit feature-local JSON catalogs with exclusive namespace ownership.
- [x] Scan local project text on demand and review individual JSX replacements with exact translation reuse.
- [x] Review roles and link selected repeated JSX literals to one key.
- [x] Generate optional live preview for browser preferences, profiles, URL prefixes and mixed route rules.
- [x] Connect existing ICU JSON catalogs and review repairs and language changes for generated App Router installations.

## npm distribution

- [x] Build a local archive and verify the installed CLI, wizard and Next.js production build outside the workspace.
- [x] Use `dev-i18n-studio` for the npm package, imports and CLI.
- [x] Check the public registry name and include the MIT license and bundled dependency notices.
- [x] Verify the beta archive with npm and Yarn and simulate publication under the beta tag.
- [x] Publish `dev-i18n-studio@0.1.0-beta.0` and verify the registry installation with Yarn.
- [x] Publish the beta.1 package under the beta tag.

## Later exploration

Evaluate additional JSX patterns and storage adapters against real integration needs.

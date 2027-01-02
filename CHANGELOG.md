# Changelog

This log covers releases and upcoming changes to `dev-i18n-studio`.

## 1.8.0 (unreleased)

- [Review and rename native i18next keys](docs/react-i18next.md#rename-a-native-key) across local catalogs, scoped translation calls and `Trans` elements. Split selected references or merge keys with matching placeholders.

- [Extract plain JSX labels](docs/react-i18next.md#extract-plain-jsx-labels) into native i18next namespaces, reuse scoped translators and link selected repeated labels while preserving exclusions.

- [Set up react-i18next](docs/react-i18next.md#set-up-react-and-i18next) in a new React + Vite app or connect existing local JSON namespaces. Preview file changes and undo setup after a restart.

- Add an optional `i18next.defaultNS` setting to `studioVite` for [React preview and inspection](docs/react-i18next.md#try-the-live-preview). Existing Vite configurations require no changes.

## 1.7.0

- Update all eight agent skills in bundle 1.3.0 and add the read-only [skills context](docs/agent-skills.md#identify-the-application) command for React + Vite and Next.js.

- Extract JSX text, link repeated labels and localize media in [React + Vite](docs/react-vite.md#editing-text-and-media) using use-intl.

- Set up supported React + Vite apps in the [setup wizard](docs/react-vite.md#react-setup-wizard). Review detected routes, add manual views and inspect file changes before applying or undoing setup.

- Add `dev-i18n-studio/react` and `dev-i18n-studio/vite` for [manual React integration](docs/react-vite.md#manual-react-setup), including language previews, JSX inspection and Compare.

- Make Next.js and React optional peers for shared imports. Next.js apps should [declare framework dependencies explicitly](docs/package-compatibility.md#shared-imports-in-17).

- Remove the Next.js type import from the shared configuration declaration. The inferred type of `studioRules()` now describes the emitted rule. See [custom rule composition](docs/package-compatibility.md#shared-imports-in-17).

## 1.6.0

- Move, resize, maximize and minimize Studio tools with the pointer or keyboard. Dock tools on the right, reorder tabs and split the panel vertically without losing drafts.
- Choose Default, Translation, Media, Review or Focus in Workspace layout. Pin an inspection or hold Alt+P to temporarily uncover the preview.
- Inspect images, video and audio directly in the preview. Check localized sources, market overrides and related text. Review ambiguous matches before editing.
- Use Media Library at narrow widths and on touch screens. See the [illustrated workspace guide](https://dev-i18n-studio.cislowski-karol.com/docs/workspace/tour/#tools).

## 1.5.0

- Register markets in Settings and manage [market-specific media](docs/media-localization.md#market-overrides-in-15) independently of language. Review and undo edits from File history.
- Compare stores in the embedded preview and Media Library. Check language and global fallbacks, required markets and linked accessibility resources in Media Health.
- Upgrade unmodified 1.4 media helpers with a reviewed CLI plan. Existing calls without a market keep their global behavior. New helpers accept a registered store ID.
- Update the media and review skills in bundle 1.2.0 with market coverage checks. Try the Swedish and Polish espresso lessons in the coffee shop.

## 1.4.0

- Install eight optional [project skills](docs/agent-skills.md) during setup or through Settings → AI Agents. Preview updates, preserve local edits and undo changes.
- Run a read-only audit with optional baseline comparison. Incomplete results remain unclassified.
- Review translation proposals by key or namespace in Agent Review. Compare issues, apply selected messages, export feedback and undo the batch from File history.

## 1.3.0

- Generate [typed media helpers](docs/media-localization.md) for next-intl client and server components with `dev-i18n-studio media init`.
- Link public files and HTTPS URLs or upload media in Settings. Review the manifest and use File history to undo the batch.
- Browse the Media Library, filter language coverage and switch between shared and localized assets with a file preview.
- Discover media from the library, setup or Settings. Group language variants, exclude sources and review selected JSX replacements as one reversible batch.
- Inspect images, video and audio in the app. Link alternative text, posters, captions and transcripts and synchronize generated fallback settings.
- Compare variants and check missing sources, duplicates and outdated files in Media Health.
- Try localized brewing illustrations in the playground and follow the illustrated handbook tutorial. Existing projects can opt in without rerunning setup.

## 1.2.0

- Choose System, Light or Dark in Studio and setup. Resize panels, switch to compact spacing and reset your layout.
- Open the command palette with Ctrl+K or ⌘K. Find actions, views and keys, or prefix a search with `?` for handbook guides.
- Pin favorite views and keys, revisit recent work and resume a configured view with your preview language.
- Inspect verified source lines before replacing a label. Open a local file in VS Code or review why a replacement needs manual attention.
- Practice on a sample label in Help and review release highlights. Contextual links open the hosted handbook by default. Set `I18N_STUDIO_DOCS_ORIGIN=off` to disable external help.
- Preview a local diagnostic report in Project health and optionally copy versions, editor mode and scan counts.

## 1.1.0

- Check translation coverage, approvals, ICU, variables, tags and routing before activating a language in Settings. Expand each issue group to see affected keys.

- Import and export JSON, CSV and XLSX from the translation table. Scope transfers by language and namespace, fill missing values, review individual replacements and undo imports in File history.

- Flag translations for review when their source changes. Compare previous and current source text in the table or editor, and capture a first baseline for existing projects.

- Browse translation catalogs side by side in **Translation table**. Filter by namespace and review status, jump to source references, open a language editor with the keyboard and review selected translations together.

- View catalog coverage and add a language or regional variant from **Settings → Languages** in supported live projects. Review the file changes and keep or undo the addition.

- Check prefix collisions before adding languages in generated live URL projects. Show manual steps for custom integrations, mixed routing, profile writes and conflicting catalog files.

- Create Studio-only drafts, optionally copy an existing language with per-message review flags, and activate, archive or reactivate languages without discarding translations. New languages default to draft in live Settings.

- Configure fallback chains in live language settings, review multiple links together and see which locale supplied a message in the inspector. Inherited messages leave catalog coverage unchanged.

- Add optional `fallbacks` to Studio configuration and `renderedCatalog` to `Inspection` and `connectStudio`. Existing integrations can omit both fields.

## 1.0.0

- First stable release for Next.js 16 App Router and next-intl 4. Includes the setup wizard, live inspection, shared workspace packages and migration tools from the release candidates.

- Enable side-by-side language comparison in wizard-generated live previews. Follow ordinary app links in both panes and keep the original preview language when leaving comparison.

## 1.0.0-rc.2 — 2026-12-18

- Restart setup after a complete external reset with **Start fresh**. The wizard verifies the original files again before clearing recovery history.
- Keep new translations available during Fast Refresh in wizard-generated Studio previews, including shared client components. The loader uses the new `useRefreshMessages` client export automatically. Restart Studio and Next.js after upgrading.
- Track migration progress by workspace and App Router page in Project health. Filter by the current preview, continue with supported labels or review manual cases and exclusions.
- Suggest new keys from source and view context. Compare exact translations and inspect direct references before reusing a key in the creator.
- Review individual labels from local objects, arrays and mapped links. Select an alternate conditional branch from rendered text without changing application state.
- Recognize synchronous React memo components, avoid translator name collisions and explain blocked replacements with namespace examples or conflicting binding names.
- Recover a missing translator per component and reuse matching next-intl imports and aliases in individual and batch reviews.
- Ignore contractions and comments when checking for translator name conflicts. Identify languages that omit the formatted count during extraction.
- Trace local JSX labels to their definitions, review shared uses and preserve custom number formatting when creating plural translations.
- Add the first translator to exported arrow components and components with separate exports, including shared navigation links.
- Select shared workspace packages during setup or in Studio settings for source scans, inspection and component edits.
- Bind plural counts and interpolation arguments directly from eligible JSX in the creator. Review the generated translation call and catalogs together before applying.
- Highlight rendered text in unmarked components and loose text nodes during inspection. Find exact source matches and review selected occurrences separately.
- Inspect and replace literal children of supported UI controls that forward Studio markers, including H1 through H6, Typography, Button and Link.
- Require stable Yarn 4.18.0 or later in the 4.x line for automatic dependency installation. Keep Yarn Classic 1.22 support and explain manual workspace installation separately.
- Group large view catalogs into collapsible paths with filtering and independent scrolling.
- Detect visible hardcoded text under `<html translate="no">` while preserving local exclusions.
- Show a copyable runtime installation command for recognized workspace members and keep automatic installation disabled in workspaces.
- Preserve supported dynamic Next.js settings, bundle analyzer wrappers, metadata functions and parallel layout slots in browser and profile setups.
- Explain manual merge steps, offer to create new files only and recheck plugin and provider markers after manual edits.

## 1.0.0-rc.1 — 2026-12-17

### Added

- Configure preview routes, ports and launch scripts in the wizard. Review changes to existing Next.js layouts and upgrade supported generated routing files.
- Find repeated text across the project, compare its source and UI role, and link selected occurrences to one key. Rescan changed files and exclude directories.
- Review key usage and file diffs before renaming, moving, deleting, merging or splitting keys. Inspect history, undo or redo a batch and recover interrupted writes.
- Check project health in Studio or use `scan`, `doctor`, `check` and `report --format json`. Adopt a reviewed baseline to catch new issues in CI.
- Use the optional `requestSamples` helper from `dev-i18n-studio/next` for server-rendered previews.

### Changed

- The live editor checks the configured hostname and port. Open the exact URL printed by the CLI and preserve the ports when forwarding over SSH.
- Improved keyboard focus after closing dialogs, accessible control names and counter contrast.

## 0.1.0-beta.1 — 2026-12-16

- Fixed generated routing for Server Actions and multipart form submissions on bare default-language pages with optional prefixes. Existing proxies require a separate update.
- Documented Yarn's minimum package age and local archive installation.

## 0.1.0-beta.0 — 2026-12-16

- Released the public beta with the Next.js setup wizard, live inspection and editing of nested JSON catalogs.

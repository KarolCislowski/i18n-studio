# Architecture

The [feature-first layout](decisions/0001-feature-first-architecture.md) is a project convention. The runtime design below is proposed for the first prototype. Package boundaries, transport and build tooling remain open.

## Integration selection

The internal selector in [server/integrations](../apps/studio/server/integrations/index.ts) consumes evidence for one application. The caller must verify both the catalog files and ICU message semantics before passing `verified-icu`. A JSON extension alone is insufficient. Selection performs no project I/O. It returns capabilities and lazy loaders so callers can decide which actions to show before importing adapter implementations.

- **Live** requires verified JSON with either Next.js App Router, Turbopack and next-intl or React, Vite and use-intl. The Next.js adapter reads the App Router file tree. The React adapter scans static React Router declarations asynchronously. React setup uses the selected paths to generate configured views. See [React view discovery](react-vite.md#view-discovery) for the planning rules. In both stacks, the bundler instruments JSX, the runtime identifies translation references and storage reads catalogs. Each operation still needs its own project checks.
- **Catalog** exposes only `list` and `read` for compatible catalogs when the bundler or runtime is missing or the combination is unsupported. A reason identifies the limitation.
- **Blocked** exposes no operations when framework evidence is missing, candidates conflict, storage is unsupported or the catalog is unverified. Repeated evidence for one candidate counts once.

### Existing Next.js projects

The setup wizard uses the Next.js framework adapter synchronously for view discovery, validation, URL migration and language prefix checks. These operations can run before a translation runtime exists. The inventory includes public assets and routing files so migration checks can detect collisions. Pages Router projects retain the existing catalog connection.

The [public loader](../packages/cli/src/loader.ts) reads Turbopack options once per file and passes the workspace roots and dependency watcher to the [instrumentation adapter](../packages/cli/src/turbopack.ts). Calls without a resource path still produce preview markers. The key usage scanner loads the next-intl adapter once per scan. Source edits use the same implementation with a callback to collect TypeScript call sites for validation. Health commands load the JSON reader for configured projects. Writes still go through their existing validation and recovery paths.

### React and Vite

The [Vite plugin](../packages/cli/src/vite.ts) uses the same [JSX instrumentation](../packages/cli/src/instrumentation.ts) without the Next.js refresh hook. A local Studio origin enables the development transform on application JSX and TSX. The [React preview](../packages/cli/src/react.ts) passes locale and messages to the application's provider. It accepts language messages only from the parent or opener at the configured origin. A single preview stores its override in session storage under a separate Studio key. Compare panes read their own URL overrides and ignore language change messages. The React app keeps its original preference.

The [React setup wizard](react-vite.md#react-setup-wizard) uses app-local dependency declarations. A mixed project requires an explicit framework choice. The [server plan](../apps/studio/server/setup/reactPlan.ts) validates selected paths against a fresh route scan at review time. It keeps the review in memory and reconstructs the edits from current target files before applying. Recovery checks the [entry and plugin transformations](../apps/studio/server/setup/reactEdits.ts) against the original source. Existing projects can connect compatible catalogs independently.

## Setup wizard

The CLI dispatches `init` before loading the editor configuration. It reads package metadata and checks known paths, then embeds a limited report in a separate HTML entry served on loopback. The report includes original source only for narrowly recognized layout and config templates. Downloads are for review. Apply and undo accept same-origin JSON requests with a session token. The server validates the language policy, rebuilds the plan from its own project report and checks target contents before writing. The client cannot specify file paths or replacements. Before writing, the server saves a local recovery record keyed by the project directory path and filesystem identity. The record tracks applying, applied and undoing phases. Recovery validates relative paths and original templates, checks the revision supplied by the tab and compares all affected files before restoring any. Completed operations require an exact match. For interrupted operations, files already in their original state are skipped. Keeping changes clears the record after confirmation. Multi-file updates are not atomic. The plan is separate from the executable Studio configuration.

For supported custom layouts and Next.js configurations the server parses TypeScript syntax without running the application. The report carries SHA-256 fingerprints and the preview shows summaries. The server checks the original files again and applies source edits at syntax node offsets, preserving unrelated text. Prefix routing also adjusts static relative imports when moving the layout. Recovery stores original and generated contents locally and verifies that replaying the supported transformation reproduces the exact result before writing or restoring custom files.

Browser and profile setups can preserve a named settings object with dynamic values, a recognized bundle analyzer and a CommonJS or default export. They can also keep metadata functions and parallel slots. These extensions do not authorize URL rewrites or moving complex layouts. Unrecognized configurations have a separate create-only option. The server validates the policy and selects only new files from its own plan. A recovery flag keeps manual guidance visible after restart. Static plugin and provider checks are advisory and grant no edit permissions.

After apply or on a subsequent `init`, the server recognizes the generated request policy by validating the locale list and regenerating the request source. It checks the plugin template, provider and expected local files without importing app code. Recognition gives access to catalogs and does not certify that the app builds. The setup server serves the Studio editor at `/studio` with a data-only configuration. Its catalog handler is scoped to the current origin, setup revision and generated catalogs. It rechecks the project after reading the request body and rejects source extraction. The editor uses the regular catalog revision checks. The live preview uses a separate Studio server shared with the `dev` command.

The [existing installation check](../packages/cli/README.md#connect-existing-translations) separates catalog access from runtime management. A server-owned list of candidate directories bounds discovery. Each selection is checked against a fresh inventory and parsed with the JSON adapter and ICU parser. The editor checks directory and file identity constraints and locale membership again on access. The selection lives in the CLI session. It grants no source replacement capability and does not change application configuration. This also supports Pages Router and mixed-router projects without generating runtime code for either router.

For a kept generated App Router installation, the server derives supported updates from validated policies and known templates. It can recreate missing catalogs and selected helpers. Updated modules must match their generated originals. Review returns only the proposed file changes and a random identifier. Apply reconstructs the plan and verifies the identifier, settings and file changes. The recovery journal validates both sides of generated TypeScript updates by regenerating the templates. It never needs a copy of existing translation values. See [Repair or update a generated installation](../packages/cli/README.md#repair-or-update-a-generated-installation) for supported changes and manual cases.

[Integration upgrades](../packages/cli/README.md#upgrade-generated-routing-files) use a separate maintenance request. The CLI identifies revisions from known file contents because installed package versions can change independently of generated files. For the original prefix configuration and beta.0 proxy it reconstructs the earlier and current templates from validated routing settings and the saved page and asset lists. Only exact matches with consistent line endings qualify. A manual conflict or missing file blocks the upgrade batch. Recovery accepts only the corresponding reverse transformations. The historical proxy fixture in `tests/fixtures/beta0-proxy.txt` comes from the generator at `d21ac4a`.

[Shared packages](../packages/cli/README.md#include-shared-packages-in-a-monorepo) are opt-in per app. Both settings endpoints use the same discovery and revision checks. The CLI passes the selected directories to the development loader at launch. Source markers and scans use the same virtual paths under `@workspace/`. The server resolves these against the current selection and workspace declarations for each edit, including batch recovery. Scans recheck their scope before returning results. Catalog storage and setup files stay local to the app.

[Local label tracing](../packages/cli/README.md#trace-a-local-label) uses the single-file TypeScript checker to identify the declaration and count references by symbol. The marker carries a description. At preview and apply, the server resolves the declaration again, validates scope, number confirmation and formatter choice, and constructs the replacement from the source. When extracting one of several uses, shared expressions are evaluated once in declaration order. The editor uses a localized sample in place of application formatters.

The optional [project text scan](../packages/cli/README.md#scan-and-migrate-project-text) loads the TypeScript parser on demand. A depth-limited traversal inspects source files without importing application modules. The server keeps source offsets, revisions and random candidate IDs in memory. Results include extracted text, relative paths, lines, categories and available translator namespaces. Exact memory matches require complete plain translations. The server filters by local namespace before limiting suggestions.

The wizard and live catalog server each own a session-local index of parsed candidates by project-relative path and SHA-256 content revision. Each scan walks the eligible tree again and reads source contents to catch same-size edits. A matching revision skips TypeScript analysis. The index drops paths absent from the latest traversal, including excluded directories, removed files and unreadable entries. Catalog matches, occurrence exclusions, random IDs and review tokens are independent of cached candidate data.

The wizard and live dialog request newline-delimited JSON with `Accept: application/x-ndjson`. A scan yields to the event loop between blocks, reports progress, then sends pages of up to 200 matches and a final count. Clients assemble the full report for filtering and grouping, reject incomplete transfers and render 12 entries per page. Memory usage scales with the result count. Other clients can still request a single JSON response.

Each scan works against a copy of the last completed index. A disconnect or a newer scan signals cancellation. Directory rules and setup state are rechecked before publishing results. Candidate IDs from partial scans cannot authorize edits. Starting a new scan invalidates the previous review even if the new scan is canceled.

The [directory exclusions](../packages/cli/README.md#rescan-a-project-or-skip-directories) apply before descending into a directory. The server validates the project’s `.i18n-studioignore` and rechecks the effective rule set before reviewing, applying or excluding scanned occurrences. Invalid rules abort the operation.

Only a recognized installation with no pending setup record allows a source review. It shares the live inspector's lexical translator lookup, source patch and JSON batch implementation. The review accepts a candidate ID, key and translations or an exact reuse choice. A one-time random token identifies the prepared change on the server. Apply checks the setup and token, rechecks the component contents and uses catalog revision checks. A failed catalog commit triggers source rollback. A private batch journal also covers interrupted replacements. A new review replaces the pending change, and a successful apply invalidates the scan.

The optional `features` list in a setup plan reserves top-level namespaces. The wizard validates the names and derives paths relative to the application source root. Its generated request module uses literal imports and combines shared messages with feature subtrees for the selected locale. It refuses to overwrite a reserved namespace. All supported strategies use the same catalog plan. Omitting the list preserves the original generated request template and single-directory layout.

For live projects the server resolves `featureCatalogs` inside the project and keeps filesystem paths out of the editor configuration. The JSON adapter exposes full keys and routes each operation to one directory. A feature file stores the suffix after the first dot. The adapter checks every shared locale for reserved names and rechecks ownership before applying a prepared batch. Revisions and rollback cover the owning files. Metadata, source extraction and namespace grouping continue to use full keys. See [Configure feature catalogs](../packages/cli/README.md#configure-feature-catalogs).

The version 1 planning download includes an optional `routeRules` array. Each rule has a case-sensitive application `path`, a `scope` of `exact` or `section`, and a `strategy` of `browser`, `profile`, `url`, `fixed` or `priority`. Only fixed rules carry a supported `locale`. Duplicate scope and path pairs are invalid. The simulator resolves an exact match before the longest section at a segment boundary, then falls back to the main strategy. Rule selection precedes URL formatting. The wizard keeps mixed plans out of the single-strategy file and migration flows. Removing all rules restores the original download shape and integration flow.

Starter presets expand into ordinary rules and skip already configured paths. The download stores the resulting rules. A `priority` rule carries an ordered, nonempty `sources` array with unique entries from `tenant`, `profile`, `cookie`, `browser` and `custom:<name>`. Each custom name is a case-sensitive identifier for a language supplied by application code. The simulator uses an isolated visitor value for each candidate so a fallback cannot outrank the next source. Only the browser candidate uses language-range negotiation. Other candidates require a supported locale after canonicalization. The profile requires a signed-in visitor. The default language is implicit and always last. Sample values remain in browser state.

Each route rule can include a `switcher` mode. Omitting it disables switching. The `device` and `profile` modes require the corresponding cookie or profile source. The `adaptive` mode requires both and selects the profile for authenticated visits and the device for guests. A simulated update changes exactly one destination. The simulator reruns source resolution with the proposed value and blocks the update when another source wins, even when both languages agree. Profile-only writes require sign-in. URL rules allow only `url`, which changes the simulated address. Navigation, automatic resolution, login and logout never copy preferences between sources.

Rules that include the tenant source share a separate set of simulated device, profile, tenant and custom preferences per sample organization. Other rules share a single independent set. Sign-in state and browser languages span these contexts. The organization selector and all sample values are local to the review screen.

For mixed policies the CLI validates the rules and optional profile bindings, inventories routes and prepares a separate migration review. Apply rebuilds that review before writing. The migration journal covers the generated files and root layout. Pages stay in place. The proxy replaces the internal route header, maps prefixes to existing pages and passes the logical path to the server. The layout and next-intl request configuration share a request-scoped visit. Generated modules reuse the simulator’s matching, priority and switch logic.

The application owns authentication, organization membership, profile persistence and custom data. A server action reads the visit again and checks the path, cookie scope, destination and winning source before saving. Tenant rules require a valid organization key and use separate device cookies. Use full document navigation across policies because a shared root layout can survive client navigation. See [Apply route rules](../packages/cli/README.md#apply-route-rules) for deployment boundaries.

The localized URL review requests an App Router inventory only when opened or rescanned. The session-protected endpoint chooses the application directory, reads names only and skips links and private directories. It reports incomplete scans beyond 10,000 entries or 32 nested levels. The browser maps visible segments to proposed URLs, retains route groups in file paths and checks normalized parameter patterns. An index of existing routes after a potential locale segment detects overlaps between static, dynamic and catch-all patterns, including route handlers. A conflicting page gets no move or redirect proposal. All URL strategies use the same internal `[locale]` destination. With `as-needed`, the simulator treats the unprefixed public URL as the default locale regardless of stored preferences. Both plan downloads record the policy. The URL plan stays separate from executable file proposals. The apply endpoint rejects raw URL policies.

A separate migration review validates prefix settings, reads eligible pages locally and returns move paths and generated code. Only the server retains the page contents and the reviewed plan. Apply requires its session-specific ID and recomputes the plan, route inventory and original bytes before writing. Destination files are created before sources are removed. Recovery stores both sides of each move, checks paired paths and page contents and tracks newly created directories. The generated proxy checks page patterns and exclusions inside the handler so that the base path itself reaches locale routing.

The route export derives canonical and alternate patterns from the public targets. The default language supplies x-default. The planner indexes public addresses and proposed sources separately and checks source overlaps in both directions. Redirects point directly to final targets. Ambiguous sources suppress the page’s redirects. The optional prefix-mode site domain is never inferred from the local CLI address. When present, it enables a generated `getAlternates` helper based on the same `getPathname` used for navigation. The proxy suppresses request-derived alternate headers to avoid publishing conflicting hosts or default URLs. Pages opt in through `generateMetadata`. Page-specific static parameters and translation calls remain application code.

The generated Next.js configuration preserves URL normalization by default. Local tests bound to 127.0.0.1 can set `I18N_LOCAL_IPV4=1` during build and start to preserve the IPv4 origin on internal rewrites. Catalog recognition accepts both the original and updated configuration templates without executing either.

The proxy preview composes a simulated existing decision with page routing. A handled request terminates the simulation before language selection. Multiple routing files require review. The inventory includes routing file names and extensionless public assets within the scan budget. The browser excludes non-page requests, matches parameters and catch-alls, and preserves the query. No project code or DNS lookup is needed. Runtime integration remains separate from this plan.

The optional TypeScript parser reads a literal base path from a directly exported configuration object. The user can override it. Address generation translates exact static segments, applies the prefix policy, mounts the result under the base path and adds an HTTPS host in domain mode. A domain selects one language independently of cookies. The planner checks translated patterns for overlaps in both directions and with existing handlers. File destinations never include public base paths, translated segments or domains.

Browser and profile setups embed the same language resolver used by the simulator. The profile request module calls a server-side `getProfileLocale` adapter on every request. Its default implementation returns null. The host app supplies the authenticated lookup and exposes only the saved language to the resolver. The optional TypeScript parser discovers named zero-argument readers and single-string writers without importing application modules. Discovery is limited to four directory levels, a budget of 256 directories and candidate files, 128 KiB per file and 50 results. Each choice is identified by a digest of its path, export name and source. The server regenerates relative imports from its own report after checking for changes. Only generated adapters belong to the recovery record. Verification flags a manual placeholder or a missing selected export and treats edits to the adapter as a manual review item. No authentication provider or session data enters the wizard.

Profile saving is opt-in and requires a selected reader. The optional server-only helper accepts an exact configured locale and delegates to a reviewed application function returning `Promise<boolean>`. The application owns the explicit settings action, session checks, authorization and storage. The request resolver never imports the save helper. After restart, verification compares the helper with the expected import and language allowlist and flags missing writers without executing them.

Dependency installation has a separate confirmation and lifetime. The server chooses fixed npm, pnpm or Yarn arguments, stages resolution outside the project, validates the manifest delta and checks the original files again before installing in the project. Before writing either file, Studio persists a separate version 2 recovery record restricted to package.json and the matching package-lock.json, pnpm-lock.yaml or yarn.lock. npm 10 and 11 use a version 3 lockfile and disable lifecycle scripts. Studio uses npm install --no-save to avoid clearing node_modules and verifies that the installed next-intl version matches the staged resolution. pnpm uses a frozen lockfile. Yarn Classic 1.22 uses a frozen lockfile and disables scripts. Stable Yarn 4 releases from 4.18.0 with the node-modules linker resolve the lockfile separately and run an immutable install with builds skipped. The server verifies the declared npm or Yarn version before each step. It validates the manifest delta again when reopening the record and blocks recovery while the installing CLI is running. Rollback accepts each original or proposed file independently so an interrupted write can be retried. Later edits block restoration. Version 1 remains restricted to configuration files. Neither record covers node_modules.

After a completed configuration apply, the server compares files with the generated bytes in the recovery record. It checks package metadata and parses changed catalogs up to 1 MiB without executing project code. The verification response contains only dependency flags, relative paths and statuses. Rechecking requires the session token and current revision and leaves the record unchanged. Package recovery and interrupted configuration writes do not produce a checklist.

## Workspace tools

Studio mounts each open tool in a stable slot. The right panel changes visibility and positioning when a user docks or detaches a tool. Keeping the same React subtree preserves editor state and pending work. The browser stores tab order, selection and window bounds by project. Floating tools close on reload and Inspector returns to the panel. Drafts are session state.

The dock stores the selected tab, optional lower tool and upper height percentage alongside tab order. Presets reuse existing tool slots, including floating tools, to preserve in-memory drafts. Peek temporarily hides the panels without writing preferences. Pinning belongs to the current inspection session. Studio broadcasts `i18n:pin` to the preview frames so another inspection click cannot move the highlight away from the editor.

The workspace owns stacking and the restore controls. A standalone tool can move over the preview. Tools opened from another dialog, such as key usage from the translation table, keep modal focus. Confirmations for deleting a key or discarding a recovery copy consume Escape before it reaches the parent.

## Current inspection prototype

The CLI loads `i18n-studio.config.ts` from the application directory, validates the local origins and catalog directory, and passes the view paths, language labels, namespace groups and application origin to the editor. The server bundles the JSON adapter and serves the compiled UI. The application owns the data for each view variant.

`pnpm dev:i18n` supplies the Studio origin to the Next.js development server. Checkout loads the inspection bridge only in development with this origin configured. The bridge listens for clicks in the capture phase while inspection is active. It reads the closest marked key, looks up the raw messages in the supplied catalogs and sends a selection to the parent window or external opener with `postMessage`.

The playground calls `studioRules()` in its Next.js configuration. During Studio development, Turbopack runs `dev-i18n-studio/loader` on local TSX and JSX files. The loader uses the optional TypeScript peer dependency to resolve local bindings within one file. It inserts a key attribute into the opening tag without adding wrapper elements or changing the translation call. Ambiguous cases stay unmarked. See the [integration guide](../packages/cli/README.md#enable-automatic-inspection-for-next-intl) for supported patterns.

While inspecting, a DOM TreeWalker collects visible, unmarked text nodes in the current document. The bridge keeps ranges locally for CSS Custom Highlights and pointer hit testing. It sends distinct text suggestions flagged `rendered` without source locations. No wrapper nodes are inserted. The client can initiate a separate exact source search, where selections start empty. The review path accepts named JSX components without requiring them to forward marker props. The loader keeps its narrower marker policy. Source writes use the reviewed IDs and revision checks.

The bridge associates text and translated attributes with an element through development markers, native labels and ARIA ID references. It includes the related keys in `i18n:keys` and sends optional `parts` (label and key pairs) with `i18n:select`. Studio can request another part via `i18n:focus`. The bridge prefers the selected element when it still exposes that key. No form values are included in these messages.

For supported JSX expressions, the loader and project scanner attach a proposed ICU draft, expression names and permitted choices to the source location. The creator submits a selection for review. The server verifies the file revision, derives the choices again from the local TypeScript syntax tree and constructs the call from those choices. It checks argument compatibility across all supplied languages and signs the source change, selection and catalog revision. Samples stay in the editor. Rendered-only matches require explicit source selection.

The loader marks eligible literal children with `data-i18n-static` containing a project-relative path, line, offset and SHA-256 source revision. For supported text controls, the marker also carries the expected literal. The bridge checks the rendered text against that literal before enabling the outline and sending the source location. The bridge groups visible candidates by source location for `i18n:keys`. Clicking a candidate sends `i18n:static` with the candidate and locale. The dialog defaults to component replacement when a location is available. The user can opt out for catalog-only creation.

The loader and project scanner derive an occurrence ID from the relative file path, source text and syntax tree position. The loader includes it in the source marker. The optional `exclusions` array in `i18n-studio.metadata.json` stores these SHA-256 IDs. The bridge receives `i18n:exclusions` and skips inspection of matching nodes while still reporting them for restoration. Studio checks exclusions again before replacing a reviewed occurrence. Older markers without an ID support the existing creation workflow.

### Source replacement

The [edit runtime](../apps/studio/server/integrations/editRuntime.ts) reads the application manifest without evaluating it. The choice applies to first translator insertion, repeated copy and media generation. Existing calls still use lexical binding analysis. A direct use-intl dependency selects React hooks. Conflicting declarations or Vite without a known translation runtime block generation. Legacy projects with no Vite or runtime declaration retain the Next.js default. Cached text candidates carry an analysis key so changing the runtime refreshes eligibility even if the JSX has not changed. See [React editing](react-vite.md#editing-text-and-media) for supported changes.

The server limits edits to regular JSX and TSX files inside the application, excluding symlinks, hidden paths and dependencies. It verifies the source revision and runs the same JSX analysis as the loader. The selected offset must still point to an eligible literal. The server generates a call using a single compatible translator in lexical scope. When no translator is present, the scan and both replacement paths share the first translator planner. It checks component directives, synchronous or async execution, existing runtime imports and local names. A named import can serve multiple components, each with a separate binding. File access, revision and catalog errors bypass this fallback. The browser receives the original and proposed element, and a session signature covering the source location, catalog revisions, key, translations and JSX change.

During Studio development, the loader wraps the wizard's client provider in memory. Fast Refresh may render a shared client component before the next server payload arrives. The editor sends the reviewed key and translations to the preview immediately before saving. The client accepts messages from the configured Studio window and origin only. It fills a missing leaf for the current locale for up to ten seconds, cancels on save failure and always prefers server values. Production builds omit the transform.

Direct replacement requests a signed plan and applies it in one interaction. Optional review displays the same plan before confirmation. Reusing a key binds the plan to its stored values and preserves those entries. On confirmation the server regenerates the edit and verifies the signature and all revisions. Each file is replaced using a sibling temporary file and rename. For single and repeated extraction, Studio writes the catalogs before updating source files. A source failure triggers revision-checked catalog rollback. A process interruption or concurrent external write can leave a partial edit. Review the affected files in Git after any failure.

### Preview connection

The optional launch settings carry the app port, Studio port and script choice through review, migration and maintenance. Older integrations use ports 3000 and 4400. The wizard probes availability by briefly binding local listeners on request. The CLI checks the app port again for the generated Next.js command and binds Studio before spawning the child.

An explicit same-origin launch request must match the session token, revision and recognized launch settings. The wizard reconstructs Studio settings from the generated policy and starts the installed Next.js executable with fixed arguments through Node. Launch executes trusted project code. It bypasses package scripts. Concurrent launches share one startup. A HEAD request probes the first view for up to 90 seconds, accepting success or a redirect without following it. Startup errors return bounded diagnostics while build output stays in the terminal. Failure, wizard shutdown and undo stop the preview owned by that session.

The server retains the original package manifest for script insertion. The browser receives the availability flag and a fixed command derived from the validated app port. The server verifies that the proposed JSON changes only the new script and checks the original bytes before writing. The integration recovery journal includes both versions of the manifest. Undo only accepts an exact reversal of the generated insertion. The separate dependency installation journal remains independent.

The wizard shares one App Router inventory between the migration review and Studio view selection. It resolves parameter examples into logical paths before applying each page’s language rule and base path. The server validates the selected paths against the current inventory before writing. Generated policies retain the logical paths in `viewPaths` so maintenance can rebuild localized URLs without scanning the migrated directory tree. Older policies without this field retain their original Home view.

Generated integrations enable inspection only in development when the CLI supplies the Studio origin. A prefixed layout validates the route locale before applying the preview override. Its request module resolves the same override for Server Components. Mixed integrations resolve the current visit first and use its language as the preview fallback. The route proxy, switcher and persistence logic continue to use the original visit. Changing the preview invalidates the wizard file review. Recovery checks the generated layout and configuration against the appropriate templates.

Studio embeds the application in an iframe by default. The bridge reports marked keys on mount, DOM updates and resize. Choosing a key in Studio scrolls its first visible match into view and activates inspection. Both directions check the expected origin and window reference.

Studio checks the sending origin, the window reference and the message shape. The inspector groups keys using the core resolver. The example uses one JSON file per locale and derives the filename from the active locale. Only the Studio development server accesses the catalog files for editing.

## Rich text

The development loader identifies literal keys in `t.rich()` calls. The project configuration maps full keys to allowed renderer names in `richTextTags`. Core reads ICU source ranges to preserve unchanged fragments and quotes edited literals. The inspector represents tags as nested groups and renders sample values as React text. Only the application runs renderers. The catalog API validates configured tags independently of the browser and compares existing entries with proposed edits using ICU signatures.

## Context and glossary

The `metadata` operation on the catalog endpoint reads and writes a versioned `i18n-studio.metadata.json` at the project root. The `messages` map holds guidance by key, `reviews` holds status and a SHA-256 digest of the saved text by key and locale, `glossary` holds term pairs by locale, and the optional `exclusions` list holds occurrence IDs. Approval is valid only for the matching text. Metadata is optional and is never imported by the application.

Studio checks the selected catalog entry, signs the metadata revision for that key and locale, and validates the editor's catalog revision. Concurrent edits to shared guidance or the same language's glossary invalidate the corresponding session. The server merges unrelated changes and rechecks file contents before renaming a temporary file. Invalid metadata and symbolic links are rejected. The existing 64 KiB request limit includes the editing language's glossary.

## Translation memory

Studio builds an in-memory index from the loaded catalog rows. Core shares ICU signature checks with diagnostics. It normalizes Unicode, case and whitespace per locale and compares literal character pairs using the Sørensen–Dice coefficient. Normalized source equality scores 100%. Partial matches need at least four characters and a score of 65%. Each key contributes its best matching language. The dialog filters out unusable matches before showing the top three.

Copying populates empty draft fields. Reuse selects a plain key for component extraction when the saved row covers the filled languages. Both actions use the existing signed review and apply flow on confirmation. The index requires no external service or additional storage.

## Command line checks

[Project checks](../packages/cli/README.md#run-project-checks) dispatch before the development server starts. The CLI shares coverage and grouping with the dashboard, reads saved catalogs and runs the static text and key usage scanners. The configuration-free scan only needs source analysis and exclusions. JSON reporting directs console logs to stderr before importing the configuration.

The CI comparison consumes a matching fingerprint for each known finding. Keeping duplicate counts preserves regressions when a new copy appears. Source positions remain available for navigation but do not participate in matching. Only an explicit capture creates a file, and both capture and comparison require complete scans.

## Project health

[Project health](../packages/cli/README.md#check-project-health) reads the saved catalog list, key usage report and streamed text scan concurrently when opened. Catalog-only sessions skip both source requests. The dialog owns the abort signal and discards results after cancellation. The reports are independent reads and may reflect different revisions if files change during a scan.

The denominator is the union of catalog keys and direct references. Only nonblank messages count toward coverage. Core diagnostics classify missing values, invalid ICU and comparison problems per key and locale. Project counts reuse the scanner’s uncertainty classification and the repeated text grouping rules. Only the current page of results is rendered.

For an eligible candidate, Studio resolves an opaque ID against the latest scan and rechecks directory and occurrence exclusions. The existing extraction flow verifies the source revision before replacing JSX. Selecting a result uses the same language-specific editor routing as the translation explorer.

## Translation diagnostics

The explorer derives diagnostics from the merged catalog rows. Each row is checked against the configured locale order. Core parses nonempty messages, skips invalid references and recursively collects the set of uses for each argument, option names for each select argument and tag names. These sets cover the entire message. The comparison ignores branch placement, repetition, formatting styles and locale-specific plural categories.

Issue navigation targets the affected catalog without requesting a language change from the frame. The inspector can offer insertion controls from a simple reference message. Diagnostics are advisory and use saved values. They do not replace the catalog server’s validation or revision checks.

## Pseudolocalization

The Next.js integration opts in with the `pseudolocalization` capability in the language handshake. The toolbar requests an embedded route using the reserved `__i18nStudio` query parameter and preserves the existing query and fragment. Opening externally uses the original URL. The playground applies RTL to the checkout container and loads `dev-i18n-studio/pseudo` only inside the Studio development branch.

Core transforms a copy of the active catalog before formatting. The parser identifies literal ranges, which are sorted by source offset to preserve numeric select keys, quoting, argument styles, tags and branches. The keys and missing modes walk the union of supplied catalogs. The server and client receive the same transformed messages. Inspection uses the original catalogs. Vite bundles the core transformer and FormatJS parser into the standalone CLI helper so consumers need no workspace dependencies.

## Locale simulator

Routes advertise `localeSimulator` on the language handshake. Studio stores the regional settings in memory and serializes them as JSON in the embedded URL under `__i18nRegion`. Reset removes this override. The Next.js helper validates the locale, time zone, currency, direction and hour cycle during Studio development. Consumers choose where to apply these settings. Checkout temporarily replaces the ICU price with a currency sample and displays two fixed instants across the Stockholm daylight saving transition. Pseudolocalization can still force RTL.

## Preview navigation

The bridge reports the application path, query and fragment via `i18n:route` on connection, navigation and page restoration. The Navigation API handles history updates where available. Hash, history and DOM events provide fallbacks. Studio checks the sender and origin, accepts only local paths and removes reserved preview parameters. Each iframe keeps its initial source until explicitly remounted. This allows the toolbar to follow the current address without reloading the navigating document. Other comparison panes remount at the new route with their own language overrides.

The toolbar keeps a draft of the address until submission. It accepts root-relative paths and absolute HTTP or HTTPS URLs on the configured application origin. The address field and the bridge share route normalization. The bridge accepts only root-relative paths. Valid submissions use the same navigation as sidebar views, including history, comparison languages and regional overrides.

The preview owns an in-memory history of application routes for the current Studio session. Navigation from the sidebar and connected documents shares a single history across comparison panes. Reloads and preview setting changes keep the current entry. The bridge reports replacement and traversal events when available, so Studio can replace the current address or revisit an adjacent entry. Toolbar actions remount the embedded preview at the selected address without navigating the Studio window.

Address suggestions combine up to ten distinct previous routes with configured views. Recent routes are ordered by last visit and kept independently of the forward stack so they survive a change of direction. Studio filters names and paths locally and validates a selected suggestion just like a typed address. Suggestions never write to browser storage or project configuration.

## Comparison

The CLI and wizard pass the app port to the development process. When Studio development rules are active, a Node HTTP diagnostics channel subscriber adds an internal `x-i18n-studio-frame` request header on this port for iframe and React Server Component requests. This lets a layout read the frame choice without access to page search parameters. The request helper prefers an explicit frame argument, checks locales against the application list and signals comparison support to the generated bridge. Invalid or repeated parameters fall back to the profile. A link that drops the frame parameter causes Studio to reload that pane with its own locale at the new route.

The optional `comparison` capability enables a pair or grid of embedded views. Each URL carries a validated `__i18nLanguage` override. The page resolves its catalogs independently of cookies. The bridge sets the document language on mount and ignores cookie commands in those frames. Single preview and external mode retain their previous cookie behavior.

Studio checks the app origin and matches the sending window against mounted frames. A selection must also match its pane's locale. The source pane drives the inspector. Other panes receive a silent `i18n:highlight` command to avoid selection loops. The bridge sends a normalized vertical position in `i18n:scroll` and ignores the scroll event caused by applying a remote position.

## Language preview

Checkout announces its profile locale and preview mode to Studio when the bridge mounts or the mode changes. Studio sends preview commands only to the active preview. Checkout verifies the parent or opener, origin and supported mode before setting a session cookie or removing it for profile mode.

A Next.js router refresh re-renders the current route. The layout and checkout use the same request resolver for the document language, translations and inspector. Studio updates the selected key’s source after receiving the resulting mode. The shared cookie affects subsequent requests from other playground tabs on the same host. Without a configured development origin the resolver skips cookie access and uses the profile.

## Translation explorer

The Studio server combines the keys from the configured JSON files. The sidebar builds a tree from dotted paths and reports an absent locale only when the corresponding property is missing. The default View filter uses only keys reported by the current preview. All and Missing remain explicit catalog filters. Diagnostics preserves the selected filter while open.

Creation accepts one or more translations for the same key. The UI omits blank fields. The server validates every supplied ICU message, checks key collisions across configured catalogs and signs the entire set of proposed changes. The adapter prepares inserts from file snapshots, preserving unrelated text. If a later write fails, it attempts to restore earlier catalogs in reverse order, checking that the generated content is still current before each restore.

## Key usage

The read-only `keyUsage` operation on the live catalog API shares project traversal and ignore rules with text scanning. Each operation has its own file index keyed by relative path and content hash. The usage scanner resolves imports and local bindings with a single-file TypeScript program. It joins the references with the latest shared and feature catalog rows on every scan. Static references and per-locale gaps are independent. Unresolved namespaces, dynamic keys and escaped translators protect matching prefixes from being classified as possibly unused. A skipped source makes every otherwise unused result uncertain.

The server returns the completed report as JSON. Studio filters it locally and pages both keys and source locations. Closing the dialog aborts the request. This report does not authorize removal of any key. See [Key usage](../packages/cli/README.md#check-where-keys-are-used) for supported call forms and limitations.

### Reviewed key changes

Live Studio accepts `keyChange` reviews with an existing key and a new full key, or an explicit null destination for deletion. The server resolves catalog ownership, records locale values and metadata, parses literal source edits and verifies the resulting bindings. It refuses collisions, matching unresolved references, incomplete scans and configured rich text mappings. The [key management guide](../packages/cli/README.md#rename-move-or-delete-a-key) describes scan boundaries.

A single-use random token identifies the latest plan on this server. Apply rebuilds the plan and compares it with the reviewed bytes before committing. The client never supplies file paths or replacement content. The shared file writer verifies originals before each replacement and attempts reverse writes on failure. File history supports undo and interrupted writes. External editors do not participate in the Studio lock. Inspect affected files if a concurrent edit prevents rollback.

### Merging translations

A [merge](../packages/cli/README.md#merge-two-existing-keys) requires an explicit comparison of two existing keys. The server checks ICU compatibility and fingerprints the ordered key pair, locale values and message contexts. It accepts a source or destination choice for each conflict and resolves the remaining languages from disk. A regular move still rejects an occupied destination.

The reviewed plan includes existing destination references alongside the proposed source rewrites. The JSON adapter removes the old property before locating its sibling in the same file. It inserts missing values or replaces selected destination literals and skips unchanged files. The metadata edit preserves the chosen context and per-language reviews. Apply repeats conflict resolution and the usage scan, then uses the same single-use token and rollback path as a move.

### Splitting usages

A [split](../packages/cli/README.md#split-selected-usages-into-a-new-key) submits a proper subset of the ordered reference indices and a SHA-256 revision covering the key, locale values, locations and hashes of the files containing those references. The server rescans for review and apply. It rejects stale selections, duplicates, out-of-range indices and requests combining a merge and a split.

The source planner checks each selected file revision, matches calls by line and column, then parses the edited source again to verify selected and unselected bindings. The catalog adapter copies present values without removing the source. Existing destination entries or metadata block the split. Source metadata stays untouched. The reviewed plan uses the same commit and rollback path as other key changes.

## File reviews

Source and catalog planners expose the same before and after text used for writing. The JSON adapter keeps existing sibling bytes and follows compact or indented insertions. First translator insertions infer quotes and statement endings from nearby code. Studio does not format entire user files.

Each catalog handler and wizard scan session owns a file review store. The browser requests a path list by review token and one file by numeric index. It cannot supply a filesystem path. Only a successful commit adds a history entry with a fresh identifier. An undo or redo request must also match the current history revision and the next eligible entry. Pending and applied collections each retain up to 20 batches with a 32 MiB UTF-8 budget per collection, always keeping the newest batch. This in-memory history is separate from setup recovery and the inspector’s per-language versions.

The optional TypeScript check verifies the original bytes and overlays proposed content on a compiler host for the root configuration. It runs synchronously on the server and reports project diagnostics without emitting files. Normal revision and conflict checks still run at apply time. See [Review full files and history](../packages/cli/README.md#review-full-files-and-history).

## Batch recovery

Catalog saves, extraction, scan replacements, key operations and their undo and redo use the same synchronous journal around their existing writers. The server verifies all expected bytes, flushes a private temporary file and renames it into place before editing project files. Each record contains the starting and proposed bytes, relative paths and a checksum bound to the project path, device and inode. The checksum detects corruption. The local user account and state directory are trusted.

A per-project lock coordinates batch writers sharing that directory. A live owner blocks other writers. After process termination, the next writer exclusively claims a successor lock before resolving the stale record. Recovery checks every path, skips original bytes and reverses only files that still match proposed bytes. The record remains available if recovery is interrupted. Keeping the current files requires explicit confirmation. See [Recover an interrupted batch](../packages/cli/README.md#recover-an-interrupted-batch).

The journal covers process interruption. It does not provide a filesystem transaction, power-loss guarantees or coordination with external editors or other accounts. Successful history remains in memory. New commits remove undone entries from that history. Setup installation records use a different file and lifecycle.

## Editing JSON messages

The inspector derives a select, cardinal or ordinal model from a single ICU expression with simple branches. Select options match a string or fall back to `other`. Core uses FormatJS parser locations to update one branch without serializing the rest. The sample uses IntlMessageFormat for output and Intl.PluralRules with the corresponding cardinal or ordinal rules for the highlighted category, with exact selectors taking precedence and `other` as fallback. Unsupported drafts remain editable as source. Sample inputs stay in the inspector. The opt-in embedded preview receives the formatted text only.

### Translation drafts

The inspector keeps modified editors mounted by message key and editing locale while the user navigates. A draft retains its original signed catalog entry, input and sample state in the Studio tab. The draft list holds only the identifiers. Saving, reverting to the original text or discarding a draft removes it from the list. Closing or reloading Studio clears session drafts.

A successful edit changes the revision of the entire locale file. The inspector remembers the last revision it saved for each locale. When saving a second draft with a different revision, it requests a fresh signed entry and uses it only if the file revision matches that local save and the original translation value is unchanged. Otherwise the original signature and revision still apply. The adapter checks the revision again at write time.

A translation save that returns HTTP 409 offers a comparison dialog. Opening it reads a fresh signed entry. Applying a merge updates the editor baseline to that entry while keeping the result local. Cancelling leaves the original baseline and draft intact. The next explicit save goes through the same revision and ICU checks. For configured rich text keys the server checks the revision before comparing signatures so an external change to the arguments is reported as a conflict.

### Translation history

The inspector keeps an in-memory history per key and locale for the lifetime of the tab. After a successful write, it records the replaced ICU text, the action and the time. The newest 20 records are visible in version history. A separate stack of up to 20 previous values supports consecutive undos. An undo pops that stack only after the write succeeds. A save against a different baseline starts a new undo chain.

Undo stages the previous text as a draft and saves through the same revision and validation checks as manual edits. A failed undo leaves that draft available for recovery. Restoring from the history list only stages a draft. Neither action can replace unsaved edits. The history contains no editing tokens and requires no new files or API endpoints.

### Comparing messages

Core uses ICU source locations to compare plural, ordinal and select options by argument, occurrence and selector, including nested options. It keeps original offsets so each version retains its own source order and spelling. If either message fails to parse, both are compared as plain text.

Each comparison uses locale-aware word segmentation and a longest common subsequence after trimming shared ends. When the remaining token counts multiply to more than 250,000, Studio marks the unmatched middle as a single replacement to bound memory use. History compares the selected version with the current saved value. Conflict review compares the file with the local draft. The UI renders source fragments as React text inside deletion and insertion elements. Merge and restore actions always use the original strings.

### Merging ICU forms

Studio compares the original signed value, the current file value and the local draft. For a single matching ICU variant, it merges selectors independently. A change on one side wins when the other side matches the original. Identical edits need no decision. A deletion and a competing edit require a choice. Nested variants follow the same rules when they occupy a whole form. Otherwise a conflicting form is presented as a single choice.

The result follows file order, inserting new draft selectors before `other`. The inspector requires all conflicting forms to be resolved before applying the proposed merge. Choosing a whole version switches to manual editing. Applying the result only updates the draft and its baseline. The next explicit save still checks the reviewed revision.

The comparison dialog derives sample controls from the active ICU branches of the merged source. Exact selectors take precedence over locale rules, which use the count minus the plural offset. IntlMessageFormat renders the result in the editing locale. Branches that need additional values or application renderers show an unavailable state. Invalid or non-variant sources hide the preview. Sample state lives in the dialog and never enters the merge result, catalog or preview bridge.

The inspector and comparison dialog share a table of examples derived from the current source and editing locale. Core traverses a single root variant in source order and follows options that contain a single nested variant. Each plural uses explicit counts and a bounded set of representative inputs with the same selector rules as the interactive preview. Each path reuses its parent argument values. A missing sample does not prove a branch is unreachable. The table distinguishes missing samples, formatting failures and empty output.

The form editor and examples table derive missing categories from the same locale and plural type. Core selects samples as if those categories were present, then formats the original message to show the actual fallback. Exact selectors still take precedence. Each missing row can insert a copy of the raw `other` branch before that branch in the same ICU node. Studio sends this new source through the existing draft or manual merge handler. Unresolved merge choices disable insertion.

### Embedded sample text

The development bridge advertises eligible keys in `i18n:keys.sampleKeys`. Studio sends `i18n:sample` with the selected key, locale and formatted draft text to the embedded frame. A null text resets that key. The bridge checks the sending window, origin, locale and catalog membership. It updates single text nodes without parsing HTML and tracks their previous values in memory. The mutation observer incorporates new application text before reapplying a sample. Cleanup restores only text still owned by the preview.

**Show in app** works after hydration for server and client labels. Its draft text stays in the frame.

### Request-scoped samples

The optional [server preview](../packages/cli/README.md#render-samples-on-the-server) advertises eligible keys through `i18n:language.requestSampleKeys`. Studio serializes the selected key, locale and typed values into the embedded URL only on explicit submission. It remounts the frame on submission and reset, and removes `__i18nSample` when recording routes. Treat URLs as observable and replayable.

The development page calls `requestSamples` with its own map of allowed labels and defaults. The function validates a single override against the current locale and exact argument shape. It leaves the original map untouched and stores no state between renders. Only translation calls consume the resulting values. Production pages skip the dynamic import and the helper independently checks development mode and Studio origin.

Core converts simple numeric and currency samples into numbers and UTC date and time samples into millisecond timestamps. A per-translation display time zone affects local formatting only. Unsupported styles and conflicting types for a repeated argument fall back to source editing.

## Local server security

The packaged wizard and live editor check the request host before serving HTML, assets or API responses. The wizard allows both loopback names on its listening port. The live editor uses the configured Studio authority. The [operator guide](../packages/cli/README.md#local-access-and-privacy) covers SSH forwarding and the trust assumed for local processes.

The CLI embeds client configuration in an inert JSON block with escaped opening angle brackets. The editor parses the block before mounting. Both CLI servers limit scripts to their own origin and disable form submissions, plugins and base URL changes. [Frame ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) prevent embedding Studio. [Frame sources](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-src) allow the configured application in live Studio and disable frames in setup. The [referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) limits referrers to same-origin requests. These headers apply to the CLI servers. The contributor Vite server and the preview application's HTTP policy are separate.

Browser messages are checked against the expected window and origin. Setup mutations check a per-session token and revision. Catalog edits bind the revision and target to a server-issued signature. These checks protect the browser workflow. Processes with local access can initiate their own sessions. Studio assumes a trusted project, toolchain and filesystem throughout an operation.

### Catalog and source writes

The CLI serves `/api/catalog`. The contributor command `pnpm dev:workspace` mounts the same handler through Vite. It accepts same-origin JSON POST requests up to 64 KiB. For a project text review, the server counts the serialized UUID list separately and caps the entire request at 1 MiB. The wizard applies the same review cap while retaining its normal 16,384 character budget outside the list. Both handlers reject oversized selections as a whole. A read returns the raw value, a SHA-256 revision of the file and a signature bound to the server session, operation, locale, key and revision. A save requires this signature and valid ICU syntax. Syntax validation does not check whether the component provides every required argument.

The JSON adapter resolves an existing string in a configured file using source offsets. It rejects ambiguous paths and symlinked files. It writes the replacement to a sibling temporary file, rechecks the source and renames the temporary file over the original. This detects stale edits without locking out external writers. An external write between the final check and rename can still race. Next.js refreshes the imported catalog through its development file watcher.

## Runtime responsibilities

| Part                | Responsibility                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| CLI                 | Start the application and Studio together on demand, report startup failures and shut down both processes.                           |
| Next.js integration | Expose the effective locale, apply temporary preview settings and mark translated elements rendered by Server and Client Components. |
| Browser bridge      | Highlight marked elements and send the selected key, locale and rendered example to Studio during inspection.                        |
| Studio UI           | List views, group keys by configured namespace, show raw messages and rendered examples, and submit edits.                           |
| Studio server       | Validate requests and ICU messages, detect stale edits and coordinate storage.                                                       |
| JSON adapter        | Resolve configured catalogs and read or update a single message while preserving unrelated entries.                                  |

Ordinary development should work without Studio. Production builds must exclude the inspector, preview overrides and Studio write endpoints.

## A checkout edit

1. The developer opens the checkout view inside Studio. The application renders its own route with its existing session and data.
2. The application resolves Swedish from the user profile. The developer previews Polish. Server and client rendering use Polish at the same URL. Clearing the override restores Swedish without writing to the profile.
3. The developer clicks a marked button. The bridge reads its explicit key, such as `ui.checkout.pay`. Two buttons with identical labels can refer to different keys.
4. Studio loads the raw Polish message and its revision. The rendered example may include formatted values, so it cannot substitute for the raw ICU source.
5. The server validates the edit and checks the revision. An invalid message or a conflicting change leaves the file untouched and the draft available for correction.
6. On success the application displays the updated label after refresh. The Git diff contains only the intended catalog edit.

## Boundaries

- The application owns locale selection. A catalog adapter owns translation storage. Localized database records such as product descriptions are a separate concern.
- Keep filesystem access in the local server. Accept configured locales and keys, resolve paths on the server and restrict writes to configured catalogs, reviewed component edits and the fixed project metadata file.
- Restrict Studio to local development and validate the origin and session of requests that can modify files.
- Keep domain rules independent of React, Next.js and the filesystem. For example, grouping a key by namespace requires only a key and the project rules.

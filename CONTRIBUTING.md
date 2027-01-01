# Contributing to i18n Studio

## Local development

Use Node.js 24+ and pnpm 12.18.0. Run `pnpm install --frozen-lockfile --ignore-scripts` from the workspace root. See the [roadmap](docs/roadmap.md) for milestones.

| Command                       | Purpose                                                                 |
| ----------------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`                    | Start the Next.js playground on localhost port 3000                     |
| `pnpm dev:studio`             | Start the React and Vite view catalog on localhost port 4400            |
| `pnpm dev:docs`               | Start the documentation site on localhost port 4402                     |
| `pnpm docs:screenshots`       | Regenerate Studio images in the documentation site                      |
| `pnpm docs:screenshots:check` | Compare current Studio views with existing images without updating them |
| `pnpm test:handbook`          | Build and verify the handbook and contextual help together              |
| `pnpm test:help`              | Follow contextual links from Studio and setup to the exported handbook  |
| `pnpm test:docs`              | Build and test the exported documentation in Chromium                   |
| `pnpm media:init`             | Build Studio and create a missing playground media directory            |
| `pnpm dev:i18n`               | Alias for `pnpm dev:i18n:next`                                          |
| `pnpm dev:i18n:next`          | Start Studio on port 4400 with the Next.js playground on port 3000      |
| `pnpm dev:i18n:react`         | Start Studio on port 4403 with the React playground on port 5173        |
| `pnpm dev:i18n:i18next`       | Start Studio on port 4404 with the react-i18next checkout on port 5174  |
| `pnpm test:i18next`           | Test native inspection, Compare, JSON refresh and production isolation  |
| `pnpm test:react`             | Test the React shop in Chromium with Studio and Vite preview            |
| `pnpm dev:workspace`          | Run the playground, Studio with hot reload and the linked handbook      |
| `pnpm build:studio`           | Build the CLI, browser integration and editor                           |
| `pnpm benchmark:scale`        | Build and measure scans, review and rollback in a temporary project     |
| `pnpm pack:cli`               | Build and verify an npm archive in `dist/`                              |
| `pnpm test:rc`                | Verify one release archive with npm and Yarn 4                          |
| `pnpm test:cli`               | Install the packed CLI offline and exercise a separate project          |
| `pnpm test:watch`             | Run Vitest in watch mode                                                |
| `pnpm test`                   | Run all tests once                                                      |
| `pnpm typecheck`              | Generate Next.js route types and check all workspaces                   |
| `pnpm lint`                   | Check TypeScript and import boundaries with ESLint                      |
| `pnpm format`                 | Apply Prettier                                                          |
| `pnpm format:check`           | Verify formatting without editing files                                 |
| `pnpm build`                  | Build all workspace apps and packages                                   |
| `pnpm check`                  | Run tests, type checks, lint, formatting checks and builds              |

## Documentation site

Run `pnpm dev:docs` and open [the local handbook](http://localhost:4402/). The [documentation map](docs/documentation-map.md) lists the exported guides. The product tour lives at `/`, the guide introduction at `/docs/` and the workflow gallery at `/explore/`. The [Learn index](http://localhost:4402/learn/) links to eleven practical tutorials. The published package README remains the complete reference.

Use `apps/docs/src/features/handbook/catalog.ts` for guide metadata and sections. The catalog drives static routes, sidebar links and client-side search. Keep paths stable and include relevant control names and command flags. Use `pnpm --filter @i18n-studio/docs build` for a static export in `apps/docs/out/`. The current build assumes deployment at the origin root with directory index support.

Keep the tour and gallery in [Discovery](apps/docs/src/features/handbook/Discovery.tsx) aligned with the documentation map. Reference an existing guide slug for every example. Tour scenes require a guide figure. Gallery cards reuse the same figures or show illustrative examples when no capture exists.

After installing Chromium as described below, run `pnpm test:docs` separately from `pnpm check`. The tests use Python 3 to serve only the export on loopback port 4412. Verify keyboard navigation, anchor links, zoom, copy controls, phone layouts and both color schemes. Use synthetic data for examples and retain the original colors of product screenshots.

### Verify the handbook

Run `pnpm test:handbook` with Python 3 and Playwright Chromium installed. It builds Studio and the handbook, follows help links, then runs the documentation suite against the same export. Use `pnpm test:docs:export` only when the export and local CLI are already built. Run these checks separately from builds and captures.

The documentation job in [Package compatibility](.github/workflows/compatibility.yml) runs this command on pushes and pull requests with read-only repository permissions. It checks the [inventory](docs/documentation-map.md), links and fragments, image dimensions and alternative text, downloads, video playback, keyboard interaction and six representative accessibility scans per viewport and theme. It visits all mapped routes at 320 and 1440 pixels in light and dark modes. The link audit covers local destinations. Check external services separately.

Before publication, run `pnpm check`, `pnpm docs:screenshots:check`, `pnpm pack:cli`, `pnpm docs:setup:check` and `pnpm test:handbook` in order. Exact pixel comparisons use the capture environment because system fonts and rendering differ between machines. Inspect any differences before regenerating references.

### Netlify build scope

For Git-triggered deploys, [Netlify](netlify.toml) compares the cached revision with the incoming revision. Changes under `apps/docs/` or to `netlify.toml` trigger a build. Missing history also allows a build. Changes limited to Studio, the CLI, the lockfile or repository Markdown skip the site build. GitHub Actions still checks the repository independently.

Update `apps/docs/` with the release whenever the handbook changes. Publishing to npm alone does not trigger a site deployment. For a shared dependency change that needs an immediate rebuild, a [Netlify build hook](https://docs.netlify.com/build/configure-builds/ignore-builds/) bypasses the ignore rule.

### Hosting checklist

1. Confirm the destination, revision and publication approval. The verification job has no deployment step. Keep the last working export for rollback.
2. Serve the contents of `apps/docs/out/` at the root of a dedicated HTTPS origin. Preserve `_next/`, directory indexes, media and sample downloads. Serve WebM as `video/webm` with byte ranges. A repository subpath requires changes to root-relative URLs and a new audit.
3. Preview locally with `python3 -m http.server 4402 --bind 127.0.0.1 --directory apps/docs/out`. Open `/learn/cart/` directly, reload, play the clip, switch themes, search for a guide and follow `/docs/transfer/import/#fix`. Check the JSON, CSV and XLSX downloads. Confirm a missing route returns HTTP 404.
4. Repeat on the approved origin, including a help link from Studio. Verify the SSH walkthrough on a separate host. Restore the previous export if navigation or assets fail. Update public links only after verifying the destination.

### Contextual help

The development workspace connects Studio to the handbook at `http://localhost:4402`. Run `pnpm dev:workspace` and open Checkout in Studio. Select `views.checkout.itemCount`, enter 22 and follow **How plural forms work**. Close the article to return to the same sample.

To use the locally built CLI separately, run `pnpm dev:docs` in one terminal and one of the following commands in another. Restart the CLI after changing the origin. This setting applies to the current source checkout and is absent from the published 1.3.0 package.

```sh
I18N_STUDIO_DOCS_ORIGIN=http://localhost:4402 pnpm setup:demo
I18N_STUDIO_DOCS_ORIGIN=http://localhost:4402 pnpm dev:i18n
```

Set `I18N_STUDIO_DOCS_ORIGIN` to a trusted HTTPS origin or an HTTP loopback origin accessible from the browser. Use a canonical origin without credentials, path, query or fragment. A trailing slash is optional. For SSH, forward the handbook port privately or serve the handbook on the browser machine. An unset variable uses the [hosted handbook](https://dev-i18n-studio.cislowski-karol.com/). Set the variable to `off` or an empty string to disable external help and palette guides. Invalid overrides also disable both. The Studio build indexes titles, groups, paths and keywords from the handbook catalog. Restart the dev server or rebuild Studio after changing the catalog. Studio makes no availability probe. The user opens a fixed path in a separate tab without a referrer, opener or project-specific parameters.

Maintain the [topic registry](apps/studio/src/shared/HelpLink.tsx) alongside the [documentation map](docs/documentation-map.md). Run `pnpm test:help` on its own with Python 3 and Playwright Chromium installed and ports 3013, 4413 and 4412 free. The suite uses a disposable playground, temporary wizard projects and a synthetic language readiness response. It checks keyboard navigation, the actual exported articles and fragments, and whether local edits survive. Leave the environment variable unset for the standard screenshot captures. Update the Help dialog highlights when preparing each release. The version comes from the CLI manifest at build time.

### Record the Learn tutorials

Match each [tutorial](apps/docs/src/features/handbook/tutorials.ts) to its Explore slug. Each step needs an instruction, a verifiable outcome for the checklist and a corresponding guide. Describe the silent video in the transcript. The player uses native controls and waits for a user action to load the WebM. Progress is scoped by tutorial in local storage and can be reset independently of application changes.

Follow the setup capture prerequisites below, including `pnpm pack:cli`. Reserve 3013, 4413, 3014 and 4414. Run `pnpm docs:recordings` separately from screenshot captures, `pnpm check` and `pnpm test:docs`. Builds replace the local CLI while the demo runs. Playwright replaces nine recordings under `apps/docs/public/lessons/` and takes a JPEG poster from each available video. To regenerate only the posters run `node tests/documentation/posters.mjs`. Inspect the full result after each run. Timing and compression can vary. Check for legibility, synthetic data and unintended paths. Keep clips under one minute. Run `pnpm test:docs` to verify playback, links, keyboard controls and progress.

- [Coffee and Checkout](tests/documentation/playground.lesson.ts) use the disposable docs playground. The scenarios check the saved and restored label, unchanged sample catalogs, selective import, source comparison and a new failing CI finding.
- [Lamps](tests/documentation/lamps.lesson.ts) installs the local archive in a temporary shop, adds a workspace package, changes real source files and verifies the connected preview. The language lesson then seeds two keys and activates a draft. The demonstration deliberately activates with outstanding reviews in a disposable copy.
- [SSH](tests/documentation/remote.lesson.ts) is opt-in. Start the wizard in a fresh copy of the untranslated lamp-shop fixture with `yarn dev-i18n-studio init --port 4401 --no-open` on a private test host. Forward local 4401 to remote 127.0.0.1:4401. Confirm the project contains only synthetic data. Run `STUDIO_SSH_DEMO=1 pnpm exec playwright test --config tests/documentation/lessons.config.ts remote.lesson.ts`, then regenerate posters. Close the tunnel and wizard. The loopback rehearsal additionally sets `STUDIO_LOOPBACK_DEMO=1` for a local forward bound to 127.0.0.2. The browser only scans and filters text. Test port rejection separately.

### Capture the setup wizard

Run `pnpm pack:cli` to prepare the verified 1.7.0 archive and build the local CLI. Keep ports 3014 and 4414 free. Install Chromium and make Yarn 4.18.0 available through Corepack. Run `pnpm docs:setup:check` to compare 17 wizard images, 8 language management images, 5 integration images and 3 setup troubleshooting images. Use `pnpm docs:setup` to regenerate them deliberately, inspect the results and repeat the check. These commands use the same rendering settings as the playground captures below.

The [walkthrough](tests/documentation/setup.walkthrough.ts) copies the lamp shop into a temporary directory, installs the archive and next-intl with Yarn, scans the source, previews route choices, applies browser preferences and launches the app. It reviews two “Add to cart” buttons while leaving the third occurrence unchecked. The repeated replacements are previewed only. Yarn may download dependencies. After setup, the [language walkthrough](tests/documentation/languageWalkthrough.ts) seeds two shop keys and restarts the temporary installation to verify drafts, comparison, activation, archiving, reactivation and fallback lookup. Allow both servers to exit between runs. The second scenario uses a separate Pages Router fixture and the built CLI. The other scenarios use a synthetic workspace with server functions and a restart with pending setup changes. All scenarios isolate recovery records and clean up their temporary projects. Review the PNGs under `apps/docs/public/screenshots/setup/` and update [the setup guides](apps/docs/src/features/handbook/setup.ts) if dimensions or behavior change.

### Capture documentation screenshots

Install the workspace dependencies and Playwright Chromium. From the repository root, run `pnpm docs:screenshots` to replace the reference PNGs in `apps/docs/public/screenshots/`. Review the changes before committing. Then run `pnpm docs:screenshots:check` for a fresh comparison and `pnpm test:docs` to check the exported articles. A failed generation can leave some updated images. Inspect the complete run before accepting any changes.

Both commands build the CLI, start Studio on localhost port 4413 and run the playground on port 3013. They recreate the disposable `apps/playground-next/.next-e2e/docs` directory. Keep both ports free. Run one capture process at a time. Use a clean playground checkout with synthetic data. The generator copies local components, then replaces the Swedish and Polish catalogs with [test fixtures](tests/e2e/fixtures). Inspect every new image for sensitive content.

The [capture scenarios](tests/documentation/studio.capture.ts) use Chromium at a fixed scale with US English browser settings, UTC, a fixed browser clock and reduced motion. The Studio preview uses Swedish and Polish. Use the same OS, installed fonts and Playwright version when comparing pixels. Review differences under `test-results/docs-captures/` before regenerating a baseline. To isolate one scene, append a filter such as `-g "coffee shop"` to either command.

The [Studio usability scenarios](tests/documentation/usability.capture.ts) cover dark mode, panel settings, handbook search, practice, favorites, source inspection and the diagnostic report. Use the same Node.js version as the reference capture when comparing the report.

The [migration scenarios](tests/documentation/migration.capture.ts) use temporary components for formatted counts and key refactoring. The [message scenarios](tests/documentation/messages.capture.ts) use fictional arguments and check preview resets and renderer validation. Keep [shared capture helpers](tests/documentation/captureTools.ts) independent of any one scene.

The [rollout scenarios](tests/documentation/rollout.capture.ts) verify source comparisons, transfers, diagnostics and simulated layouts. The Polish ui examples under [samples](apps/docs/public/samples/) are imported alongside fresh exports. To refresh them after an intentional fixture change, inspect the ui-pl files saved under the transfer test output in test-results/docs-captures, copy the reviewed files into samples, normalize CSV line endings to LF and rerun both checks.

The [reference scenarios](tests/documentation/reference.capture.ts) verify focus restoration, simulate a missing catalog API and compare a namespace mismatch with a first translator insertion. The documentation tests type-check the six Next.js snippets from the rendered guide together using the installed playground dependencies. Keep their order aligned with the file list in tests/documentation/reference.docs.ts. Check the [public API contract](docs/package-compatibility.md) against the release archive when updating the reference. Keep the compatibility table aligned with tests/cli/compatibility.mjs. Use loopback-only forwarding and disposable test projects when verifying the SSH example.

The editing and recovery scenarios change files only in the disposable copy. They test an external edit, a rejected save, version history and stale batch protection. Use the configured server and keep a single capture worker. The external preview also opens a local browser tab.

1. Add a scene with an explicit view, a stable UI assertion and a feature-relative PNG path. Capture the page for context or a visible locator for a focused crop.
2. Set the figure section ID, file path, native dimensions, descriptive alternative text and a caption explaining the visible result. Keep the primary figure for the tour or gallery. Add screenshots for other sections via `additionalFigures`. See [workspace](apps/docs/src/features/handbook/workspace.ts) and [editing](apps/docs/src/features/handbook/editing.ts).
3. Include the route in the [article checks](tests/documentation/site.docs.ts) or [workspace checks](tests/documentation/workspace.docs.ts). Verify both themes, keyboard zoom and phone scrolling. Keep screenshot colors independent of the documentation theme.

## Maintain agent skills

Edit the distributable instructions in `packages/cli/skills`. Keep the [bundle index](packages/cli/skills/bundle.json), Codex prompts and [workflow examples](docs/agent-skills.md#choose-a-workflow) aligned. Bump the bundle version independently of the CLI when instructions change. Verify the actual CLI and UI operations against synthetic data. Keep read-only workflows separate from proposed edits. Do not promise Studio history for external writes.

Run `pnpm test` for inventory, ownership, upgrades and recovery. Exercise the setup wizard and Settings in Chromium. The archive tests compare every exported and installed asset and rehearse a migration, missing translation and key move against the same baseline. These fixtures verify Studio behavior. Validate agent selection and task execution separately before claiming native client support.

## Verify an npm archive

See the [public package contract and compatibility matrix](docs/package-compatibility.md) for the frozen API, independent consumer builds and CI reproduction steps.

Use `pnpm pack:cli` or its alias `pnpm test:cli`. The build stages the CLI, browser integration, server, Studio and README in a temporary directory. It removes development dependencies and build scripts from the distribution manifest. The test installs that exact archive offline with npm, checks exports and declarations, exercises setup and catalog editing, then builds a separate Next.js App Router application with webpack. The fixture links workspace copies of the framework and TypeScript peers. It installs Studio from the archive.

A successful run copies the verified file into `dist/` and prints its path and integrity. An older archive can remain after a failed run. Use the output from a successful run. This command never publishes. The archive includes the repository's MIT license. Vite generates separate dependency notices for the browser, server and pseudolocalization bundles.

Run `pnpm test:rc` before publishing a release. It repeats the consumer test with the same archive using Yarn 4.18.0, Corepack and the node-modules linker. Cache this Yarn version in Corepack beforehand. The test disables network access for Yarn and links the framework peers after installation, so Yarn can report missing peers during installation. Both consumers check the exact version, public access and the intended distribution tag in the installed manifest. Update the version assertion in `tests/cli/consumer.mjs` when preparing a new release. Repeat the [shop migration](docs/package-compatibility.md#rehearse-a-migration) with the same archive.

Before a registry release, check the package name and version again. A missing registry entry does not reserve the name. To simulate a stable release, replace the example filename with the archive printed by the successful build.

```sh
npm publish --dry-run --offline --ignore-scripts --access public --tag latest --registry=https://registry.npmjs.org ./dist/dev-i18n-studio-1.7.0.tgz
```

This offline check cannot verify account permissions. Obtain explicit approval before publishing any archive.

## Browser tests

Run `pnpm exec playwright install chromium` once, then `pnpm test:e2e`. Playwright uses the built CLI to start dedicated Studio and playground servers on localhost ports 4411 and 3011. The servers use a disposable copy under `apps/playground-next/.next-e2e/site` so browser tests can edit catalogs without changing tracked files. The copy uses fixed catalogs from `tests/e2e/fixtures` to preserve the identical-label scenario during live editing. Keep these ports available. Use the default single worker because edits in one test can reload another test’s preview. Run this suite separately from `pnpm check` for changes to the inspection workflow.

Run `pnpm test:e2e tests/e2e/urlMigration.e2e.ts` to check production URL migrations. The tests link workspace dependencies into temporary projects, apply the wizard, connect page-specific navigation and metadata, and run Next.js with webpack. Prefix tests verify prerendered files and browser behavior on localhost and IPv4 loopback. The IPv4 and mixed-rule fixtures also copy the built Studio package and verify development overrides with a preview cookie before the production build. The mixed-rule test type-checks generated files, connects a fixture-owned session adapter and verifies dynamic language selection, persistence and URL switching in production.

## Working on a change

1. Define an observable outcome and the most important failure case. For a bug, capture the steps that reproduce it.
2. Identify the feature that owns the behavior using the [architecture guide](docs/architecture.md). Explain any changes to public contracts or dependency boundaries.
3. Follow the [testing strategy](docs/testing-strategy.md) and [coding standards](docs/coding-standards.md). Keep unrelated refactoring out of the change.
4. Describe the outcome and verification in the pull request. Include reproduction steps for UI changes and call out any migration steps.

Use English for repository content, commit messages, pull requests and product copy. Use the appropriate target language for translations and localized examples.

## Completion checklist

- [ ] The change meets its acceptance criteria, including relevant edge cases.
- [ ] New or changed behavior has a test that failed for the expected reason before implementation.
- [ ] Relevant tests pass after refactoring.
- [ ] Type checking, linting, formatting checks and the build pass where applicable.
- [ ] Imports respect feature boundaries and public APIs.
- [ ] Documentation and examples match the change. Local links resolve.
- [ ] The change summary identifies any checks that could not run and why.

For documentation-only changes, review accuracy, examples, formatting and links. Mark inapplicable checks as such.

# Public package contract

Version 1.7.0 exposes the following entry points of `dev-i18n-studio`. Keep imports on these paths. The generated server bundle, internal files, browser messages and temporary wizard endpoints are implementation details.

| Import                           | Public API                                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `dev-i18n-studio`                | `defineConfig`, `studioRules`, types `StudioConfig`, `ClientConfig`, `StudioView` and `RegionalSettings` |
| `dev-i18n-studio/next`           | `getStudioLanguage`, `regionalPreview` and `requestSamples`                                              |
| `dev-i18n-studio/client`         | `Inspection`, `useRefreshMessages`                                                                       |
| `dev-i18n-studio/react`          | `StudioPreview` for client-rendered apps                                                                 |
| `dev-i18n-studio/vite`           | `studioVite` development plugin                                                                          |
| `dev-i18n-studio/bridge`         | `connectStudio` and the `Connection` type                                                                |
| `dev-i18n-studio/pseudo`         | `previewCatalog`                                                                                         |
| `dev-i18n-studio/loader`         | Default source loader used by `studioRules`                                                              |
| `dev-i18n-studio/inspection.css` | Inspection styles                                                                                        |

The executable is `dev-i18n-studio`. Preserve the wizard's `init` command with optional `--port` and `--no-open`, the `dev -- <command> [args...]` launcher and the [project checks](../packages/cli/README.md#run-project-checks). Automation relies on the documented exit codes and version 1 JSON report and baseline formats. Keep human-readable diagnostics separate from the JSON report.

The optional `comparison` field returned by `getStudioLanguage` lets the wizard bridge advertise independent frame languages. Existing callers can keep passing a third argument to override the frame locale explicitly.

The development loader uses `useRefreshMessages(origin, locale, messages)` in the generated client module. Existing wizard installations only need a Studio and Next.js restart after upgrading. The loader accepts an optional `addDependency` callback to watch the preview module.

## Shared imports in 1.7

Next.js and React are optional peers in the package. A clean installation can use the root, bridge and pseudo helpers without either framework. The [isolated consumer](../tests/cli/shared-consumer.mjs) checks these imports with strict TypeScript and declaration checking before linking the Next.js fixture. It checks dependency resolution from both the app and Studio.

Existing Next.js applications should keep Next.js 16, React 19 and React DOM 19 in their own dependencies. If you relied on automatic peer installation, declare those dependencies explicitly before upgrading. Keep existing Studio imports and configuration. The client and Next.js entry points still require the Next.js stack. `dev-i18n-studio/react` exports `StudioPreview` and `dev-i18n-studio/vite` exports `studioVite`. The [React integration](react-vite.md#manual-react-setup) uses the same package and leaves the existing Next.js imports unchanged.

The return type of `studioRules()` describes the loader rule Studio produces. Existing assignments to `NextConfig.turbopack.rules` continue to work. If you add unrelated rules, merge them in the Next.js configuration with `rules: { ...studioRules(), ...customRules }` instead of mutating the inferred result. The playground checks assignability against the installed Next.js types.

## Fallback preview additions for 1.1

The optional `ClientConfig.fallbacks` field maps each language to its next fallback. The inspector follows these links when reading original values. The optional `Connection.renderedCatalog` field supplies the effective messages to `connectStudio` and `Inspection` for rendered text detection. Keep `catalogs` unchanged so missing translations remain editable.

Existing callers can omit both fields. Wizard-generated live projects can opt in through [language settings](../packages/cli/README.md#configure-fallback-languages). Custom integrations must resolve messages in their own request loader before passing the effective catalog. No entry points or required properties changed.

## Reviewing changes

The [archive test](../tests/cli/consumer.mjs) compares the installed package with the [reviewed contract](../tests/cli/public-api.txt). It checks the package identity, module format, binary, entry points, engine and peer requirements, and TypeScript declarations including relative imports and re-exports. Package versions and compiled implementation code may change independently. A compiler update can change declaration formatting. Review the diff before accepting any change.

To inspect the candidate contract after `pnpm build:studio`, run the following from the repository root.

```sh
node --input-type=module -e "import {contract} from './tests/cli/contract.mjs'; process.stdout.write(contract('packages/cli'))" > /tmp/studio-api.txt
diff -u tests/cli/public-api.txt /tmp/studio-api.txt
```

Update the contract only as part of an intentional, reviewed API change with consumer coverage, changelog and migration guidance. Keep the executable tests for CLI behavior alongside this declaration check.

## Media verification in 1.5

Run `pnpm test:rc` to install a single archive with npm in an `app/` project and Yarn 4.18 in a `src/app/` project. Both use a custom `translations/` directory. The independent matrix uses `messages/`. Each fixture runs the installed `media init`, verifies that a second run preserves the manifest and rehearses upgrade, undo and upgrade again with the original 1.4 helpers. The production build must preserve the existing global image and render the selected market’s film and linked captions from server and client components. An unregistered or missing ID must not expose the market-required lesson.

Run `pnpm test:e2e tests/e2e/media*.e2e.ts tests/e2e/market*.e2e.ts tests/e2e/shop.e2e.ts` separately to exercise next-intl client and server helpers in production and load real playground images in the browser.

## Compatibility matrix

[GitHub Actions](../.github/workflows/compatibility.yml) builds and verifies the archive once. Each downstream job installs that same artifact in an isolated application with its own framework dependencies. For Next.js, the [consumer](../tests/cli/compatibility.mjs) checks that Vite is absent, runs `doctor`, builds an App Router page with webpack and TypeScript, verifies a translated message from next-intl in the static HTML and checks for development markers.

The [Vite consumer](../tests/cli/vite-consumer.mjs) checks that Next.js and next-intl are absent, imports the shared helpers and builds a React app. The production bundle must contain the page title and omit inspection markers. This checks packaging only.

Run all three dependency sets on Node.js 24 and 26 with npm bundled with Node, Yarn 4.18.0 using the node-modules linker, and pnpm 12.18.0. These eighteen combinations are regression targets. They sample the documented major versions and do not establish compatibility with every patch release or Yarn Plug'n'Play.

| Set       | Next.js | Vite  | React and React DOM | next-intl | TypeScript |
| --------- | ------- | ----- | ------------------- | --------- | ---------- |
| previous  | 16.4.6  | —     | 19.2.9              | 4.16.4    | 5.9.3      |
| workspace | 16.5.1  | —     | 19.3.1              | 4.17.2    | 6.0.3      |
| vite      | —       | 8.4.2 | 19.3.1              | —         | 6.0.3      |

To reproduce one job, select the Node version, ensure the package manager is on PATH and pass the exact archive printed by `pnpm pack:cli`. A registry connection is required. The fixture disables dependency install scripts.

```sh
node tests/cli/compatibility.mjs dist/dev-i18n-studio-1.7.0.tgz yarn previous
```

Refresh the workspace row and the test pins together when upgrading the playground. Check all jobs for the commit being released. A successful local run alone does not confirm the hosted result.

## Rehearse a migration

The [lamp shop](../tests/cli/shop) starts as a standalone Next.js application without Studio, next-intl or catalogs. Use Node.js 24+, Yarn 4.18.0, a registry connection and the Chromium build installed by `pnpm exec playwright install chromium`. From the workspace root, run `pnpm pack:cli` and supply the resulting archive path.

```sh
node tests/cli/migration.mjs dist/dev-i18n-studio-1.7.0.tgz
```

The test copies the shop to a temporary directory, installs next-intl and the archive with Yarn and uses the wizard in Chromium. It links the catalog and product buttons to one key while keeping the cart label unchanged. It checks scan reuse, live inspection, a CI baseline with a deliberate regression and production HTML on all three routes. The temporary directory is removed on exit. To experiment manually, copy the shop outside the workspace before installing dependencies.

Append `--complex` to test a dynamic CommonJS export, the real `@next/bundle-analyzer` package (installed only in the temporary shop), runtime metadata and a parallel modal slot. This variant also checks the custom response header, title and HTML language on the production server.

Use `--workspace` instead of `--complex` to run the complex shop inside a Yarn monorepo. The test installs Studio in the app, creates the workspace structure and selects a shared UI package in the wizard. It links the application dependencies at the workspace root to simulate hoisting. Chromium checks the shared navigation, a label in a local data structure, a formatted plural count and the migration dashboard. The test fails if Fast Refresh reports missing messages for the two extracted navigation keys. The workspace rehearsal also edits a draft in Austrian German, compares it with English, checks readiness, activates the draft and undoes activation before testing fallbacks. Production checks cover English and Polish on the home, product and cart routes.

Run all three variants against the same archive before each release. Use a fresh output directory or record the archive integrity so an older build with the same version cannot be mistaken for the tested one.

## Rehearse an upgrade from 1.0.0

Use a disposable Yarn 4.18.0 application with the node-modules linker, an existing Studio configuration and a nonempty catalog. Keep a copy of the original `package.json` and `yarn.lock` outside the app. Record checksums for the configuration and catalogs before testing.

1. Install the 1.0.0 archive and run `yarn dev-i18n-studio doctor`. Save this installed manifest and lockfile as the rollback point.
2. Run `yarn add -D dev-i18n-studio@file:/absolute/path/to/dev-i18n-studio-1.7.0.tgz` and repeat the check.
3. Restore the 1.0.0 manifest and lockfile, run `yarn install --immutable` and repeat the check.

At each step verify the installed version in `node_modules/dev-i18n-studio/package.json` and compare the checksums. This tests a package-only rollback. Undo any changes made through language settings separately before downgrading.

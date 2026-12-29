# i18n Studio

Inspect and edit nested JSON messages in a local Next.js App Router application. Use Node.js 24+. Keep Next.js 16, React 19 and React DOM 19 in your app dependencies. Shared configuration, bridge and pseudo helpers can be imported without Next.js. For React 19 with Vite and use-intl, follow the [manual setup](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/react-vite.md#manual-react-setup). The 1.7 development build also supports the [React setup wizard](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/react-vite.md#react-setup-wizard) and [editing text and media](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/react-vite.md#editing-text-and-media) with use-intl.

## Arrange your workspace in Studio 1.6

Choose **Workspace layout → Media** to see Inspector above Media Library. Turn on **Inspect** and select an image or video in your app. Use **Pin inspection** to keep that selection, then hold **Alt+P** with Studio focused to see the uncovered page.

Drag a tool by its title, resize from an edge or use the window controls with the keyboard. Dock tools as tabs or choose a **Lower panel** to view two at once. The browser remembers the layout per project. Save edits before reloading. See the [illustrated workspace guide](https://dev-i18n-studio.cislowski-karol.com/docs/workspace/tour/#tools).

## Localize media by language and market

In 1.5, register stores in **Settings → Markets**. In **Media Library**, choose a market and language for an override. Enable **Require a market** to prevent global fallback. Use **Compare** and **Media Health** to check clips and captions independently of the visitor’s language.

For existing 1.4 helpers, preview `dev-i18n-studio media upgrade` and review the files before running `dev-i18n-studio media upgrade --apply REVISION` with the returned revision. Preserve customized helpers and integrate them manually. Existing calls keep their global behavior. Pass the store ID explicitly to `getLocalizedMedia('se')`, `useLocalizedMedia('se')` or `localizedMedia(locale, 'se')`. See the [market preview integration](https://dev-i18n-studio.cislowski-karol.com/docs/media/library/#preview-market) for development previews.

Open **Media Library → Discover media** to group existing files by language. Review the selected uses before applying changes. To initialize an empty library from the configured app directory, run `dev-i18n-studio media init`. This creates a media folder beside the catalogs without overwriting existing files.

Choose **Add media** for a new key. Use **All languages** for shared files or add one variant per language. Choose **Compare** to check fallback sources and **Media Health** to check local files. Keep only public URLs in the manifest. Commit the generated helpers with the app. See the [media guide](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/media-localization.md) for client and server examples, captions and transcripts.

## Help in Studio

Open **Help** in the top bar to practice on a sample label or read **What’s new**. Press Ctrl+K (⌘K on Mac) and type `? plurals` to search the [handbook](https://dev-i18n-studio.cislowski-karol.com/docs/). Search runs locally. Only opening a guide contacts the site.

Set `I18N_STUDIO_DOCS_ORIGIN=off` before starting the wizard or Studio to disable external help. For a private handbook, set the variable to a trusted HTTPS origin or an HTTP loopback origin without a path, query or fragment.

## Local access and privacy

Run Studio only in a trusted checkout on a machine where you trust the other local users and processes. The CLI can load executable project configuration, start your development server and change project files. Use a private [SSH tunnel](#plan-an-integration) for remote work. Keep forwarded ports on loopback. Studio has no user login.

Open the exact Studio URL printed by the CLI. The live editor requires the configured hostname and port, even when both `localhost` and `127.0.0.1` reach the same server. The wizard accepts either name on its listening port. Run Studio as a top-level page. The embedded preview uses the application origin in your configuration.

Use fictional server samples. Review URLs, logs and JSON reports before sharing them. Setup and batch recovery files under `~/.i18n-studio/` can contain original source and catalog text. Keep this directory private on the machine running the CLI.

## Install the stable release

Install [i18n Studio 1.6.0](https://www.npmjs.com/package/dev-i18n-studio) in the Next.js application workspace with one of these commands.

```sh
yarn add -D dev-i18n-studio@1.6.0
npm install -D dev-i18n-studio@1.6.0
pnpm add -D dev-i18n-studio@1.6.0
```

For a new integration, run `yarn dev-i18n-studio init`, `npm exec --no -- dev-i18n-studio init` or `pnpm exec dev-i18n-studio init`. For an existing integration, [review the upgrade steps](#upgrade-from-the-public-beta) before installing.

If you used a local comparison preview or RC2, stop Studio, run the install command above and restart your development script. The generated live preview supports **Compare** without another setup run.

If Yarn reports that the release is quarantined, check `yarn config get npmMinimalAgeGate` and wait for the [minimum package age](https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate) to pass.

## Install a local build

Run `pnpm pack:cli` from the Studio repository root. The command prints the verified archive path and SHA-512 integrity value.

In your Next.js application, replace the example path with the path printed by the build.

```sh
npm install --save-dev /absolute/path/to/dev-i18n-studio-1.6.0.tgz
npm exec --no -- dev-i18n-studio init
```

You can also install the archive with `pnpm add -D /absolute/path/to/dev-i18n-studio-1.6.0.tgz` or `yarn add -D dev-i18n-studio@file:/absolute/path/to/dev-i18n-studio-1.6.0.tgz`. Install development dependencies in the build stage as well. If you share a lockfile, keep the archive at a project-relative path accessible to other developers and CI.

### Upgrade an earlier local build

If your project used the previous local archive, remove the old `i18n-studio` dependency and install the new archive. Update imports, including subpaths such as `dev-i18n-studio/next`, and change the executable in package scripts to `dev-i18n-studio`. Keep `i18n-studio.config.ts` and `i18n-studio.metadata.json` in place. Restart the development server.

## Upgrade from the public beta

These steps cover projects using `0.1.0-beta.0` or `0.1.0-beta.1`.

1. Record the installed version with `yarn why dev-i18n-studio`, `npm ls dev-i18n-studio` or `pnpm list dev-i18n-studio`. Finish or undo pending wizard changes with the current CLI. Stop Studio and Next.js. Save the manifest, lockfile, source, configuration, catalogs and metadata together, including any untracked files.
2. Check that the app uses Node.js 24+, Next.js 16 App Router, React 19 and next-intl 4. Install TypeScript for project checks. Keep the existing package imports, Studio configuration and catalogs.
3. For a registry install, use the [stable release](#install-the-stable-release) and continue at step 4. For a local install, build the archive with `pnpm pack:cli` in the Studio repository. Record the printed integrity value. Copy the verified archive to a fresh path such as `./studio-candidate.tgz` in the application and install it with one package manager.

   ```sh
   yarn add -D dev-i18n-studio@file:./studio-candidate.tgz
   ```

   With npm use `npm install -D ./studio-candidate.tgz`. With pnpm use `pnpm add -D ./studio-candidate.tgz`. Check the archive reference in the lockfile. Keep the file available for subsequent installs.

4. Run the [project checks](#run-project-checks). Resolve any failed prerequisites in `doctor` and review findings from `check` before [adopting a baseline](#adopt-a-ci-baseline).
5. If the wizard generated URL prefix routing, run `yarn dev-i18n-studio init` and [review routing upgrades](#upgrade-generated-routing-files). Review custom routing manually. Installing the package alone leaves application files unchanged.
6. Restart the app and Studio. Open the printed URL, inspect a translated message and switch preview languages. Test redirects and forms on affected routes. Stop both servers, unset `I18N_STUDIO_ORIGIN` and run the application's production build. Check the expected page text and verify that inspection controls are absent.

### Roll back an upgrade

Undo any pending wizard changes with the new CLI before switching versions. Stop both servers. Restore the saved application files, manifest and lockfile together, preserving any later edits separately. Run `yarn install --immutable`, `npm ci` or `pnpm install --frozen-lockfile` as appropriate. Confirm the original version and lockfile resolution, restart and repeat the route checks.

## Run project checks

Install Studio and TypeScript in the project. Run the executable in the application directory. No browser, Next.js development server or SSH port forwarding is required.

```sh
yarn dev-i18n-studio scan
yarn dev-i18n-studio doctor
yarn dev-i18n-studio check
yarn dev-i18n-studio report --format json > health.json
```

With npm, replace `yarn dev-i18n-studio` with `npm exec --no -- dev-i18n-studio`. With pnpm, use `pnpm exec dev-i18n-studio`.

| Command                | Behavior                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scan`                 | Lists hardcoded candidates with project-relative locations, even before setup. Shows counts of active occurrences, repeated phrases, exclusions and skipped entries.                 |
| `doctor`               | Checks Studio configuration, catalog structure and ownership, TypeScript availability, exclusions, metadata and pending batch recovery. This checks Studio prerequisites only.       |
| `check`                | Lists hardcoded occurrences, missing or blank translations, invalid ICU and differences in variables, options or tags. Direct references can expose keys missing from every catalog. |
| `report --format json` | Writes one versioned JSON object to stdout. Includes language coverage, issue details, repeated phrases, possibly unused keys, dynamic reference counts and scan statistics.         |

Of the commands above, all except `scan` import the project's `i18n-studio.config.ts`. Use a trusted configuration. Keep it free of side effects and direct writes to stdout. In JSON mode console logs go to stderr. Reports can include source text, message keys and paths. Review them before sharing.

Exit code **0** means the command succeeded. **1** means `check` found issues. **2** indicates an invalid invocation, configuration or operational failure. Skipped entries cause `check` to exit with **2**. A partial report remains available with `complete: false`. Use `check` for the CI gate. Reporting and scanning succeed even when they find issues.

The report uses `version: 1`. Its `languages` entries count affected messages, while `issues` contains one entry per difference. For instance, a message missing two variables produces two `mismatch` findings. Repeated phrases are already represented by their individual occurrences. Possible unused keys and dynamic references require human review and do not fail the check. The same [project health](#check-project-health) scan limits and exclusions apply.

### Project skills

From the app directory, run `dev-i18n-studio skills context` to [identify the application](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/agent-skills.md#identify-the-application) without loading its configuration. The 1.7 development build reports `react-vite`, `next-app` or a null integration with a reason. Verify the provider and imports before proposing source changes.

The [eight project skills](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/agent-skills.md#choose-a-workflow) cover audits, setup, migration, translation, key refactoring, languages, media and change review. For example, ask `$i18n-studio-translate` to prepare an import for missing Polish messages, then inspect the proposed values in Studio. Installation grants no permission to edit the app.

In the setup wizard, select agents under **Review → AI Agent Integration** and inspect the file changes before applying. Leave the boxes unchecked to skip. Wizard undo covers the selected skills and application setup together.

For existing projects, open **Settings → AI Agents** to install, update, remove or undo skill changes. Each operation has a file preview. Settings shares its undo history with the skills CLI.

From the terminal, preview the skill bundle with `dev-i18n-studio skills init --target codex`. Review the files, then repeat with `--apply REVISION` using the returned revision. Check the installation with `dev-i18n-studio skills doctor`. Installation and package upgrades never enable skills automatically. See [targets, updates and recovery](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/agent-skills.md#install-or-upgrade-project-skills).

### Agent Review

Open **Agent Review** from the sidebar, choose a target language and download a template. Ask the agent to fill the proposed values without editing your catalogs. Load the result, inspect new and existing issues, then apply selected keys or groups. Export feedback before closing. See the [proposal format and review limits](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/agent-skills.md#review-a-recorded-translation-batch).

### Read-only agent audit

Run `dev-i18n-studio audit` for a source-only JSON scan without loading the app configuration. Use `dev-i18n-studio audit --trusted-config` for a trusted application. Append `--baseline FILE` in trusted mode to classify known and new issues. Exit 0 means no actionable findings in scope, 1 indicates findings and 2 means incomplete results or an error. Read `complete` before using issue statuses. See the [audit contract](https://github.com/KarolCislowski/i18n-studio/blob/main/docs/agent-skills.md).

### Adopt a CI baseline

In a project with existing issues, review the output of `check` and capture the accepted findings once.

```sh
yarn dev-i18n-studio check --write-baseline i18n-baseline.json
```

Commit the reviewed file alongside the project. After installing development dependencies in CI, run the following command on each change.

```sh
yarn dev-i18n-studio check --baseline i18n-baseline.json
```

The check prints new findings and counts known ones. It exits with **1** for new findings even if the total falls. An unreadable or invalid baseline and an incomplete scan still fail with **2**. Capture requires a complete scan and refuses to overwrite an existing file.

Version 1 stores sorted SHA-256 fingerprints, one per finding. A catalog finding matches by category, locale and key. Mismatches also include the reference locale and difference. A hardcoded occurrence matches by file, component, kind, role and text. Line shifts are harmless. Moving to a different file counts as new. Identical occurrences within the same context are counted together, so only extra copies fail.

After fixing issues, capture to a fresh path, review the changes and replace the old baseline. Until then, a resolved finding can return unnoticed. Avoid automatically refreshing the baseline in CI.

## Plan an integration

With the CLI installed, run `npm exec --no -- dev-i18n-studio init`, `pnpm exec dev-i18n-studio init` or `yarn dev-i18n-studio init` beside the application's package.json. No Studio configuration is required. The CLI prints a local URL with a dynamically assigned port and tries to open it in an interactive terminal. Use `--no-open` to skip launching the browser. Stop the wizard with Ctrl+C.

For VS Code Remote SSH, run `npm exec --no -- dev-i18n-studio init --port 4401 --no-open`, `yarn dev-i18n-studio init --port 4401 --no-open` or `pnpm exec dev-i18n-studio init --port 4401 --no-open`. In the **Ports** view, forward port 4401 to the same local port. For live preview, also forward the selected Studio and Next.js ports. Open [the wizard](http://localhost:4401) on your computer. The server listens on IPv4 loopback and accepts both localhost and 127.0.0.1 on the chosen port. If the port is busy, choose a free port on both machines.

For example, if the default preview ports are busy, select Next.js port `3010` and Studio port `4410` before applying changes. Forward all three ports with matching local and remote numbers. With OpenSSH, run the following command on your computer, replacing `your-host` with your SSH destination. Keep the tunnel open while using the wizard and Studio.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 4401:127.0.0.1:4401 -L 4410:localhost:4410 -L 3010:localhost:3010 your-host
```

**Check ports** tests availability on the remote host. Check the local ports separately. A remapped wizard port can cause HTTP 403. If **Launch Studio** succeeds remotely but the editor is unreachable, check the Studio forward. If the editor opens but the embedded page is unreachable, check the Next.js forward. Use `localhost` for the generated preview URLs.

Review the router, declared dependencies, package manager and existing integration files. Select the language of the current text, additional languages and the default language. Choose browser preference, signed-in profile, URL prefix or language domain and download `i18n-plan.json`. The draft records the choices only. It cannot yet be applied by the CLI. Previewing changes leaves files untouched. Next.js starts only when you choose **Launch Studio** after live setup. Installation requires a separate confirmation. Continue below for manual configuration.

On **Review**, use **Try a visit** to test a guest or a signed-in profile. The profile strategy checks a signed-in user’s preference first. The URL strategy checks the prefix first. With **Skip the default language**, a bare address selects the default. For other visits without a match, a remembered choice takes priority over browser languages, then the app falls back to its default. Try `sv-SE, en;q=0.8` with Swedish enabled. The simulator shows the resulting address and explains the choice. Sample values stay in the current review screen and never change real cookies, profiles or the downloaded plan.

### Connect existing translations

Run `dev-i18n-studio init` in the application directory. On the first screen choose **Check existing setup**. The check reads local files without importing the application or its Studio configuration. Finish or undo pending setup changes first.

If the wizard finds a supported catalog directory, review the path and language list and choose **Connect** for that directory. The choice lasts for the current CLI session. Opening the editor leaves files unchanged. Saving a translation updates the original JSON directly. Keep a version control checkpoint. Catalog edits are outside setup undo.

The wizard checks `messages`, `locales`, `translations`, `i18n`, `i18n/messages`, `i18n/locales` and `shared/i18n` at the project root and under `src`. It also checks `public/locales`. Each directory must have one regular JSON file per locale, such as `en.json` or `pt-BR.json`. Use canonical tags with a two- or three-letter language code, nested objects and ICU-compatible string values. A directory can contain up to 100 language files totaling 16 MiB. Linked files, dotted property names, ambiguous keys, unsupported JSON contents and incompatible message syntax prevent connection. Check again if files are added or removed.

This catalog-only connection works with App Router, Pages Router and mixed projects. It leaves application routing, dependencies, hooks and source files alone. Check message semantics before editing catalogs from another library. There is no automatic conversion of i18next interpolation, locale subdirectories, YAML or remote storage. For other JSON paths or feature mappings, use [Studio configuration](#configure-feature-catalogs) with `dev`.

### Add a language in live Studio

Open **Settings → Languages** to see the configured languages and the share of catalog keys with a nonblank value. Hardcoded text is outside this count.

1. Choose **Add language**. Search by English or native name, or enter a locale code such as `de-AT`. Select the exact variant.
2. Leave **Language status** set to **Draft** for Studio-only preview. Under **Start from**, choose empty catalogs or copy an existing language. Each copied message starts with **Needs review**, even when the source was approved. Copying preserves the original message text, including ICU forms. Check plural categories for the target language.
3. Choose **Review changes** and expand the proposed configuration, catalogs and review metadata. **Apply changes** writes the plan. **Undo changes** restores the previous files until you keep changes or edit an affected file.
4. Choose **Keep changes**, restart Studio and Next.js, then select the draft in **Preview language**. Translate the messages and compare the result with another language. Drafts are included in Studio catalog checks but excluded from normal app language selection and public URL prefixes.

Use **Activate** to enable the saved catalogs in the app. Check the activation report before applying changes. For immediate activation when adding a new language, select **Active** instead of **Draft**. This creates empty public catalogs.

**Archive** removes a language from Studio preview and active app selection while keeping its catalogs and review history. Review published links before archiving a routed language. Change the default in the wizard before archiving the current default. **Reactivate** makes an archived language active again. Review, apply, keep and restart after each change.

Automatic additions support recognized wizard-generated live setups with browser selection, profile selection without a writer, or standard URL prefixes (`always` and `as-needed`). For prefixes, Studio checks the route inventory, extensionless public assets and generated proxy again before writing. Review custom rewrites, redirects and external routes separately.

For custom integrations, mixed routing or profile writes, choose **Plan language** and select a locale. **Manual integration** lists the steps for that app, including its shared and feature catalogs. No changes are written. A conflict during automatic review also opens this guide. Preserve any existing catalog, including filenames differing only in case. In workspaces, selecting shared packages for source editing does not add their catalogs to the app.

If Studio closes with a pending change, run `init` in the same project to review recovery.

### Check activation readiness

In **Settings → Languages**, choose **Activate** for a draft or **Reactivate** for an archived language. The review also appears when adding a language directly as **Active**. Review the report and proposed file changes before choosing **Apply changes**.

- **Translated** counts nonblank values saved in this language. **Approved** counts current approvals. The total is the union of keys in the active catalogs and the candidate, including feature catalogs. Other drafts and fallback values do not contribute. Use **Project health** separately to check source references.
- Expand an issue category to find affected keys. Studio checks missing or blank messages, ICU syntax, variables, tags and review status. **Source issues** identifies missing or invalid reference text. The same key can appear in several categories.
- For standard URL prefixes, Studio checks page routes, public assets and the generated proxy. Review custom rewrites, redirects and external routes separately. Browser and profile selection keep existing URLs.

Translation issues are advisory. Choose **Back** to address them in the [translation table](#review-translations-in-a-table) or proceed with a partial rollout. Routing conflicts still prevent automatic activation. Studio rechecks catalogs, reviews and routing before writing. If the project changes, review the plan again.

### Configure fallback languages

Open **Settings → Languages → Fallbacks** in a supported live installation. Choose an active language for each missing or blank translation. For example, set Austrian German to German and German to English. Studio shows `de-AT → de → en`. Choose **None** to end a chain. A draft can use active languages as fallbacks. Cycles and links to drafts or archived languages are blocked.

Review all changes together, choose **Apply changes**, then **Keep changes** and restart Studio and Next.js. You can undo the reviewed changes before keeping them. Remove incoming links before archiving a language. Archiving also clears its outgoing link.

The generated request module uses the first nonblank message for each key, including nested feature keys. The requested locale still controls formatting and plural selection. An ICU message is inherited as a whole. If no language supplies a value, the original missing or blank state remains.

Inspect a label to see **Preview source** and the path to the message. **Editing file** follows the language selected for editing. Inherited text never fills a catalog entry or increases translation coverage. A missing key remains available to add in its own language.

In custom integrations, `fallbacks` in the Studio configuration describes the links for the inspector. Implement the same resolution in your application and supply original catalog values to inspection. Automatic changes are limited to recognized wizard-generated integrations.

### Repair or update a generated installation

After **Keep changes**, choose **Check existing setup** to manage a recognized App Router installation. The wizard shows the languages, default and any missing files it can recreate.

- Change the default language for browser, profile, prefix or mixed-rule setups. For URL-based policies, review redirects and previously published addresses.
- Add language codes to browser or profile setups without a profile writer. Each new language starts with empty shared and feature catalogs. Add translations before publishing. Standard live prefix setups also support additions after route checks. Mixed rules and profile writers require manual review.
- Restore missing catalog files, `resolveLanguage.ts` or prefix `routing.ts` when their templates can be determined. **Empty JSON files cannot recover lost translations.** Restore a backup before reviewing changes if one is available.

Choose **Review setup updates**, inspect the file diffs, confirm and choose **Apply setup updates**. Existing translation values are preserved. Reopening `init` lets you undo this update or keep it. Undo stops if a file in the update has since changed. Removing languages, changing strategy, repairing custom templates and reconstructing session code remain manual. If recognition fails, check your saved configuration and backups before proceeding.

### Upgrade generated routing files

After updating `dev-i18n-studio` with your package manager, run the updated local CLI with `init` and choose **Check existing setup**. Finish or undo pending changes first. Updating the package leaves generated project files untouched.

1. Under **Integration upgrades**, check the affected paths. The wizard recognizes the original URL prefix `next.config.ts` and the `0.1.0-beta.0` prefix proxy in `proxy.ts` or `src/proxy.ts`. It offers the current IPv4 routing option and updated request handling where needed. For optional prefixes the proxy also routes Server Actions on bare default-language pages.
2. Choose **Review integration upgrade**, expand each diff and confirm **I reviewed the integration upgrade**. Choose **Apply integration upgrade**. Language settings and repairs have a separate review. Page patterns, public asset lists, translations and package files stay unchanged.
3. Restart Next.js and test redirects and forms. Choose **Undo changes** to restore the previous files or **Keep changes** to finish. Reopen `init` to resume after a restart. Undo restores the integration files only. Use your package manager for package version changes.

The check compares generated file contents, so an updated dependency alone never triggers a rewrite. A customized or unknown proxy requires manual review. For optional prefixes, route Server Action POSTs on matching unprefixed pages through the localization middleware before skipping other non-GET requests. Preserve custom conditions and test form submissions before deploying. If recognition fails, review your local changes against version control. The wizard stops when reviewed files change. Run the check again after resolving conflicts.

### Include shared packages in a monorepo

Run Studio from the Next.js app. During **init**, choose **Project → Shared packages**. In an existing installation, open **Settings** in the Studio sidebar. Check the packages that contain the components you want to translate and choose **Save packages**. The app itself stays in scope.

Studio looks for a parent workspace that includes the app. It supports npm and Yarn workspace arrays, Yarn `workspaces.packages` and simple block lists under `packages` in `pnpm-workspace.yaml`. Packages need a name in their own `package.json`. Linked directories, installed dependencies and build output are skipped. No sibling is enabled by default.

The selection is saved immediately in the app’s `i18n-studio.workspaces.json`, independently of setup and its undo history. Paths are relative to the monorepo root. This example includes two packages.

```json
{
  "packages": ["packages/ui", "packages/navigation"]
}
```

- Run a new scan to include the selected source files. Look for paths such as `@workspace/packages/ui/src/Nav.tsx` in **Project health** and source reviews.
- Restart Studio and Next.js after changing the selection in a running preview. **Inspect** can link eligible JSX if Next.js compiles the package source through Studio’s Turbopack rule. Prebuilt JavaScript and components that discard markers may require selecting the source from **Project health**.
- Review shared edits carefully. Only this app’s catalogs are updated. Check that the package can import `next-intl` and that other consuming apps have a provider and matching translations.
- Uncheck a package and save to revoke access. Finish any pending source reviews or undo operations first. Re-enable the package if you need to undo a shared edit later.

### Scan and migrate project text

Run `dev-i18n-studio init` from the application directory with TypeScript installed. On the first screen choose **Scan project text**. Scanning is optional and read-only. You can scan before configuring i18n. Filter by text, file path or category. Repeated phrases show a count across the scanned results. Review each occurrence in context.

Select a candidate and choose **Exclude from translation** to hide just that occurrence, even before setup. Choose **Show excluded** and then **Restore** to bring it back. The scan and the [live preview](#find-hardcoded-text) share exclusions.

Studio parses local JS, JSX, TS and TSX files without executing them. It looks for JSX text, literal accessibility attributes and placeholders, rich text, interpolation, possible plurals, common toast and alert calls, and simple Zod validation messages. These are suggestions. For example, a count next to a label can indicate a plural. Dynamic expressions appear as `{…}`. Check the original file for their meaning.

During a scan, Studio displays the file and candidate counts. Choose **Cancel scan** to stop and discard partial results. Restart with **Scan project text** in the wizard or **Scan again** in the live dialog. Closing the live dialog also cancels a running scan. Cancellation takes effect between blocks of work, so parsing a large file can delay it.

The completed report includes all eligible results. Filter across the full list and use **Next results** or **Previous results** to move through 12 entries at a time. Both the server and browser keep the completed results in memory. Use directory exclusions to reduce memory use on large projects.

The scan skips hidden paths, linked files, dependencies, common build and test outputs, declarations and files over 256 KiB. It descends up to 15 directory levels and skips candidates longer than 500 characters. Review the skipped count. A scan can miss text or flag text you intend to keep.

#### Rescan a project or skip directories

Run **Scan project text** again or reopen **Find repeated text** in live Studio after changing files. Each server session reuses analysis for unchanged files and reports the number reused. Studio checks file contents on every scan and refreshes translation matches and individual exclusions. Removed and renamed files disappear from their old locations. Restarting the process clears the in-memory index.

To skip entire directories during both scans, create `.i18n-studioignore` beside the application’s `package.json`. For example, to skip archived features and generated API clients, add these lines.

```text
# Archived features
src/features/archive/
src/shared/api/generated
```

Use one exact, case-sensitive directory path relative to the project root per line. A trailing slash is optional. Blank lines and lines starting with `#` are ignored. Use forward slashes and omit wildcards, absolute paths and `.` or `..` segments. Use a regular UTF-8 file up to 64 KiB. Invalid rules stop the scan. After editing the rules, rescan before applying any reviewed replacements.

These rules affect project text scans only. They leave live inspection, route discovery and translation catalogs unchanged.

#### Replace a single label

First keep your generated setup and make a version control checkpoint. These replacements are separate from setup undo. Reopen `init` and scan again. Studio reuses a matching next-intl translator or offers a first translator for supported exported function components. For example, a client component might already contain the following code.

```tsx
const t = useTranslations('cart')
return <button>Pay</button>
```

1. Choose **Pay** and select the language of the original text.
2. Choose **Reuse** for an exact match, or enter `cart.pay` and plain translations for all remaining languages. Studio suggests up to five complete matches compatible with the local translator. Check that the meaning fits this occurrence.
3. Choose **Review replacement** for a new key. Reusing a key opens the review directly. Inspect the component change and every translation.
4. Choose **Apply replacement**. The button now contains `{t('pay')}`. Studio rescans the project. Each change applies to one occurrence.

If a source or catalog changed, scan again and review the current files. For a reviewed replacement, use a single plain text child of a native element or named component declared or imported in the JSX or TSX file. Review mixed markup, attributes, dynamic expressions, validation and notifications manually.

#### Review translations in a table

Open **Translation table** in the sidebar. Search across keys and raw translations or choose a nested namespace. **Review language** controls the status filter and the checkboxes. **Missing** includes blank entries and absent translations, even when the preview uses a fallback.

Choose a translation cell or use the arrow keys within a page and press Enter. Studio opens the existing editor for that language or the creation form for an absent entry. In live Studio, choose **Key usage** under a key to find its source locations. Press Escape to return to the table.

Select individual rows or **Select page** to review nonblank translations. Selections carry across pages and clear when filters change. Choose **Unreviewed**, **Needs review** or **Approved**, review the selected keys and values, then choose **Apply changes**. This updates review metadata only. If catalogs or metadata changed since loading, reload the table and review the selection again.

#### Import or export translations

In **Translation table**, choose the **Review language** and optionally a **Namespace**, then **Import & export**. Each file covers one configured language. Export includes all keys in scope, with blank values for missing entries. It ignores search and status filters and never substitutes fallback text.

Choose **Export format** and **Download** for a template. To start with empty catalogs, prepare a file using these conventions.

- **JSON** accepts a nested catalog such as `{"shop":{"cart":"Cart"}}` or dotted keys with string values.
- **CSV** uses UTF-8, commas and the header `key,translation`. Quote multiline fields and double embedded quotes. Studio prefixes formula-like text and leading apostrophes with an apostrophe on export and removes that escape on import.
- **XLSX** uses one worksheet with two text columns named `key` and `translation`. Use plain text cells. Formulas and typed numbers are rejected. The workbook is for catalog values only. Keep the original file if you need other workbook features.

Use full paths such as `shop.cart` even for a scoped import. Studio routes each key to its configured shared or feature catalog. Split large files by namespace. Limits are 4 MiB per file, 8 MiB of selected workbook XML and 1 MiB per decoded import request.

Choose a file and **Review import**. **Missing only** fills absent or blank translations. Clear it to review existing text alongside proposed replacements. Replacements start unchecked. Blank input never deletes an entry. Duplicate keys, namespace conflicts, invalid ICU and incompatible variables or tags block the import. Fix the file and review again.

Apply the selected changes together. If the catalogs changed after review, go back and repeat the review. Use **File history → Undo batch** to restore the previous files. Review statuses, glossary entries and notes are outside the transfer format.

#### Track source changes

Studio uses the first language in the project language list as the source, matching the setup wizard. Switching the preview or review language does not change it. When you approve a translation in **Context & glossary** or the table, Studio records the raw source text and locale for that key and target language in `i18n-studio.metadata.json`. Include this file in version control to share reviews across the team. It can contain previous wording even after a catalog edit.

For existing translations, open **Translation table → Track source changes** and check the language before choosing **Save baseline**. This records today's source for nonblank translations without a snapshot across the whole project, regardless of filters. It preserves existing comparisons and statuses. Use it again for newly imported entries. Studio cannot reconstruct earlier wording without a snapshot.

Reopen the table after editing a source message, including edits outside Studio. Choose the target **Review language** and filter by **Source changed**. Expand the comparison to see previous and current wording. A missing, blank or changed source triggers **Needs review**. Fallback text is excluded. Restoring the original source clears the source warning. A separate change to the target text can still require review.

Check the translation, then approve it to accept the current source for that language. The comparison also appears in **Context & glossary**. Changing notes or marking an entry **Needs review** keeps the previous source. If the source changes while a review is open, reload and compare again before approving.

#### Check where keys are used

Choose **Key usage** in the live Studio sidebar. This read-only scan covers the project beyond the current preview. Search by key, component or path and use **Show results** to narrow the list. Each direct reference includes a file, line, column and the enclosing component when available. Choose **Scan again** after source or catalog changes. Closing the dialog cancels a running scan.

- **Used** includes direct calls with literal keys, including `rich`, `markup`, `raw` and `has`.
- **Missing translations** lists the locales without an entry. A key found only in code is missing in every configured locale.
- **Possibly unused** means no matching reference was found in the scanned sources. Check excluded files, wrappers, re-exports and external consumers before removing anything.
- **Needs review** covers keys with no direct call that a dynamic reference might reach. Skipped entries can also make the scan inconclusive.
- **Dynamic references** shows locations and possible prefixes. For example, `t(status)` under `orders` can match `orders.*`. A dynamic namespace can match any key. Passing a translator to another function and reading a whole message group with `raw` also require review.

The scan recognizes named imports of `useTranslations`, `createTranslator` and server-side `getTranslations`, including renamed imports and local constant bindings. It uses the same [source exclusions](#rescan-a-project-or-skip-directories) as project text scanning. It does not execute application code or follow bindings across modules.

#### Rename, move or delete a key

In live Studio, choose **Key usage**, find a key and select **Manage**. Save pending drafts first. Check wrappers, external consumers and files outside the scan before proceeding. Keep a version control checkpoint. [File history](#undo-or-redo-a-batch) can undo recent batches during the current session.

1. Enter a full destination in **New key**. For example, change `cart.pay` to `cart.submit` or move it to `checkout.submit`. Studio routes the destination to the configured feature or shared catalog.
2. Select **Review move**. Check the translations, affected files and source replacements. When a call leaves a translator's namespace, Studio can remove that namespace and qualify the other literal calls on the same translator to preserve their meaning.
3. Choose **Apply move** to update the files. Missing languages stay missing. Message context and review status follow the key. Empty parent objects left by removal are pruned.

To remove a key with no known or possible uses, select **Review deletion**, check the locale values and files, then select **Delete key**. This removes its translations, context and review records. Glossary entries remain unchanged.

Studio checks the project again before writing. A missing source, a conflicting destination, a matching dynamic reference, skipped files, ignored directories or a configured rich text mapping can block the operation. Explicit inspection markers and unresolved translator bindings also require review. Resolve the cause and scan again. The scanner cannot follow arbitrary wrappers or evaluate custom message providers. Verify the affected screens and run the application's checks afterwards.

#### Merge two existing keys

Use a merge when two keys should share future edits. For example, merge `cart.send` into `actions.submit` to keep `actions.submit` everywhere. Save pending drafts and create a version control checkpoint first. Use **File history** to undo a recent merge.

1. In **Key usage**, select **Manage** on the key to remove, then **Merge into existing key**. Enter the full **Destination key** and choose **Compare keys**.
2. Pick the wording to keep for each language where the values differ. Identical translations and values available on only one side are kept automatically. A language missing from both stays missing. Choose which message context to retain if both keys have different guidance.
3. Choose **Review merge**. Check the surviving translations, existing destination references, affected files and source replacements. **Back to editing** retains your choices. **Cancel merge** discards them.
4. Choose **Apply merge**. Studio redirects recognized source references, removes the original key and updates the destination. Existing destination calls will also display the chosen wording.

Review status follows the selected translation. For identical text, Studio uses the destination review when available and otherwise keeps the source review. The glossary stays unchanged. Studio blocks incompatible ICU variables, selectors and tags, invalid or empty messages and unsafe references. If translations or context change during review, compare again. The same [scan limits and safeguards](#rename-move-or-delete-a-key) apply to both keys.

#### Split selected usages into a new key

Use **Key usage → Manage → Split key** when only some calls should share future edits. For example, three buttons can switch to `checkout.confirm` while twelve calls keep `actions.send`. Save pending drafts and create a version control checkpoint first.

1. Choose a key with at least two direct references and enter a new full key. A split can cross shared and feature catalogs.
2. Select individual calls by component, inferred UI role when available, translator method, file, line and column. Filtering and paging keep your selections, including hidden rows. Leave at least one usage on the original key. To change all usages, use [a move](#rename-move-or-delete-a-key).
3. Choose **Review split**. Check the selected usages, remaining count, copied translations and proposed edits. **Back to editing** retains the selection. **Cancel split** discards it.
4. Choose **Apply split**. Edit the new translation independently in Studio. The original key retains its translations, context and review status. The new key starts unreviewed without context. Languages missing from the original stay missing.

When splitting across namespaces, Studio may qualify sibling calls to preserve their original keys. If relevant files, references or translations change, scan again and reselect the calls. The same safeguards as a move apply. Use **File history** to undo a recent split.

#### Link repeated text to one key

In live Studio choose **Find repeated text** in the sidebar, or click a literal and choose **Find other occurrences**. In the wizard choose **Scan project text**, then **Review repeated text**. The project scan counts source occurrences, so rendering one button in a loop still counts as one use.

1. Choose an exact, case-sensitive JSX phrase. Each row shows the inferred role, component when available, file, line and column. The small samples illustrate the role. **Show in current view** highlights a rendered occurrence in the connected preview. **Back to selection** keeps your choices.
2. Select individual occurrences or add a role group, such as all eligible buttons. Selections persist between pages. Role buttons select eligible occurrences across every page of the phrase. Nothing is selected initially. Leave unrelated uses unchecked. Exclusions stay hidden. Custom controls can appear for context but require manual integration.
3. Choose the original language. Reuse an exact catalog suggestion compatible with every selected occurrence, or enter a shared key and the other translations once. Plain messages must be available in every configured language. Check local translator namespaces.
4. Review the JSX changes, including any proposed imports and bindings, before applying. Later edits to the shared key affect every component using it. Other occurrences keep their original text.

The wizard and Studio accept review requests up to 1 MiB including the selected IDs. If a selection is too large, the whole request fails before any files change. Select a smaller group, apply it, then scan again and reuse the same key for the remaining occurrences.

The scan limits above apply. A newer scan replaces the previous review session. A changed source, excluded occurrence or catalog conflict can invalidate a review. Scan again before retrying. Studio checks the selected files before writing and attempts to restore them if the catalog save fails. Keep a version control checkpoint because these edits are outside setup undo.

### Plan language selection by route

In **Languages**, choose a main strategy, then open **Route rules** and choose **Add rule**. Enter the application path before localization. Leave out the base path, language prefix, query string and fragment. Paths are case-sensitive. Use `/` for the home page and omit trailing slashes elsewhere.

For example, choose **Browser preference** as the main strategy and add these rules.

| Path         | Scope             | Strategy                 |
| ------------ | ----------------- | ------------------------ |
| `/products`  | Page and subpages | URL prefix or domain     |
| `/app`       | Page and subpages | User profile             |
| `/app/admin` | This page only    | Fixed language (English) |

A page-only match wins. Otherwise the most specific matching section wins, regardless of row order. A section includes its own page and descendants. Here `/app/admin/users` uses the profile rule, while `/application` uses the main strategy. A fixed language ignores visitor preferences. URL rules inherit the main URL settings when present and otherwise prefix every language.

On **Review**, choose a rule or enter a concrete **Visit path** such as `/products/42`. The simulator shows the matched rule, language and resulting address. **Download plan** includes the rules in `routeRules` and omits the simulated visitor. Use **Review route integration** to check whether the wizard can apply these rules.

### Start with a preset

Open **Languages → Route rules** and choose a **Starter preset**. Review the proposed paths and choose **Add suggested rules**. The wizard skips paths you already configured, even if their scope differs. It keeps the main strategy and lets you edit or remove each suggestion.

| Preset       | Suggested rules                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Website      | Use browser preference on the home page and localized URLs under `/blog`.                                                     |
| Store        | Localize product URLs under `/products` and use the profile strategy under `/checkout` and `/account`.                        |
| Business app | Use browser preference on `/login` and the profile strategy under `/dashboard` and `/admin`.                                  |
| SaaS         | Use browser preference on `/login`. Under `/app`, try the organization, profile, remembered choice and browser in that order. |

### Choose language sources in order

Select **Source priority** as a rule's strategy. Use the arrows to reorder sources. Remove a source to ignore it for that rule. **Add source** starts with a custom value. Enter a short name such as `region` or choose a built-in source. Use a unique name starting with a letter, followed by letters, digits, underscores or hyphens, up to 64 ASCII characters. Names appear in the downloaded plan. Keep credentials and code out of these fields.

The first supported value wins. **Organization language** represents the current tenant's preference, including for guests when available. **User profile** is skipped for guests. Missing or unsupported values are skipped. The default language always comes last.

For example, try the SaaS preset on `/app/orders`. Set the organization language to Swedish and the signed-in profile to Polish. Swedish wins. Clear the organization language to use Polish, or move the profile above the organization to let signed-in users override it. The simulator uses sample values only. Connecting real tenant and custom sources requires manual integration.

### Plan and try a language switcher

Under **Languages → Route rules**, select a **Language switcher** for a rule. The default is **Off**. The wizard offers destinations that the rule reads. Fixed-language rules and rules with only read-only sources have no switcher.

| Mode                                      | Effect of **Simulate switch**                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------- |
| Profile when signed in, device for guests | Change the sample profile for a signed-in user or the remembered language for a guest. |
| Profile only                              | Require sign-in and leave the device preference unchanged.                             |
| This device only                          | Change the remembered language and leave the profile unchanged.                        |
| Change the address only                   | Update the simulated prefix or domain while preserving the page path.                  |

On **Review**, enter a matching **Visit path**, choose a language and click **Simulate switch**. The simulator checks whether the destination would win under the rule's source order. If a higher-priority source wins, the button stays disabled and the explanation identifies that source. Adjust the sample preferences or return to **Languages** to change the order. Removing a required source also requires changing the switcher or restoring that source before review.

Try the SaaS preset with the first mode on `/app`. Leave **Organization language** empty and choose Polish as a guest. Sign in, choose Swedish, then sign out. The guest still sees Polish. Set an organization language to see it take priority. Use **Sample organization** to compare two independent sets of preferences.

This preview changes only sample values on the review screen. The download includes enabled switcher modes. It contains no sample choices. No cookies, accounts or application files are updated by the simulator.

### Preview localized addresses

Choose **URL prefix or domain** and select a **Prefix policy**. With Polish as the default and English also enabled, the same page has these public addresses.

| Policy                                  | Polish               | English              | Visit without a prefix               |
| --------------------------------------- | -------------------- | -------------------- | ------------------------------------ |
| Prefix every language (`always`)        | `/pl/projects/13324` | `/en/projects/13324` | Choose by cookie, browser or default |
| Skip the default language (`as-needed`) | `/projects/13324`    | `/en/projects/13324` | Always use Polish                    |

Choose **One domain per language** to give each language a distinct HTTPS hostname without a locale prefix. Enter a hostname such as `shop.example` for each language. Omit protocols, ports and paths. The wizard compares hostnames without regard to case. Use **Visit domain** in the simulator to test the selection. Previewing a domain does not contact it or configure DNS.

**Base path** is the shared mount point before any language prefix. Leave it empty for the site root. With the optional TypeScript peer, the wizard can suggest a string literal from a direct export such as `export default { basePath: '/portal' }`. Confirm the value for your deployment. Enter it manually for dynamic configuration, wrappers or indirect exports.

Choose **Add segment** to translate a whole static segment wherever it appears in page paths. Enter `projects` as the original and `projekty` for Polish. A blank field preserves the original. With `/portal` as the base path and a dedicated Polish domain, `projects/[id]` becomes `https://shop.pl/portal/projekty/[id]`. Parameters, catch-alls, route groups and source filenames stay intact. Route handlers keep their original paths under the base path.

Open **Review**. The wizard scans the active App Router directory for page and route files. Choose a preview language, search by URL pattern or source path, and expand a row to compare file locations. **Scan routes again** reads the latest structure. **Download route plan** saves every result and warning in `i18n-routes.json`, including rows hidden by filters.

- **Add prefix** proposes a `[locale]` directory for all supported languages. For example, `src/app/(store)/projects/[id]/page.tsx` would move to `src/app/[locale]/(store)/projects/[id]/page.tsx`. With **Prefix every language**, the Polish URL pattern is `/pl/projects/[id]`.
- **Default URL** omits the prefix for the default language. The internal file still lives under `[locale]`. Expand the row to review a suggested redirect from the redundant prefix, such as `/pl/projects/[id]` to `/projects/[id]`.
- **Keep URL** leaves route handlers such as API endpoints at their existing addresses.
- **Needs review** flags potential conflicts, including existing locale prefixes, dynamic first segments, duplicate URL patterns and parallel or intercepted routes.

Both downloads include the selected `prefix` policy and any active `siteDomain`, `basePath`, `domains` and `slugs` settings. Domain mode uses `prefix: "domain"`. **Localized URL** rows use a `targets` map keyed by language instead of a single template. Their `target` is `null`. **Needs review** rows have no proposed destination. In the route plan, localizable pages use `action: "prefix"`. For simple prefixes, `target` is the prefixed template. The field `defaultTarget` is the public default address and `defaultRedirect` contains a proposed redirect or `null`. If a legacy page or handler could capture a prefixed address, review the conflict before moving files. For example, `/en/shop/sale` overlaps the proposed `/en/shop/[id]`.

The route scan is a read-only estimate based on default App Router file conventions. It does not evaluate Next.js configuration, move files, generate redirects or check every possible route overlap. Review layouts, existing links, custom extensions, base paths and proxy rules before migrating. Pages Router routes are outside the scan.

### Keep translations with each feature

In **Languages**, enter comma-separated names such as `cart, checkout` in **Feature namespaces**. Leave the field empty to keep a single shared catalog per language. Choose up to 32 names, each starting with an ASCII letter and containing up to 64 letters, digits, hyphens or underscores. The wizard rejects reserved file names and duplicates even if their case differs.

Review the generated paths before applying. For an application with `src/app`, English and Polish, the wizard creates the following files for each language.

| Studio key     | Polish catalog                       | Example file content           |
| -------------- | ------------------------------------ | ------------------------------ |
| `cart.title`   | `src/features/cart/i18n/pl.json`     | `{"title":"Koszyk"}`           |
| `checkout.pay` | `src/features/checkout/i18n/pl.json` | `{"pay":"Zapłać"}`             |
| `common.save`  | `src/shared/i18n/pl.json`            | `{"common":{"save":"Zapisz"}}` |

For a root `app` directory, omit `src/`. Files start empty. The wizard leaves existing catalogs untouched and stops if a destination is occupied. Keep the setup changes before editing the catalogs. In **Open in Studio**, create messages with their full key. The generated next-intl request module loads all catalogs for the selected language in parallel. Use `const t = await getTranslations('cart')` and `t('title')` in a server component.

A feature owns its entire top-level namespace across languages. Keep that namespace out of the shared files, even as an empty object. The exported plan includes the optional `features` list. To connect a live preview, [configure the same feature directories](#configure-feature-catalogs).

### Apply route rules

Start with a version control checkpoint. Use a Next.js 16 TypeScript App Router project with next-intl 4 in dependencies, a [supported root layout and Next.js configuration](#existing-settings-and-providers). Existing proxies, middleware, language domains, translated segments and route conflicts require manual integration.

1. Choose **Review route integration** on **Review**. Expand the files and check any linked profile functions. Confirm the review and choose **Apply route rules**. Changes to the route inventory or affected files require a fresh review.
2. Check the result and keep or undo the changes before editing generated files. The wizard protects subsequent edits during undo.
3. Connect application data in `shared/i18n/routeContext.ts` (under `src` for `src/app`). Run a production build and test each section, including sign-in, sign-out, organization changes and page reloads.

Pages stay in place. The proxy matches the scanned pages, handles language prefixes through redirects and internal rewrites, and skips API and webhook routes. Update its page and asset lists when adding routes or public files. Requests resolve language dynamically. Use full document navigation between sections with different rules so the root layout and switcher refresh. Add your own page links and SEO metadata, including alternate URLs if you supplied a site domain.

#### Connect application data

Implement `readRouteContext()` using the current server session. It returns `signedIn` and optional `profile`, `tenant`, `tenantKey` and `custom` values. A selected profile lookup supplies the saved language. The initial adapter treats a null result as a guest. Read authentication status separately if signed-in users can have no saved language. Provide custom values by name, for example `custom: { region: 'pl' }`.

For rules with an organization source, supply a stable, opaque `tenantKey` of 1–64 ASCII letters, digits, underscores or hyphens. Scope profile reads and writes to the authenticated user and authorized organization. Missing or invalid keys disable changes and skip organization-specific data. Device choices use an HTTP-only cookie named `NEXT_LOCALE_<tenantKey>` for these rules and `NEXT_LOCALE` elsewhere.

Profile changes require a selected writer or an implementation of `writeProfile(locale)` that authorizes the current session and returns a promise resolving to true on success. Without a writer the profile control is disabled. A higher-priority source can also prevent changes. URL switches preserve query parameters and change only the address. Automatic language selection never saves a preference.

### Apply a prefix migration

Start with a version control checkpoint. Use **Review file migration** for a Next.js 16 TypeScript App Router app with next-intl 4 in runtime dependencies, a [supported root layout and Next.js configuration](#existing-settings-and-providers). Review the paths and expand generated files. Confirm the review and choose **Apply URL migration**. Any change to the scanned routes or affected file contents requires a fresh review.

The wizard moves supported `page.tsx` files under `[locale]`, moves and localizes the root layout, configures the optional base path and creates a proxy, routing, navigation helpers, request configuration and empty catalogs. API and webhook handlers stay in place. With required prefixes a bare page redirects temporarily to the negotiated language. With optional default prefixes a bare page always uses the default language and a redundant default prefix redirects permanently.

Use the downloaded plan for language domains, translated segments, existing proxy rules, unsupported layouts and conflicting routes. Relative imports and metadata exports in pages, unusual permissions and large files can also require manual migration. File checks cannot resolve every dependency. After keeping changes, [connect navigation and metadata](#connect-navigation-and-metadata) in your pages. Update the proxy’s page and public asset lists as the app grows.

Run a production build and test with `next start`. On Next.js 16.5.1, explicitly binding the server with `-H 127.0.0.1` can cause repeated rewrites with a base path. Use the default binding or `next start -H localhost`. For a local IPv4-only test with the new generated configuration, set `I18N_LOCAL_IPV4=1` for `next dev -H 127.0.0.1` or for both `next build` and `next start -H 127.0.0.1`. This opts out of proxy URL normalization. Leave it unset for deployments.

Local recovery history includes complete copies of moved pages under `~/.i18n-studio/recovery/`. Reopen `init` in the same project to undo or keep changes. Editing any affected file blocks undo. Keep the migration before editing catalogs in Studio.

When the default language has no prefix, test form submissions on both bare and prefixed pages. The generated proxy routes Server Action requests with a `Next-Action` header and multipart form POSTs on recognized bare pages to the default language. It leaves prefixed POSTs, API routes and webhooks alone. The redirect simulator only covers GET and HEAD requests.

Projects generated by `0.1.0-beta.0` skip all POSTs. If a form on a bare path returns 404, [review the generated proxy upgrade](#upgrade-generated-routing-files) before using this strategy. Updating the package alone does not rewrite an existing proxy.

### Connect navigation and metadata

Use the generated `Link` with an application path such as `/products/42`. It keeps the active language. Pass `locale="pl"` to switch to Polish. Next.js and the routing helpers supply the base path and language prefix.

If you entered **Site domain**, the generated navigation module also exports `getAlternates`. Call it in each page’s `generateMetadata` with a concrete path without a query string or fragment. It returns an HTTPS canonical URL, one alternate per language and the default language’s public address for `x-default`. The proxy disables automatic alternate headers in this mode. Pages publish these links only after you connect the helper.

For example, after keeping a migration with English and Polish, add a `title` message to both catalogs. In `src/app/[locale]/products/[id]/page.tsx`, use the following pattern.

```tsx
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link, getAlternates } from '../../../../shared/i18n/navigation'

type Props = { params: Promise<{ locale: string; id: string }> }

export function generateStaticParams() {
  return [{ id: '42' }]
}

export async function generateMetadata({ params }: Props) {
  const { locale, id } = await params
  return { alternates: getAlternates(locale, '/products/' + encodeURIComponent(id)) }
}

export default async function Page({ params }: Props) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const t = await getTranslations()
  return (
    <main>
      <h1>{t('title')}</h1>
      <Link href={'/products/' + encodeURIComponent(id)} locale={locale === 'en' ? 'pl' : 'en'}>
        {locale === 'en' ? 'Polski' : 'English'}
      </Link>
    </main>
  )
}
```

The generated layout supplies language parameters. Supply your own product IDs and call `setRequestLocale` before reading translations in each page you want to prerender. Reading request-specific data can still make a page dynamic. Verify the build output and reload a translated product URL.

### Review redirects and search engine links

For prefix routing, enter **Site domain** without a protocol or path to preview absolute HTTPS links. Domain routing uses the configured language hosts. Expand a page in **URL migration preview** and switch **Preview language** to see its self-canonical URL. The hreflang list includes the same page in every language and uses the default language for `x-default`. Dynamic segments are patterns. Substitute actual parameters before publishing. Without a domain, the plan leaves `seo` empty (`null`).

- **307** proposes a temporary redirect from a bare address when every language has a prefix. The preview language represents the negotiated language. The route export includes all destinations in `byLocale`.
- **308** proposes a permanent redirect for a redundant default prefix or a translated legacy path. Domain mode keeps the request on its original language host.
- Unchanged addresses need no redirect. Overlapping sources or a source matching a public destination require manual review. Studio withholds the affected rules to avoid redirect chains and loops.

### Test a proxy decision

In **Proxy preview**, enter a path including any base path and query, for example `/portal/pl/projects/123?tab=files`. Use **Preview language** to select a preferred language or domain. The simulator preserves query strings and fills dynamic parameters. It does not send the request to your application.

If Studio detects an existing proxy or middleware, use **Existing proxy result** to simulate its decision. Keep its responses, redirects and rewrites. Only a pass-through result proceeds to language routing. Preserve headers and cookies when integrating. Multiple routing files require manual review. Studio does not parse custom matchers or run or modify the proxy.

The proposed policy applies to GET and HEAD page requests. It excludes route handlers, API and webhook paths, framework and asset directories, file extensions and detected extensionless files in `public`. Review custom endpoints and scan warnings. **Download route plan** includes the `proxy` policy and per-page `seo`, `redirects` and `redirectWarning` fields. Test inputs stay in the browser.

### Preview next-intl files

For a Next.js 16 App Router app with TypeScript, choose **Browser preference** or **User profile** and open **Integration preview** on the review screen. Expand **Create** entries for the proposed configuration, request module, language resolver and empty JSON catalogs. **Review** entries show how to merge changes into an existing Next.js configuration or layout. Keep your wrappers and providers. The request module reads the `NEXT_LOCALE` cookie and browser preferences on the server. It leaves routes unchanged and does not set cookies.

**Download file preview** saves a separate `i18n-preview.json` containing the proposed files, notes and optional package command. Downloading the preview runs no command. If next-intl 4 is already declared, the preview covers configuration only. Inspect workspace dependencies manually. The wizard checks common paths and literal configuration patterns without evaluating project code. Dynamic settings may require additional review. Existing integration files, static export or conflicting libraries can prevent a preview. You can still download the language plan.

### Finish a manual integration

With browser or profile preferences and next-intl 4 declared, **Manual integration needed** identifies files the wizard cannot safely merge. For supported TypeScript files, the location points to a declaration to review. Studio does not evaluate your project to diagnose it.

1. Expand the proposed changes and download the file preview. **Create new files only** writes the entries marked **Create**. Every existing file stays untouched, including entries marked **Update**. The wizard checks for changed inputs and occupied destinations before writing.
2. Follow **Finish the integration** to wrap the final Next.js settings with the plugin and the body contents with the provider. Keep existing plugins and providers in order. Set the root language using the request locale.
3. Choose **Run checks again**. The static checks look for the suggested plugin, request path, wrapper and provider patterns. Aliases, custom names or layouts inside route groups may require manual verification. Restart Next.js and test the app before keeping changes. Undo removes the files created by Studio. Revert manual edits separately.
4. After keeping changes, use **Check existing setup** to connect catalogs if Studio cannot recognize custom code. Live inspection requires the [preview integration](#set-up-live-preview).

### Set up live preview

In a fresh Next.js 16 TypeScript App Router app, declare `dev-i18n-studio` locally and choose **Browser preference**, **User profile** or **URL prefix**. Supported page and section rules can also use live preview. With a [supported root layout and Next.js configuration](#existing-settings-and-providers) and no existing Studio configuration, select **Set up live preview** on the review screen. Leave it unchecked for the standard translation setup. Domain routing, translated path segments and custom integrations still require manual setup.

Choose a **Next.js port** and a **Studio port**. They default to 3000 and 4400. Use different whole numbers from 1 to 65535, excluding port 80 and the port serving the wizard. **Check ports** briefly tries both addresses on localhost. This check is optional and does not reserve the ports. You can save the setup while an existing development server is running. Free both ports before launch or choose other ports before applying. Studio leaves existing processes running.

Optionally select **Add dev:i18n to package.json**. Review the command under the checkbox. The wizard adds the script in the same operation as the integration files. Undo restores the original manifest if all affected files still match. The option stays disabled when `dev:i18n`, `predev:i18n` or `postdev:i18n` already exists or the manifest cannot be updated safely. You can still copy the direct command.

Under **Studio views**, check the selected pages and their full preview URLs. The wizard discovers pages in `app` or `src/app`, removes route group names and selects static pages automatically. It skips route handlers, private directories, parallel slots and intercepted routes. Home appears only when a page resolves to the root URL.

| App Router page              | Example input | Application path    |
| ---------------------------- | ------------- | ------------------- |
| `(marketing)/about/page.tsx` | None          | `/about`            |
| `projects/[id]/page.tsx`     | `42`          | `/projects/42`      |
| `docs/[...slug]/page.tsx`    | `guide/start` | `/docs/guide/start` |
| `blog/[[...parts]]/page.tsx` | Leave empty   | `/blog`             |

Enter one example per parameter to include a dynamic page. Use letters, numbers, dots, underscores, hyphens or tildes within each segment. Use slashes only for catch-all values. Choose examples that exist in your development data. The wizard checks route patterns without requesting records or signing in. Examples are written to generated files and the downloaded plan. Keep sensitive data out of these fields.

Use **Clear selection** to start with a small subset or **Select ready pages** to include every complete example. Uncheck pages to remove duplicates or reduce the request size. Live preview needs at least one unique URL. After adding or removing a page, choose **Find pages again**. Changes to selected paths require a fresh migration review.

Review the generated `i18n-studio.config.ts`, Turbopack rules, request module, layout and `StudioPreview.tsx` before applying. Studio reads the shared and feature catalogs and uses the selected language codes as labels. Only the development preview loads all languages for inspection. The preview override leaves the saved profile preference unchanged.

1. Choose **Apply changes** for a simple setup. For prefix migrations or route rules, review the generated files and confirm the migration first.
2. Choose **Launch Studio** in a trusted project. This runs the installed Next.js development server and your application code. Next.js may update project files such as `tsconfig.json` outside setup undo. Keep the setup terminal open. The wizard opens Studio in the same tab once the first selected view responds. Open any selected view. Studio respects the base path and each page’s language rule. For example, with `/store` and English as the default, Home opens `/store/en` with mandatory prefixes or `/store` with optional default prefixes. **Open in Studio** still opens the catalog editor without a running app.
3. Choose **Keep changes** before saving translations or customizing files. Add other views with concrete example URLs in `i18n-studio.config.ts`. Restart the development command after editing the config. If you change ports, keep the app origin and Next.js command in sync.

You can also choose **Launch Studio** after reopening a recognized live setup. Returning to the wizard and launching again reuses its running preview. **Undo changes** stops that preview first. Press Ctrl+C in the setup terminal to stop the wizard and both servers. Closing the browser tab leaves them running.

If launch fails, check the reported ports, install missing dependencies or inspect the setup terminal for build errors. Fix the issue and choose **Launch Studio** again. The wizard checks the first selected path without browser cookies and waits up to 90 seconds. For a route that requires authentication, a longer startup or a dependency layout without local or hoisted `node_modules`, start manually.

For manual startup, run the displayed command in a second terminal from the app directory. With the generated script, use `yarn dev:i18n`, `pnpm dev:i18n`, `npm run dev:i18n` or `bun run dev:i18n`. Without it, the default Yarn command is `yarn dev-i18n-studio dev -- next dev --hostname localhost --port 3000`. Choose **Open live preview** when ready. The link defaults to http://localhost:4400.

Changing the Studio preview language keeps the current URL and the saved language. Return to the app language to see the result of the route rules. Changing the default language in setup updates affected view URLs in an unchanged generated Studio configuration.

The wizard only recommends the shortcut while it matches the generated command and has no associated pre or post scripts. Adding a language through setup maintenance also updates an unchanged generated Studio configuration. If you customize the configuration, manage new languages manually. Keep Studio installed during builds because the Next.js config imports its rules.

### Connect a user profile

**User profile** adds `getProfileLocale.ts` beside the generated request module in `shared/i18n` or `src/shared/i18n`. Under **Profile language function**, choose an existing server function or leave **Connect manually later** selected. Review the import and function name before applying. The generated adapter calls the selected function at request time. It never edits the selected module. If the file changes before applying, refresh the project and select the function again.

Discovery requires the optional TypeScript peer. Studio looks for named function declarations and exported const arrow functions in .ts files under the app's source root, including auth, server, lib, shared and features. It considers paths related to authentication, users, sessions, profiles, locales, languages or server code. Names must start with get, read, load or fetch and end with Locale or Language. Functions must take no arguments and explicitly return string, optionally combined with null or undefined, or a Promise of that type. Studio skips client modules, links and ambiguous module names. Discovery is bounded and checks syntax only. Confirm that the function reads the authenticated user and is safe to call on the server.

With manual setup the initial function returns `null`, so the app works for guests before authentication is connected. Replace the function body with a call to your own server-side session service. For example, if your app already exposes `getSession`, import it from your authentication module and use the following implementation.

```ts
export async function getProfileLocale(): Promise<string | null> {
  const session = await getSession()
  return session?.user?.locale ?? null
}
```

Read the authenticated session for each request. Do not share a cached preference across users. Return `null` for guests and users without a preference. A supported profile language wins over `NEXT_LOCALE`. Missing or unsupported values fall back to the cookie, then `Accept-Language`, then the default language. The adapter does not write profile data. Handle session failures according to your application's authentication policy.

**Integration checks** shows **Connect your session** for an unchanged manual adapter. For a selected function, **Check session function** means the export could no longer be detected. Editing it triggers **Review changes** and blocks automatic undo. Studio never runs the lookup to verify it. Test a signed-in user and a guest at the same URL with conflicting profile and cookie preferences.

### Save an explicit profile language choice

**Save profile language** defaults to **Read only**. Select a detected **Profile language function** first. Then select your app’s server function for saving the language. Changing the reader clears the save selection. Review both imports before applying the plan.

Studio looks for a named export such as `saveUserLocale(locale: string): Promise<boolean>` in the same locations as the reader. Names must start with set, save or update and end with Locale or Language. The function must take one required string and explicitly return `Promise<boolean>`. If no function matches, add a typed wrapper in your app and restart the wizard before applying.

Your function must check the current session on every call, authorize the update and persist the choice for that user only. Return `true` after saving and `false` for guests or denied changes. Studio can check the signature but cannot verify authorization. Never accept a user ID from the language form.

When you select a writer, Studio generates `saveProfileLocale.ts` beside the reader. Call it from your existing settings form’s server action. For example, in a module beside the generated helper you can use the following action.

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { saveProfileLocale } from './saveProfileLocale'

export async function changeLanguage(form: FormData) {
  const saved = await saveProfileLocale(form.get('locale'))
  if (!saved) throw new Error('Could not save your language preference.')
  revalidatePath('/', 'layout')
}
```

The helper rejects values outside the configured language codes before calling the writer. Errors thrown by the writer propagate to the action. The wizard adds no form or public endpoint. Page visits, link navigation and the language simulator never invoke the helper. **Check save function** means the reviewed export or signature is missing. Undo removes the generated helper if unchanged and leaves your application functions and saved preferences intact.

### Review dependencies

In **Runtime dependency**, check the proposed entry in the app’s package.json and the expected lockfile. **Add** proposes next-intl 4. **Move** preserves a compatible version from devDependencies. **Keep** indicates an existing runtime declaration. The preview lists lockfile names and expected actions. The package manager resolves the actual changes and may save a more specific range than the requested ^4.

For a standalone app or a detected workspace member with a known package manager, choose **Copy command** and run it in the app directory. In a Yarn workspace, run `yarn add next-intl@^4` in the Next.js app directory and review the shared lockfile. Expand **Why can't Studio install this automatically?** for details. Conflicts, linked lockfiles, Plug’n’Play and workspaces require manual review. Studio checks simple package.json workspace patterns and flags pnpm workspace files for confirmation. Studio checks the header of an existing yarn.lock for compatibility with the declared Yarn release. Lockfile contents stay on the server.

Choose **Check dependencies again** after installation. The wizard rereads the project without resetting your language choices. This checks declarations, not the contents of node_modules. Other open tabs must reload to use the new review.

### Install dependencies with npm, pnpm or Yarn

In a standalone app on Linux or macOS, declare an exact version in `packageManager`. For npm, an existing version 3 `package-lock.json` also works when `packageManager` is absent. The wizard supports these setups.

| Package manager                    | Project requirements                                                                                                                            | Lockfile            |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| npm 10 or 11                       | No project .npmrc, shrinkwrap, overrides, devEngines or optionalDependencies. Any existing lockfile must use version 3 without workspace links. | `package-lock.json` |
| pnpm 12                            | No custom pnpm hooks or project registry settings                                                                                               | `pnpm-lock.yaml`    |
| Yarn Classic 1.22                  | No project `.yarnrc` or `.yarnrc.yml`                                                                                                           | `yarn.lock`         |
| Yarn 4.x (stable, 4.18.0 or later) | A `.yarnrc.yml` containing only `nodeLinker: node-modules`                                                                                      | `yarn.lock`         |

The Yarn version requirement applies only to automatic dependency installation. With an earlier Yarn 4 release or a workspace, install next-intl in the app package and choose **Check dependencies again** to continue generating configuration.

Choose **Install dependencies** and review the prompt. **Confirm installation** allows the package manager to download dependencies and modify package.json, the lockfile and node_modules. Yarn may also update its cache and install state. Studio checks that npm or Yarn matches the declared version before each step. Only use this with a trusted project and package manager. Workspaces, Plug’n’Play, custom Yarn resolutions, linked lockfiles, local dependencies and unsupported package managers use the manual flow above.

Studio resolves next-intl 4 in a temporary directory, validates the manifest changes and rechecks both package files before writing. Lifecycle scripts are disabled. pnpm and Yarn use frozen or immutable installs, with pnpmfile hooks disabled for pnpm. For npm, Studio prepares the lockfile with `--package-lock-only`, then runs `npm install --no-save` in the app. This may add, update or remove packages in node_modules. Studio checks that the installed next-intl version matches the prepared lockfile. After verification the wizard refreshes the preview. Choose **Apply changes** separately to configure the app.

Keep a version control checkpoint. Before writing, Studio saves the original and proposed contents of `package.json` and the matching lockfile under `~/.i18n-studio/recovery`. These copies may contain private package information. Studio clears the record after successful installation or rollback.

If the CLI stops during installation, wait for the package manager to exit and run `dev-i18n-studio init` again in the same project under the same user account. Choose **Restore package files** to recover the originals and remove a newly created lockfile. Studio stops if either file contains later edits. To preserve the current files and discard recovery data, choose **Keep package files** and confirm. Review the files before running `npm install`, `pnpm install` or `yarn install` to reconcile `node_modules`. Studio does not restore that directory, caches or Yarn install state. Undoing configuration does not uninstall packages.

### Apply and undo configuration

To enable **Apply changes**, declare next-intl 4 in the app’s runtime dependencies and refresh the dependency review after installation. For browser and profile setups, expand **Update** to compare template changes or read the summary for [existing settings and providers](#existing-settings-and-providers). Check **Create** for new files. Applying writes the reviewed configuration and catalogs only. Package files and lockfiles stay unchanged.

**Integration checks** runs after applying changes and when reopening a completed setup with its recovery record. It checks the runtime declaration and local next-intl 4 package metadata separately. A hoisted or Plug’n’Play installation may need manual verification. Each generated file is compared with the preview. For edited catalogs, Studio distinguishes JSON objects from invalid JSON or a different top-level type. It does not validate translation keys or run Next.js. Choose **Run checks again** after a repair. This leaves files and undo history intact.

Run `dev-i18n-studio init` again from the same directory under the same user account to reopen the recovery screen. **Undo changes** restores the original files and removes generated files. It stops before writing if a file has been edited or removed. Review the reported path before retrying. Other files in generated directories stay in place. **Keep changes** followed by **Forget undo history** removes the recovery record and leaves the project untouched.

If a branch reset restored every tracked setup file to its original contents and removed all generated files, select **Start fresh**. The wizard checks the files again and forgets the old recovery record without writing project files. For partial resets, review the differences first.

Choose **Open in Studio** after applying changes to edit your JSON catalogs in the same tab. Use **Add key** to enter translations and **Back to setup** to return. Editing a generated catalog prevents setup undo. Keep the changes first if you are ready to start translating.

Run `init` again after keeping changes. **Already configured** identifies the generated request and plugin templates, provider and catalog files. Changes to these templates can prevent recognition. The wizard leaves existing files alone. This editor works without a Studio config or a running Next.js server. For live inspection, use **Launch Studio** with a recognized live setup or configure the preview bridge and use `dev-i18n-studio dev`.

The wizard stores one recovery record under `~/.i18n-studio/recovery/` before writing. It contains the original contents of updated files, generated content and relative paths. Moving the project, replacing its directory or changing user accounts can make the record unavailable. After an interrupted operation, undo accepts files still in their original state or matching the generated version. A partial file may need manual repair. Keep a version control checkpoint. Restart Next.js to verify the integration and add your first messages to the empty catalogs.

### Existing settings and providers

The wizard can update a server layout and static Next.js settings for browser, profile, URL prefix and mixed routing. Keep a version control checkpoint. For custom files the review and download show summaries. The configuration excerpt references your settings as `studioNextConfig`. Review the actual local diff, run your app and check a production build before choosing **Keep changes**.

- **Next.js settings** — You can start without a config or use a `next.config.ts` that exports an object directly or through a single `const`. Type-only imports, a `NextConfig` annotation and `satisfies NextConfig` are supported. Recognized literal settings include `reactStrictMode`, `poweredByHeader`, `images`, `transpilePackages` and `output: 'standalone'`. The wizard keeps the settings and comments and wraps the result with `withNextIntl`.
- **Root layout** — Use a default exported function in `app/layout.tsx` or `src/app/layout.tsx` with a typed `{ children }` parameter and a single return of HTML and body elements. The wizard updates a literal or missing `lang`, keeps styles, attributes and static metadata, and wraps the body contents in `NextIntlClientProvider`. Existing providers stay in order around the single `{children}` slot. When moving the layout under `[locale]`, the wizard adjusts static relative imports.
- **Dynamic settings** — For browser and profile preferences, Studio also recognizes a named `const` object with a final `export default` or `module.exports =` and an optional wrapper created with `require('@next/bundle-analyzer')(...)`. Supported settings include conditional standalone output, development origins, cache paths, headers, rewrites and build IDs. Studio preserves the existing export style and wraps the analyzer result. Automatic URL migration still requires static settings.
- **Metadata and parallel slots** — Browser and profile integrations can preserve an exported `generateMetadata` function before the layout and additional named parameters such as `modal`. Each slot must appear exactly once as a JSX expression inside the body. The wizard preserves the metadata function and does not translate its values.
- **Manual integration** — For unrecognized plugins, computed keys, existing base paths or Turbopack rules, wrap the final configuration once with `withNextIntl` and merge routing and loader options by hand. For client layouts or hooks, move client behavior into a child component, resolve the locale in the server layout and place the existing provider tree inside `NextIntlClientProvider`. Check dynamic imports, local font sources and file-relative paths before moving a layout. Verify the resulting language, styling and provider state across pages.

Custom edits require a locally available TypeScript parser and regular UTF-8 files up to 64 KiB each. Unsupported structures, conflicting names and ambiguous changes require manual review.

## Configure the app

Create `i18n-studio.config.ts` beside your app's package.json. Node executes this trusted TypeScript module at startup. Restart the CLI after changing it.

```ts
import { defineConfig } from 'dev-i18n-studio'

export default defineConfig({
  appOrigin: 'http://localhost:3000',
  studioPort: 4400,
  messages: 'src/messages',
  languages: { en: 'English', de: 'German' },
  views: [
    { name: 'Checkout', path: '/checkout' },
    { name: 'Empty cart', path: '/checkout?cart=empty' },
  ],
  groups: { Content: ['checkout'] },
})
```

Create `src/messages/en.json` and `src/messages/de.json` with nested keys such as `{"checkout":{"title":"Your cart"}}` and its translation. Each configured language needs a file. The first view opens automatically. Your application handles the query parameters for each variant.

For manual setup, add the following script to package.json if the name is free and run `pnpm dev:i18n`. The app hostname and port must match `appOrigin`. Studio listens on the same loopback host at the configured port (default 4400).

```json
{
  "scripts": {
    "dev:i18n": "dev-i18n-studio dev -- next dev --hostname localhost --port 3000"
  }
}
```

### Configure feature catalogs

For a project with separate feature catalogs, set these fields in the Studio configuration above.

```ts
messages: 'src/shared/i18n',
featureCatalogs: {
  cart: 'src/features/cart/i18n',
  checkout: 'src/features/checkout/i18n',
},
```

Use distinct project-relative directories without symbolic links. Provide a separate regular `<locale>.json` file for each language in every directory. Use `{}` when there are no messages yet. Move any existing `cart` and `checkout` objects out of the shared files and store their contents directly in the corresponding feature files. Back up your catalogs before reorganizing them.

Studio uses the first key segment to select the directory. All other keys use `messages`. The `groups` setting controls display only. In an existing app, load feature files under their respective top-level names alongside shared messages in your application and preview bridge. The wizard already generates this merge for new installations.

## Enable automatic inspection for next-intl

For Next.js with Turbopack, install TypeScript 5.4 or newer in your development environment and add the following rule to `next.config.ts`. If you already have rules, merge them and keep any existing loaders for the same glob.

```ts
import { studioRules } from 'dev-i18n-studio'
import type { NextConfig } from 'next'

export default {
  turbopack: { rules: studioRules() },
} satisfies NextConfig
```

Restart `pnpm dev:i18n` after changing the config. The loader runs on local TSX and JSX files in Studio development. It recognizes named imports of `createTranslator` and `useTranslations` from `next-intl` and `getTranslations` from `next-intl/server`, including aliased imports. Assign the translator to a local `const` and use literal keys and namespaces.

```tsx
const t = useTranslations('checkout')
const title = t('title')
return (
  <section>
    <h1>{title}</h1>
    <button>{t('pay')}</button>
  </section>
)
```

The inspector receives `checkout.title` and `checkout.pay` even if both strings are identical. For text inspection, the translation must be the only meaningful child of a native element or supported text control. Dynamic keys, mixed content, component props and custom translation wrappers require an explicit development-only `data-i18n-key`. Existing markers take precedence. The loader leaves source files unchanged.

Use **Editing language** in the inspector to edit any saved translation, including plain labels, without switching the application preview. The inspector lists languages with unsaved changes for the current key. **Save changes** writes only the selected language. Open **Drafts** to return to an unsaved translation by key and language, even after switching keys or changing **Preview language**.

Drafts stay in memory in the current Studio tab. Save them before reloading or closing Studio. The browser may prompt you when leaving with unsaved edits. Saving another key in the same file from this inspector keeps your draft usable. A conflicting external edit blocks the save and keeps your draft.

### Review full files and history

Choose **Review catalog file** for a translation draft. When creating a key or replacing a label, choose **Preview changes** and then **Review files**. The same file viewer is available when reviewing repeated text, wizard scan replacements and key changes. Select **Changed file** to inspect the full file with removed and added lines marked with `-` and `+`. The viewer marks CRLF endings with `↵`. A compact JSON file can appear as a single long line. Scroll horizontally to see the rest.

**Check TypeScript** checks the proposed files in memory against the project root’s `tsconfig.json`. This optional check can take time on a large project. It reports the total and shows up to 20 diagnostics, including existing problems and source files outside the project. It does not emit files, run build scripts or prevent you from applying a change. If a reviewed file changed on disk, preview it again. Run your usual project checks before committing.

Open **File history** to inspect successful changes, newest first. Each Studio server session keeps up to 20 batches in memory. Large batches can evict older ones sooner. Reloading the tab keeps this history. Restarting the server clears it. Wizard scan replacements and the catalog editor have separate histories. Setup installation steps, standalone metadata edits and external file changes are outside this viewer.

### Undo or redo a batch

Open **File history**, select the latest applied change and review the files. **Undo batch** restores all affected files together, including metadata changed by a key operation. **Redo batch** reapplies the most recently undone change. For example, undoing a split can restore a component and both language catalogs in one step.

In wizard-generated live previews, Studio temporarily supplies the new translation while Next.js refreshes client components. The server catalog takes precedence. If a missing message persists after ten seconds, check the key and the active locale's catalog.

Undo changes in reverse order. A new successful batch in that history clears the redo list. If another tab changed the history, close and reopen it. Studio checks the full contents of every affected file before writing. Even an unrelated edit in the same file blocks the operation. Preserve that edit and reconcile the versions manually. Keep a version control checkpoint for longer-term recovery.

### Recover an interrupted batch

Reopen Studio or `dev-i18n-studio init` in the same project directory under the same account on the same host. Open **File history · Recovery needed**. Review the intended changes, which may have been only partially written.

- **Restore original files** returns the batch to its starting state, including when undo or redo was interrupted. Studio skips files already in that state. If any file matches neither version, Studio stops before restoring anything and identifies the conflict.
- **Keep current files** followed by **Discard recovery copy** leaves every file as it is. This can leave partial changes. Check the files and complete any repairs manually.

Before a batch write, Studio stores the affected files’ original and proposed text in a private local recovery file under `~/.i18n-studio/batches/`. With SSH this is on the host running Studio. The recovery file contains project source and translations. Studio removes the record after success, a clean rollback or an explicit recovery decision. A pending record blocks further batch writes. Setup installation recovery and per-language **Undo save** remain separate.

### Undo a translation save

After saving an existing translation, choose **Undo save** to write the previous text back to the same key and language. Repeat to step back through earlier saves. If the file changed unexpectedly, Studio keeps the attempted undo as a draft for comparison.

Open **Version history** to review up to 20 previous versions per key and language, including text replaced by an undo. **Restore as draft** loads a version into the editor for review. Choose **Save changes** to write it. Save or revert any pending edits before undoing or restoring.

The newest previous version is compared with **Current version** by default. Choose **Compare** on another entry to move the highlights without changing your draft. Strikethrough marks text removed from the selected version. Underlining marks additions in the current version. Studio compares ICU forms by selector, so moving a form alone leaves its contents unmarked.

Version history covers successful inspector edits in the current Studio tab. Reloading or closing Studio clears it. Key creation, component replacements and metadata changes are outside this history.

### Resolve a translation conflict

1. Choose **Compare versions** to load the latest value from the file alongside your draft. Both versions show the ICU source. Strikethrough marks removals from the file version and underlining marks additions in your draft.
2. For compatible ICU forms, Studio combines independent changes. For example, it keeps a file edit to `one` and your edit to `few`. Choose **File version** or **Your draft** for each form changed differently on both sides. A removed form is distinct from an empty one.
3. Review **Merged translation**. **Use file version** and **Use draft** replace the entire result. **Resume form merge** returns to your form choices and drops manual edits to the result. **Cancel** leaves the original draft intact.
4. Choose **Apply to editor** to review the result without writing to disk. Applying the unchanged file version clears the draft.
5. Choose **Save changes** to write the merged translation. If the file changed again, compare the new version before saving.

Use **Merged preview** to check the formatted result in the editing language. Try a preset such as **1**, **2**, **5** or **22**, enter a number or choose a select option. The preview shows the matching selector and updates as you resolve conflicts. Unresolved forms use your draft. Samples stay in the dialog and never change the translation or application preview. **All forms** updates as you resolve conflicts or edit the merged ICU source.

Automatic merging supports a single `plural`, `selectordinal` or `select` expression with the same argument, type and offset across all three versions. Other messages use manual comparison.

To abandon your draft immediately, choose **Discard draft and reload**.

## Inspect translated attributes

Use separate translation keys for the visible label and input hint.

```tsx
const t = useTranslations('checkout')
return (
  <>
    <label htmlFor="discount">{t('discountLabel')}</label>
    <input id="discount" placeholder={t('discountHint')} />
  </>
)
```

With **Inspect** enabled, click the input and choose **Label** or **Placeholder**. The inspector reads the catalog for that key. The field keeps its normal typing and tab behavior.

The loader recognizes literal translation keys and local constant results in `placeholder`, `alt`, `title`, `aria-label` and `aria-description` on native JSX elements. A later props spread can override an attribute, so the loader skips that attribute. You can supply an explicit development-only marker such as `data-i18n-placeholder="checkout.discountHint"` on the rendered element.

Studio follows native input, textarea and select labels and looks up translated text in elements referenced by `aria-labelledby` and `aria-describedby`. Keep those references as element IDs. The inspector lists translation sources and does not compute the final screen reader announcement.

## Navigate the preview

Select **Preview address** in the toolbar and enter an application path such as `/shop/luna?size=250#notes`. You can also paste a full URL with the same protocol, host and port as the configured application. Press **Enter** or choose **Go to address** to open the page without adding it to the sidebar. Press **Escape** or move focus outside the address bar to cancel. The field is read-only while the preview is in a separate tab.

Focus **Preview address** to see recently visited pages followed by configured views. Type part of a view name or path to filter the list. Click a suggestion or use **↑** and **↓** followed by **Enter**. With no suggestion highlighted, **Enter** opens the typed address. **Escape** cancels the edit.

Studio remembers up to ten distinct previous addresses in the current tab, including query parameters and fragments. A configured view that also appears in recent history keeps its name and appears only once. Reloading Studio clears the list of recent addresses.

Use **Back** and **Forward** to revisit addresses in the embedded preview. The history includes sidebar views and links opened in the application. In **Compare**, all panes move together. Reloading keeps your place, and visiting a different address after going back clears the forward list. Studio reloads the destination, so temporary page state such as unsaved form input may reset. In a separate tab, use the browser’s own controls.

## Compare languages

With a wizard-generated live preview and at least two languages, choose **Compare** in the embedded preview toolbar. Select a language above each pane. Choose **Compare** again to return to the original single preview. Restart Studio and Next.js after upgrading. Existing generated layouts need no edits.

The toolbar follows navigation inside connected previews. **Reload preview**, **Open externally** and **Compare** use the current application path, including query parameters and fragments. Studio hides its own language, pseudolocalization and region parameters. When you follow a link in a comparison pane, the other panes open the same path in their own languages.

Keep the inspection bridge mounted on destination pages. Preserve the Studio query parameters on internal links to avoid a pane reload. For a custom integration, use the following approach. Enable `comparison` on `<Inspection>` for pages that resolve the reserved `__i18nLanguage` query parameter. Read it only in Studio development. In a Next.js page, pass the raw value from `searchParams` to the third argument of `getStudioLanguage`.

```tsx
const frameLocale =
  process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
    ? (await searchParams).__i18nLanguage
    : undefined
const { origin, locale, mode } = await getStudioLanguage(profileLocale, ['en', 'de'], frameLocale)
```

Use the returned locale for both server and client messages and pass `mode` and `locale` to the inspection component. Comparison panes ignore the shared language cookie. An unsupported or repeated parameter falls back to the profile. A missing parameter keeps the single preview behavior. The bridge sets the document language after hydration because Next.js layouts do not receive page search parameters.

**Compare** opens a pair of views. Projects with more languages can expand to a grid of up to four. Selecting a translation highlights matching keys across panes. Page scrolling synchronizes by relative vertical position.

## Simulate regional settings

Opt in with `<Inspection localeSimulator {...props} />` on routes that support regional overrides. In a Next.js Server Component, read the reserved query parameter after the Studio development guard. Import `regionalPreview` from `dev-i18n-studio/next` and pass the result to your formatting code.

```tsx
const settings = regionalPreview((await searchParams).__i18nRegion)
const price = settings
  ? new Intl.NumberFormat(settings.region, {
      style: 'currency',
      currency: settings.currency,
    }).format(amount)
  : regularPrice
const time = settings
  ? new Intl.DateTimeFormat(settings.region, {
      timeZone: settings.timeZone,
      hourCycle: settings.hourCycle,
      timeStyle: 'short',
    }).format(instant)
  : regularTime
```

Use `settings?.direction` on the preview container and keep the original message locale. The helper returns `undefined` for missing, repeated or invalid values and outside Studio development. It never writes cookies or profile data. Your application controls which values use the simulation. Keep currency conversion separate.

**Locale** opens the simulator in the embedded preview toolbar. Applying a preset or resetting it reloads the route. Other query parameters and the selected preview language stay in place.

## Compare formats across locales

Open **Formats** in the Studio toolbar. Choose a preset and edit the sample to compare the same value across project languages. Use **Add locale** to try another language or region such as `en-US`. Closing the dialog discards the samples and extra locales. The preview, translation drafts and catalogs stay unchanged.

Try **Currency** with `12345.6` and `USD`. The browser formats the amount using each locale’s separators, symbol placement and currency precision. Changing the code never converts the amount.

You can also compare numbers, percentages, measurements, number and date ranges, dates, times, relative time, durations and lists. Enter percentages as displayed (`12.5` means 12.5%). Date and time presets interpret the input as UTC and display it in the chosen time zone. Duration formatting requires browser support for `Intl.DurationFormat`.

## Test layouts with pseudolocalization

Use the **Original text** menu in the embedded preview toolbar. Switching modes reloads the route and keeps the selected translation draft. Local application state can reset on reload. Choose **Original text** to turn the test off.

| Mode          | Effect                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Accented      | Replace basic Latin letters in translated text with accented characters.                                                        |
| Longer text   | Add about 50% padding to each word to expose clipping and wrapping.                                                             |
| Show keys     | Replace each translated label with its full catalog path.                                                                       |
| Mark missing  | Show paths such as `⟦ui.common.pay⟧` for blank or absent entries in the active language, using keys from all supplied catalogs. |
| Right to left | Set the preview container direction to RTL while retaining the current language.                                                |

The accent and length modes preserve ICU arguments, tags and variant rules. Hardcoded text stays unchanged. The inspector reads original catalogs and saves only explicit edits. These tests are scoped to the embedded route. They do not set a pseudolocalization cookie.

Enable this control only on routes that support it. In a Next.js Server Component, read the query parameter inside the Studio development guard and pass the resulting catalog to the server and client translators. Pass the original catalogs to `Inspection` with the `pseudolocalization` prop.

```tsx
const messages = catalogs[locale]
if (process.env.NODE_ENV !== 'development' || !origin) {
  return <Checkout locale={locale} messages={messages} />
}
const { __i18nStudio: preview } = await searchParams
const { previewCatalog } = await import('dev-i18n-studio/pseudo')
const { Inspection } = await import('dev-i18n-studio/client')
return (
  <div dir={preview === 'rtl' ? 'rtl' : undefined}>
    <Checkout
      locale={locale}
      messages={previewCatalog(messages, Object.values(catalogs), preview)}
    />
    <Inspection pseudolocalization {...{ origin, locale, mode, profileLocale, catalogs }} />
  </div>
)
```

The optional server helper ships with its ICU parser. Unknown or repeated mode parameters leave messages unchanged. Missing-key detection is limited to keys present in at least one supplied catalog.

## Browse translation keys

The **Translations** sidebar opens with **View** selected. It follows the current preview, so searching the list finds only keys used in that view. Select **All** to find catalog keys that the preview does not render, including newly created translations. **Missing** lists keys absent from at least one configured language. Closing **Diagnostics** restores the previous filter.

## Check project health

Open **Project health** in the sidebar to scan saved catalogs and project sources across views. **Scan again** refreshes the report after external edits. Closing the dialog cancels an active scan. The catalog editor opened from setup checks the connected catalogs only.

In Studio 1.2, expand **Diagnostic report** to review the latest scan and select **Copy report**. The JSON includes Studio and Node.js versions, editor mode, scan status and available aggregate counts. Counts can reveal project size. Paths, source code, translation keys, values and raw errors stay out of the report. Studio never submits it. If clipboard access fails, press Ctrl+C or ⌘C to copy the selected text manually.

Coverage is the share of keys with a nonblank value in each language, rounded down to a whole percent. Live Studio includes keys found only in direct code references. An empty project shows a dash. A language can have complete coverage and still contain syntax or variable errors.

Choose a count under a language, filter by key and select **Add** or **Edit**. This targets the affected language while keeping the preview language unchanged. Reopen the report after saving to verify the fix.

- **Missing** includes absent keys and blank values. Add an absent translation or edit a blank one.
- **ICU errors** lists messages the ICU parser cannot read.
- **Variables & tags** compares argument names, types, select options and rich text tags with the first valid nonblank translation in configured language order. A message with several differences counts once. The result shows every difference and the reference language.

### Track source migration

**Project health** → **Migration progress** measures how many detected occurrences already use a translation key. For example, six direct calls and four active text occurrences give 60%, even if all six calls use the same key. Missing translations still count as linked. Use the language cards to check catalog coverage separately.

Choose a scope to narrow the migration list.

- **Entire project** includes the application and enabled shared packages. **Workspaces** lets you review one of them.
- **App Router pages** groups occurrences in page files by route, preserving dynamic segments such as `/jobs/[id]`. Layouts, imported features and shared components stay in their respective workspace totals.
- **Current preview** shows distinct visible keys and marked source occurrences matched to the scan. These are different units, so this scope has no percentage. Unverified rendered strings stay in **Rendered text**.

Choose **Continue migration** to list occurrences available in the creator, then choose **Translate**. **Needs manual review** lists candidates without a supported automatic replacement. **Excluded occurrences** lets you restore ignored text. Excluding or restoring a candidate updates the counts immediately. Scan again after changing files.

The percentage excludes dynamic references, ignored paths and excluded text. Studio hides it for partial scans and scopes with no active occurrences.

### Review project sources

Source counts apply to the whole project. They overlap and use different units.

| Count            | What you can review                                                                                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hardcoded text   | Individual candidates with file, line, column and available component or role. Filter by text, component or path. **Translate** opens the key dialog for supported JSX. **Exclude** hides one occurrence. |
| Repeated phrases | Distinct exact phrases with two or more active JSX occurrences. Choose **Review occurrences** to select which ones should share a key.                                                                    |
| Possibly unused  | Catalog keys with no detected use or matching dynamic reference. Check wrappers and external consumers in [Key usage](#check-where-keys-are-used) before removing anything.                               |
| Excluded text    | Occurrences excluded through Studio and still found by the scanner. **Restore** returns one to the candidate list. Source elements skipped by markup and ignored directories do not appear here.          |

Scan warnings indicate partial results. Review skipped entries and ignored directories before drawing conclusions. A new project scan replaces the previous source selection. If another tab scans the project, choose **Scan again** before retrying.

## Review translation diagnostics

Open **Diagnostics** under **Translations** to review saved catalogs. The count represents affected key and language pairs. Use **Search keys** to narrow the list. Select a result to edit its language without switching the application preview. Missing translations open **Add translation**. Saving or creating a translation updates the list. Use **Refresh translations** after external file changes.

For each key, Studio compares translations with the first nonempty, valid ICU message in the configured language order. The reference language appears beside each mismatch. Review both versions before deciding which one to change. A simple variable missing from a translation can be inserted with the reference variable button in the inspector.

Checks cover missing and empty translations, invalid ICU, variable names and types, select options and rich text tag names. Different plural categories, argument order and repeated uses are allowed. A clean report does not verify translation quality or the arguments supplied by the app.

## Insert variables

Choose **Add key** → **Variables**. Give each variable a name, choose **Text**, **Number**, **Currency**, **Date** or **Time**, then select **Add variable**. Click the insertion buttons below each translation at the desired cursor position. Each nonblank language must use the same names and types. Order and repetition may differ. Plain text and Variables share the same translation fields.

Samples never enter the catalog. For example, enter `amount` as a number and `currency` as text. Insert them with a space between them to produce `{amount, number} {currency}`. The component supplies both values, as in `t('price', { amount: 99, currency: 'SEK' })`. The currency is a label. Studio does not convert prices.

For a fixed currency, choose **Currency** and its code. Studio inserts a token such as `{total, number, ::currency/JPY}`. Supply a numeric amount in that currency. Formatting uses the currency’s precision and the translation locale. Keep the same code across languages.

**Date** and **Time** insert `{day, date}` and `{clock, time, short}`. Enter the sample as a UTC date and time. Choose **Preview time zone** for each translation to see the local date and clock. For example, on March 29, 2026 in Europe/Warsaw, 00:30 and 01:30 UTC display as 01:30 and 03:30. This setting affects the formatted draft only. The application controls its runtime time zone.

The inspector recognizes these variables and the standard short, medium, long and full date and time styles. Nested variants and custom formats stay in the source editor. For recognized JSX arguments, use [Component arguments](#bind-component-arguments). For unsupported expressions, clear **Replace text in component** and supply the arguments manually.

## Show samples in the embedded app

Choose **Show in app** below a formatted variable or plural preview. The embedded view follows edits to the sample and translation draft. Use **Reset preview** to restore the application text while keeping the draft. Starting a save, switching keys or languages, or closing the inspector also ends the preview.

Use the same editing and preview language. The control appears for marked elements with a single text node in the embedded view. Every eligible occurrence of the key shows the same sample. External tabs, application state, server requests and component arguments remain unchanged. This visual check can reveal layout issues but cannot simulate business logic.

## Render samples on the server

Try **Render on server** in the embedded Checkout price editor with 13.5 and EUR. This reloads the frame using the saved translation and submitted arguments. Choose **Reset server preview** before trying different values. The control requires a supported key, the current language, a single embedded preview, original text and no regional simulation.

Use fictional samples only. The frame URL contains the values and may appear in browser history, request logs and referrers. Studio strips the parameter from its route history. A copied URL can replay the same preview during development.

For an existing Next.js integration, define the allowed arguments in your server page. Keep the development guard before reading search parameters so production rendering can remain static.

```tsx
const defaults = { 'cart.items': { count: 1 } }
let labels = defaults
if (process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN) {
  const { requestSamples } = await import('dev-i18n-studio/next')
  labels = requestSamples((await searchParams).__i18nSample, locale, defaults)
}
const description = t('cart.items', labels['cart.items'])
```

Include `__i18nSample?: string | string[]` in the page search parameter type. Pass `requestSampleKeys={Object.keys(defaults)}` to the development-only `Inspection` component. Pass the resolved arguments only to translations. Keep pricing, access decisions, persistence and shared caches independent of these untrusted values.

The helper accepts a single JSON string up to 2,048 characters. It checks locale, key, exact argument names and primitive types against the supplied defaults. Use numbers for amounts, counts, positions and UTC timestamps in milliseconds, and strings for text and select options. Missing or invalid input leaves defaults intact. The helper has no cross-request storage. Existing integrations can continue using **Show in app** without any changes.

## Select options and ordinal forms

Choose **Add key** → **Select options** when the text depends on a named value. Enter the default translation, type a value such as `paid` in **Option name**, and choose **Add option**. Use the same option names in each language. Translate the descriptions independently. **Preview option** lets you try each value and the default for unlisted values. New keys expect a string named `status`, for example `t('paymentStatus', { status: 'paid' })`.

For positions such as 1st, 2nd and 3rd, choose **Ordinal forms**. Enter the default, then use **Add form** for locale-specific categories or exact numbers. **Insert number** inserts the formatted position. New keys expect a number named `position`, for example `t('deliveryDay', { position: 2 })`. Each mode keeps separate drafts until you submit or cancel.

## Bind component arguments

Turn on **Inspect** and click a marked label. For an unmarked component, click the rendered words, choose **Find in project** and check **Possible source matches**. Select **Use source** for the intended file and line. You can also start from **Project health** → **Hardcoded text** → **Translate** for eligible labels.

1. Review **Component arguments**. For `25 000 jobs`, the proposed count is the constant `25000`. Select a numeric variable in scope if the count should change at runtime. For `{statistics.jobs.total} jobs`, Studio keeps the source expression when its numeric type is known locally.
2. Enter a key such as `hero.jobs`. Check the suggested **Plural forms** or **Variables** draft. Provide the translations and add the needed plural forms for each language. A default such as `# jobs` still needs the singular `# job` in English. **Preview count** changes only the sample.
3. Keep **Replace text in component** selected. Choose **Create & replace** or **Use existing key** and check the proposed call, for example `t('hero.jobs', { count: statistics.jobs.total })`. Only **Apply changes** writes these changes. Existing translations must accept the same arguments.

| JSX content                         | Suggested draft                                                        |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `{jobsCount.toLocaleString()} jobs` | Plural with the original number when a local numeric type is available |
| `Hello {user.name}`                 | `Hello {name}`                                                         |
| `Page {page} of {total}`            | `Page {page, number} of {total, number}` for numeric values            |
| `{price} SEK`                       | `{price, number, ::currency/SEK}` for a numeric price                  |
| `{discount}%`                       | `{discount, number}%` for a number already in percentage points        |
| `Joined {date}`                     | `Joined {date, date}` for a Date                                       |
| `{count === 1 ? 'job' : 'jobs'}`    | Exact `=1` and default forms, preserving the condition                 |

Studio also recognizes simple template strings. It checks bindings within one source file. Project types from other modules may be unavailable. Review formatting and the suggested source before applying. Computed keys, arbitrary calls, side effects, nested markup and ambiguous expressions require manual integration. Source matching can produce multiple candidates. A visual match alone never authorizes an edit.

### Trace a local label

When a component renders a single identifier such as `<H4>{jobCountLabel}</H4>`, Studio looks for its local `const` declaration in the same function. The creator shows the declaration line and number of references. For a shared label, **Change scope** defaults to **Only this JSX usage**. Choose the definition to update all references, including uses outside the rendered heading. Review the full file before applying.

For example, consider this label.

```tsx
const jobCountLabel = `${formatJobCount(getHeroJobCount(jobFilters))} jobs`
```

1. Click the heading with **Inspect**. For rendered text without a source marker, use **Find in project** and **Use source**.
2. Check the count expression. If its type is unavailable locally, confirm it returns a number only after checking the implementation.
3. Choose **Keep formatJobCount** or **Use locale formatting**. Enter plural forms with `#`, such as `# job` and `# jobs`. When keeping the formatter, include a number in at least one form per language. Use **Insert number** in every form that should display it. The sample uses locale formatting without executing project code.
4. Choose **Preview changes**. Keeping the formatter replaces ICU number tokens with `{formattedCount}` in the catalogs. The original number selects the plural category. With locale formatting, `#` stays in the catalog.
5. Check the source and translations before choosing **Apply changes**. For a single reference, the default rewrite keeps the original JSX.

```tsx
const jobCount = getHeroJobCount(jobFilters)
const jobCountLabel = t('hero.jobs', {
  count: jobCount,
  formattedCount: formatJobCount(jobCount),
})
```

Supported declarations include simple text, template literals and simple string concatenation. Formatter detection recognizes a single `format…` call around a simple numeric source or a `get…` call with simple arguments, followed by a text suffix. Confirm that the formatter preserves the quantity. A rounded or abbreviated display can differ from the raw count. Memoized labels, arbitrary call chains and cross-file definitions require manual review.

### Inspect local data and conditional labels

Choose **Inspect**, click the rendered words and choose **Find in project**. Check the file, line and field path under **Possible source matches**. For example, clicking “Jobs” in this component can lead to `links[1].label`.

```tsx
export function Navigation() {
  const links = [
    { href: '/', label: 'Home' },
    { href: '/jobs', label: 'Jobs' },
  ]
  return (
    <nav>
      {links.map((item) => (
        <a key={item.href} href={item.href}>
          {item.label}
        </a>
      ))}
    </nav>
  )
}
```

Choose **Use source**, enter a key and preview the change. Studio replaces only the selected literal in the definition. It keeps link targets and the map callback intact. A new translator belongs in the component before the data declaration.

For `{busy ? 'Saving' : 'Save'}`, choose **Other branch** to review the alternative without switching the application state. Review one branch per key. Studio also recognizes local conditional constants and literal right operands of `&&` and `??`. Recognized numeric plural expressions still open the plural editor.

Data tracing supports local `const` literals, nested properties, numeric indexes and direct array maps with an inline arrow callback. Shared module data, spreads, dynamic indexes, mutations and values passed into other functions require manual review. Text matching identifies possible sources. Check the preview before applying.

## Create and edit plural forms

Choose **Add key** → **Plural forms**. Enter the default text for each language you want to include. **Insert number** places the count at the cursor. Pick a category or **Exact number**, then choose **Add form** and edit the copied default. **Remove** deletes an exception from the draft. The default is required. Blank languages are skipped. Switching to **Plain text** keeps both drafts until you submit or cancel.

New plural keys use the `count` argument. Pass a number from your component, for example `t('cart.books', { count: books.length })`. If Studio detects a count, use **Component arguments** to connect it. Otherwise create a catalog key and wire the count manually.

Select a key containing a cardinal plural such as `{count, plural, =0 {Empty} one {# item} other {# items}}`. The sample stays in the inspector until you choose **Show in app**.

Choose **Editing language** in the inspector to work on another translation while the application stays in its current language. Each language keeps its own draft and sample count while you switch between editors.

Edit a branch under **Plural forms** or switch to **ICU source** to edit the same draft. Use `#` for the formatted count. Missing locale categories can be added from the fallback text. **Save changes** writes only the selected editing language. Messages with surrounding text, nested arguments, tags or offsets use the source editor.

Use **All forms** in the inspector to review the current draft in the editing language. Each declared plural, ordinal or select option gets a row. For example, Polish examples can include `1 książka`, `2 książki`, `5 książek` and `1,5 książki` at the same time. Changing the preview count leaves these examples in place. **No example found** means none of the sample inputs selected that form, which can happen when an exact match like `=1` takes precedence. **Preview unavailable** means the example could not be formatted, for instance because it needs another variable.

**Uses other** marks a plural or ordinal category supported by the editing language but missing from the message. Check the example to see how the fallback reads. Choose **+ Add form** to copy the current `other` text into a new branch, then adjust the wording before saving. For example, a Polish `few` branch copied from `# produktu` may need to become `# produkty`. In **Merged preview**, resolve outstanding choices first. Adding a form there edits the merged text manually.

## Complete a key

In **Add key** or the hardcoded text dialog, the **Key** field suggests one segment at a time from the configured catalogs. An empty field shows root names. Each dot opens the next level if children exist. Select a folder to continue down the tree or a key to finish the path. New paths are always allowed.

## Edit rich text

List the renderer names supplied by your application's `t.rich()` call in `i18n-studio.config.ts`. Use the full message key, including its namespace.

```ts
richTextTags: { 'views.checkout.offer': ['link', 'strong'] },
```

In the playground, open **Checkout**, enable **Inspect translations** and click **Rabattkod** in the offer. Use the arrows to move text, tags and variables within the same level. Moving a tag moves its contents. Enter a sample for `shop` to preview the result. Switch **Editing language** to work on another translation without changing the app language.

The preview shows formatted text. The application supplies the React components and link destinations. Studio supports nested tags, text arguments and unstyled numbers. Use **ICU source** for other formats. Keys without a tag list use the regular editor. For configured keys, Studio rejects unknown tags and invalid ICU and checks edits against the saved tags and arguments.

## Add context and review translations

Select a saved translation in the inspector and open **Context & glossary**. The dialog shows the key and the saved message. Use **Save metadata** to keep your notes independently of **Save changes** in the translation editor.

- **Description**, **Usage**, **Tone** and **Character limit** apply to every language for that key. For example, explain whether “Pay” confirms an order or opens a payment screen. Usage is a manual note.
- **Review status** applies to the saved text in one language. Save translation edits before approving them. An approved message shows **Needs review** when its text differs from the approved version.
- **Add term** pairs wording to avoid with a preferred term for all keys in the editing language. The editor flags whole terms in ICU literal text as you type. Character counts include ICU source syntax. Both checks are advisory.

Studio creates `i18n-studio.metadata.json` in the application root on the first metadata save or text exclusion. You can version this file with your team. The application does not need it. A conflicting save keeps the draft open. Copy any notes you want to keep before choosing **Discard draft and reload**.

## Choose a key in the creator

When you select a source in **Inspect**, check **Suggested keys** above the key field. Studio proposes up to two names using the component file, feature, configured view or local label name. For example, “Free shipping” in the Checkout view can suggest `views.checkout.freeShipping`. Studio follows nearby camelCase, snake_case or kebab-case keys and checks known translator namespaces. Selecting a name fills the editable key field. You can still type a different name or browse the catalog one segment at a time.

For plain messages, the creator also shows up to three exact matches in the editing language. Keys detected in the preview appear first. Compare the saved languages and choose **Show usage** to scan the project for direct references. Each match shows a count and up to three source locations. Dynamic references or skipped files can make the count incomplete. Use **Key usage** for the full report.

## Use translation memory

When you add a key, fill a missing language or extract text from a component, Studio compares the message with saved translations in the same language. **Translation memory** shows up to three compatible suggestions with their keys, translations and matching language. Similarity measures spelling and phrasing. Check that the meaning fits your context.

- **Copy translations** fills blank fields and keeps your key and typed drafts. Edit the values and confirm creation to save an independent entry.
- **Reuse key** appears under **Suggested keys** for exact plain matches that agree with all filled language fields. Similar messages remain available for copying. It selects the existing key and shows the saved translations as read-only. Choose **Use existing key** to confirm or **Preview changes** to review the JSX first.

Neither action alone writes files. Studio searches the loaded catalogs locally. It skips malformed ICU messages and incompatible variables, tags or select options. Different plural categories are allowed across languages.

## Browse views

The **Views** list scrolls independently. With more than eight views, expand a shared path or use **Filter views** to search names and URLs, including query parameters. Clear the filter to reveal the active route in the tree.

## Find hardcoded text

The same rule detects text like `<button>Continue</button>` or `<p>{'Free shipping'}</p>` even in files without a translator. It checks a single literal child of a native element or supported text control. It also recognizes [simple expressions](#bind-component-arguments). Nested markup, unsupported expressions, attributes, code blocks, editable regions and numeric prices such as `99 SEK` are skipped. Use `translate="no"` on a subtree to exclude intentional literals such as brand names. Studio treats `translate="no"` on the document’s `<html>` as a browser preference and leaves it in place. The setup scan covers source files across routes. Live inspection only shows eligible elements rendered and visible in the current preview.

Studio recognizes local and imported `H1` through `H6` headings. It also recognizes named imports (including aliases) and matching default import names for `Typography`, `Text`, `Heading`, `Title`, `Subtitle`, `Paragraph`, `Button`, `Link`, `Label`, `FormLabel`, `InputLabel`, `DialogTitle`, `DialogContentText`, `ListItemText`, `MenuItem` and `TableCell`. For direct source mapping, the component must forward the Studio `data-*` props to its rendered HTML element. A static label must match the text rendered there after whitespace normalization. A decorative empty child is fine. Use **Rendered text** for other components, including ones that drop those props.

While **Inspect** is on, **Rendered text** lists additional visible text nodes, including bare text between elements and labels from components of any name. Browsers with CSS Custom Highlights show these ranges in amber with a dotted underline. Click the words or use the sidebar. Studio groups identical labels and refreshes the list as the page changes. Turning off inspection clears this list.

These suggestions can include data from APIs or users. Use sample data when inspecting. Visible strings are sent to the connected Studio window during inspection. Input values, editable text, hidden subtrees, code blocks, local `translate="no"` exclusions, known markers and exact active catalog strings are skipped. The fallback handles individual text nodes up to 500 characters. It cannot reliably identify the source of a dynamic value or combine mixed markup.

Choose **Find in project** to check exact JSX matches, including a single match. Check each file and select the intended occurrences before reviewing the changes. A matching string alone cannot establish which component rendered it. **Create** in the original dialog only writes a catalog entry.

**Hardcoded text** lists visible candidates by source location. Repeated renders of one location share a row. Turn on **Inspect** for dashed amber outlines. Select a row or click an outlined element, enter a full key and fill in one or more languages. The active language starts with the original text.

- **Create & replace** adds the key in each filled language and replaces the literal in the component. Preview is required for argument bindings and new translator imports.
- **Use existing key** appears when all supplied values are already saved. Saved values are read-only. You can also supply missing languages while connecting the key.
- Clear **Replace text in component** and choose **Create** to save just the catalog entries.
- **Preview changes** shows the JSX before and after the edit, plus each proposed catalog entry. **Apply changes** writes the component and the affected catalogs. Use **Back** to edit the draft or **Cancel** to discard it.
- **Exclude from translation** hides the selected occurrence from suggestions and removes its inspection outline in every language. No key is required. Expand **Excluded** under **Hardcoded text** and use the restore button beside the location to undo it.

Studio saves exclusion IDs in `i18n-studio.metadata.json`. Share this file with your team through version control. The component and translation files stay unchanged. Identical text at other locations remains available. Changing the literal, moving the file or rearranging the surrounding code can make Studio suggest the text again.

Live inspection reuses one matching translator in scope. For example, with `const copy = useTranslations('cart')`, the key `cart.shipping` produces `{copy('shipping')}`. Use a plain message unless **Component arguments** supplies the ICU arguments.

When the current component has no translator in scope, Studio can propose one for a named, exported, top-level function component. A translator in a sibling component stays untouched. Studio reuses a single matching named import, including an alias such as `getTranslations as getCopy`, or adds the missing import. If the current component already has translators but the namespace is incompatible or ambiguous, check the key before continuing.

Studio recognizes function declarations and `const` arrow functions, including separate named and default exports. For example, `export const ColumnCenter = () => <a>Home</a>` becomes a block with a translator and an explicit return. Studio inserts the translator before any conditional rendering and skips nested callbacks. It adds `useTranslations()` for a synchronous component or `await getTranslations()` for an async server component. Review the import, local binding and JSX replacement, then choose **Apply changes**. The first insertion always requires review. This works independently of the setup wizard and requires a working next-intl configuration. The project text scan also previews eligible first bindings.

Studio also supports exported `const` components wrapped in a direct React `memo` import or `React.memo` with a synchronous inline function. If a nested parameter or a property uses `t`, Studio can choose `translate` or a numbered alternative. The preview shows the chosen name.

If a key does not match the available namespaces, review the example keys before trying again. For example, a component with `useTranslations('billing')` can use `billing.pay`. Changing the prefix changes the catalog path. For dynamic namespaces, ambiguous bindings, nested callbacks or name conflicts, clear **Replace text in component**, choose **Create** and wire the key manually.

If a file changes after review, refresh the preview and review again. Blank fields are skipped. Use **Missing** to fill in those languages later.

## Connect a route

In a Server Component, pass the app's profile locale and supported locales to `getStudioLanguage`. Use the resulting locale wherever the app resolves messages, including the document language. This minimal `src/app/checkout/page.tsx` example uses a fixed English profile.

```tsx
import { getStudioLanguage } from 'dev-i18n-studio/next'
import { createTranslator } from 'next-intl'
import en from '../../messages/en.json'
import de from '../../messages/de.json'

export default async function Checkout() {
  const profileLocale = 'en'
  const catalogs = { en, de }
  const { origin, locale, mode } = await getStudioLanguage(profileLocale, ['en', 'de'] as const)
  const t = createTranslator({ locale, messages: catalogs[locale] })
  const title = t('checkout.title')
  if (process.env.NODE_ENV !== 'development' || !origin) return <h1>{title}</h1>
  const { Inspection } = await import('dev-i18n-studio/client')
  return (
    <>
      <h1>{title}</h1>
      <Inspection
        origin={origin}
        locale={locale}
        profileLocale={profileLocale}
        mode={mode}
        catalogs={catalogs}
      />
    </>
  )
}
```

For highlighting, import `'dev-i18n-studio/inspection.css'` in a development-only wrapper around the inspection component. Mount one inspector per page. Only pass messages suitable for the browser. The lower-level `connectStudio` export from `dev-i18n-studio/bridge` handles DOM selection and returns a cleanup function. The Next.js client adds language switching and route refresh.

Open [Studio](http://localhost:4400), turn on **Inspect** and select the heading. Saving updates the JSON file on disk. Review changes in Git. The single preview cookie is shared across tabs on the same hostname. Running plain `next dev` without `I18N_STUDIO_ORIGIN` or building for production skips preview overrides.

## License

i18n Studio is licensed under MIT. See `LICENSE` in the installed package. The bundled dependencies retain their own licenses. See `THIRD-PARTY-NOTICES.md` in `dist/`, `dist/server/` and `dist/studio/`.

# Road to 1.0

These are targets for the local Next.js App Router and next-intl workflow. Complete each stage in order. A target version does not authorize publication.

Each stage is done when every item below it meets its stated outcome, regression tests cover success and failure, the [completion checklist](../CONTRIBUTING.md#completion-checklist) passes and the team records commands, results and remaining limitations. Include browser evidence for UI changes and an external consumer build for generated integrations.

## 1. Installation wizard · 0.2.0-beta.0

- [x] Offer reviewed live preview for both URL prefix policies. Respect the base path, override only the preview language, verify restart and undo, and preserve production prerendering.
- [x] Support mixed route rules without changing profile, cookie or navigation behavior outside Studio.
- [x] Discover static pages as Views. Collect example parameters for dynamic routes and show the resolved URLs before writing.
- [x] Let users choose ports and an optional `dev:i18n` script. Protect existing scripts and handle occupied ports.
- [x] Preserve settings and providers in supported existing Next.js configurations and custom layouts. Explain manual steps for unsafe edits.
- [x] Launch Studio from the final screen and show actionable startup errors.
- [x] Review and undo integration upgrades after package updates without overwriting local edits.

Stage 1 verification passed locally with `pnpm check` (527 tests, types, lint, formatting and builds) and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/urlMigration.e2e.ts --fully-parallel --workers=3` (24 Chromium tests). The temporary Next.js consumer reviewed, applied, undid and reapplied the historical proxy upgrade before a production build and form submissions with and without JavaScript. [Automatic upgrades](../packages/cli/README.md#upgrade-generated-routing-files) cover known prefix templates. Customized files require manual review.

## 2. Project scale · 0.3.0-beta.0

- [x] Incrementally index changes, removals and configurable directory exclusions.
- [x] Page through all results, show progress and cancel cleanly.
- [x] Benchmark thousands of components and keys. Verify large batches avoid omissions and partial writes.

Run `pnpm benchmark:scale` to build the CLI and exercise the wizard over local HTTP in a temporary project. The fixture has 3,000 small TSX components and 5,000 keys in each of two catalogs. It checks every path and review ID, changes the Polish catalog after review, expects a conflict and verifies all file contents before retrying. A successful retry updates exactly 2,000 files, preserves the concurrent edit and leaves 1,000 matches on rescan.

One Linux run with Node 26.13.0 took 2,265 ms for the first scan, 147 ms for the unchanged scan, 1,047 ms for review, 354 ms for conflict handling and rollback, 167 ms for a successful apply after another review and 229 ms for the final scan. Peak CLI RSS was 424 MiB. These timings include local JSON transport. Browser memory, larger components and recovery after process termination are outside this measurement. Both the browser and server retain the complete scan in memory.

Stage 2 verification passed with `pnpm check` (541 tests, types, lint, formatting and builds) and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (82 Chromium tests).

## 3. Key lifecycle · 0.4.0-beta.0

- [x] Show file and component usages, missing and unused keys and uncertain dynamic references.
- [x] Rename and move across catalogs and usages. Guard deletion against unresolved or active references.

Stage 3 passed `pnpm check` (557 tests, types, lint, formatting and builds), `node scripts/benchmark-project-scale.mjs` and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (84 Chromium tests). The [usage report](../packages/cli/README.md#check-where-keys-are-used) and [key management workflow](../packages/cli/README.md#rename-move-or-delete-a-key) cover direct next-intl references. Tests include cross-catalog moves, late edits, rollback after a source write failure and a reviewed move and deletion in the browser. Check wrappers and external consumers manually. Crash recovery and undo remain in stage 5.

## 4. Shared translations · 0.5.0-beta.0

- [x] Merge existing keys after reviewing per-language conflicts.
- [x] Split selected usages into a separate key while preserving every other usage.

Stage 4 passed `pnpm check` (570 tests, types, lint, formatting and builds), `node scripts/benchmark-project-scale.mjs` and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (86 Chromium tests). [Merging](../packages/cli/README.md#merge-two-existing-keys) covers per-language choices and metadata conflicts. [Splitting](../packages/cli/README.md#split-selected-usages-into-a-new-key) covers same-line calls, filtering, pagination and cross-catalog copies. Both workflows reject stale selections and test rollback. Key management scan limits still apply.

## 5. Safe refactoring · 0.6.0-beta.0

- [x] Review full diffs and history for source and catalog edits. Preserve local formatting and offer TypeScript checks.
- [x] Undo and redo a whole batch. Recover interrupted writes and protect subsequent user edits.

[File review and session history](../packages/cli/README.md#review-full-files-and-history) passed `pnpm check` (578 tests, types, lint, formatting and builds), `node scripts/benchmark-project-scale.mjs` and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (86 Chromium tests). Coverage includes draft previews, a three-file split, an optional TypeScript check before apply and reopening applied changes after a page reload. History lives in server memory.

Stage 5 passed `pnpm check` (585 tests, types, lint, formatting and builds), `node scripts/benchmark-project-scale.mjs` and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (86 Chromium tests). The [batch undo and redo](../packages/cli/README.md#undo-or-redo-a-batch) test protects a manual component edit before reversing and replaying a three-file split. The wizard test terminates the CLI after the first source replacement during redo, restarts it and [restores the interrupted batch](../packages/cli/README.md#recover-an-interrupted-batch). Only the pending recovery record survives a server restart. External editors do not share Studio’s lock. Power loss is outside this verification.

## 6. Project health · 0.7.0-beta.0

- [x] Drill down from per-language coverage to hardcoded, repeated, missing, unused and excluded text.
- [x] Locate ICU errors and inconsistent variables directly from issue counts.

Stage 6 passed `pnpm check` (589 tests, types, lint, formatting and builds), `node scripts/benchmark-project-scale.mjs` and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (88 Chromium tests). [Project health](../packages/cli/README.md#check-project-health) covers missing direct references, repeated groups, exclusion and restoration across scans, possibly unused keys and opening a translation in the affected language. The browser test fixes malformed ICU and verifies the updated count before inspecting a variable mismatch. Coverage measures nonblank values. Source counts are project-wide, subject to scan limits and unavailable in catalog-only sessions.

## 7. CLI and CI · 0.8.0-beta.0

- [x] Verify `check`, `scan`, `doctor` and `report --format json` in a consumer project.
- [x] Capture a legacy baseline and fail CI only for new issues.

Stage 7 passed `pnpm check` (592 tests, types, lint, formatting and builds), `node scripts/pack-cli.mjs --beta` (offline npm and Yarn installs with locally linked peers and production Next.js builds) and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (88 Chromium tests). The [CLI checks](../packages/cli/README.md#run-project-checks) cover pre-setup scanning, clean JSON output, malformed catalogs, invalid baselines and partial scans. The playground reported four known occurrences and zero new ones after capture. Matching ignores line shifts and counts duplicate fingerprints. Review and refresh the baseline after fixes to catch reintroduced findings.

## 8. Editing and rendering · 0.9.0-beta.0

- [x] Opt into request-scoped sample arguments without leaking between requests.
- [x] Extend typed editors and verify dates, currencies, time zones and plural boundaries.

Stage 8 passed `pnpm check` (597 tests, types, lint, formatting and builds), `node scripts/pack-cli.mjs --beta` (offline npm and Yarn consumer builds with locally linked peers) and `pnpm exec playwright test tests/e2e/setup.e2e.ts tests/e2e/inspect.e2e.ts --workers=2` (90 Chromium tests). Concurrent Next.js responses showed counts of zero, 22 and the original one independently. Production checkout remained prerendered with the original price and no inspection markers. [Server samples](../packages/cli/README.md#render-samples-on-the-server) require explicit integration and use replayable development URLs. [Typed previews](../packages/cli/README.md#insert-variables) cover midnight and DST in Warsaw, USD and JPY precision and Polish plural boundaries. The selected display time zone stays in Studio.

## 9. Release candidate · 1.0.0-rc.1

- [x] Freeze the [public API](package-compatibility.md) and check the installed archive against its declaration snapshot.
- [x] Run GitHub Actions for the supported Next.js, React, Node.js and next-intl matrix and npm, Yarn and pnpm installs.
- [x] Check workspace dependencies for known advisories with `pnpm audit`.
- [x] Review local server security, write safeguards and browser isolation.
- [x] Audit the accessibility of the Studio workspace and setup wizard.
- [x] Complete documentation, changelog and upgrade instructions.
- [x] Rehearse migration on the [standalone Next.js shop](package-compatibility.md#rehearse-a-migration) from Yarn installation through wizard, live inspection, full scan, duplicate selection, incremental progress, CI baseline and clean production output. Verify upgrade and rollback separately in a configured beta app. Lovorda requires separate approval before access or changes.

Local verification for stage 9 passed in a clean copy with `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm check` (597 tests, types, lint, formatting and builds) and `node scripts/pack-cli.mjs --beta`. All 12 independent consumer jobs passed locally using the same archive on Node 24.24.0 and 26.13.0. The archive contract rejected the older beta.0 declarations. The [Package compatibility run for `0a1904f`](https://github.com/KarolCislowski/i18n-studio/actions/runs/50086471774) passed all 13 GitHub Actions jobs, including the archive build and all 12 consumer combinations.

The [local security review](architecture.md#local-server-security) covered the packaged servers, browser message checks, catalog and source write safeguards, setup recovery and production output. The workspace dependency audit reported no known advisories. After tightening host validation and browser policy, `pnpm check` passed (598 tests), both installed consumers passed `node scripts/pack-cli.mjs --beta` and `pnpm exec playwright test --workers=3` passed all 102 Chromium scenarios. The [hosted compatibility run for `94777c3`](https://github.com/KarolCislowski/i18n-studio/actions/runs/50093025410) also passed after these changes. Studio assumes trusted local users and a trusted checkout.

The [accessibility review](testing-strategy.md#accessibility-regression-tests) added six Chromium scenarios covering 15 UI states. After correcting label mismatches, counter contrast and focus restoration in seven dialogs, the selected axe-core rules reported no violations in those states. This evidence excludes consumer frames and manual screen reader testing. Local verification passed `pnpm check` (598 tests), `node scripts/pack-cli.mjs --beta` and `pnpm exec playwright test --workers=3` (104 scenarios). The archive contains no axe-core dependency.

The [changelog](../CHANGELOG.md) distinguishes public betas from unreleased work. The [upgrade and rollback guide](../packages/cli/README.md#upgrade-from-the-public-beta) was tested with an independent Next.js 16.5.1 app on Yarn 4.18.0. The published beta.1 and the local build had the same version but different integrity values. The local archive passed diagnostics, a complete report, baseline verification and a production build. Seven source, configuration and catalog files kept their checksums. Restoring the original manifest and lockfile with an immutable install reproduced the published package contents.

The standalone Yarn shop passed the migration rehearsal with the local archive on Next.js 16.5.1. Chromium verified a shared key on two buttons, an unchanged cart label, reuse of scan results, live inspection and a Polish preview. A baseline accepted 12 existing findings, rejected a new hardcoded phrase and passed again after restoration. The production server returned the expected button or label and no inspection markers on three routes in English and Polish. This exercise used a sample project. It does not cover a production codebase.

### Release sequence

Local verification of `1.0.0-rc.1` passed `pnpm check` (598 tests), `pnpm test:rc` with npm and Yarn, the shop migration and an upgrade from the published beta.1 followed by an immutable rollback. The installed package checks rejected both the old beta and an RC with the beta tag. An offline npm dry run reported 70 files, public access and the `rc` tag.

Verify the proposed commit in GitHub Actions before merging the reviewed pull request. With approval, publish the verified candidate from the merged code and check registry integrity. Repeat installation and migration against that candidate before preparing stable.

### 10.6 Local regression before RC2

The local build at `6f81632` passed `pnpm check` (754 tests) and `pnpm exec playwright test --workers=3` (113 Chromium scenarios) on Node.js 26.13.0. The [scale benchmark](../scripts/benchmark-project-scale.mjs) found 3,000 matches in 2.91 seconds and reused all 3,004 files on the next scan in 184 ms. It rejected a stale batch and updated 2,000 selected occurrences after a fresh review. Timings describe one local run.

The npm and Yarn 4.18.0 consumer builds and all three [shop migrations](package-compatibility.md#rehearse-a-migration) passed against one local archive. Production checks covered English and Polish on three routes. The shared workspace emitted no missing-message errors. This archive still carries the RC1 version and differs from the published RC1. Repeat the checks on the versioned RC2 archive and verify the hosted compatibility matrix before release.

### 10.7 Published RC2

The [merged RC2 build](https://github.com/KarolCislowski/i18n-studio/actions/runs/50367594847) passed all twelve consumer combinations. The npm archive for `1.0.0-rc.2` matched the verified build. Fresh installation, npm and Yarn consumer checks and all three shop migrations passed.

## 10. Stable · 1.0.0

- [x] Verify wizard-generated language comparison, including the same route in two languages, ordinary product links and the original single-preview cookie.
- [x] Run `pnpm check` (756 tests), all 113 Chromium scenarios, `pnpm test:rc`, all three migrations and the offline publish dry run on the 1.0.0 build.

- [x] Obtain publication approval, publish the verified archive and compare registry integrity.
- [x] Repeat external installation and app smoke checks against the published artifact.

## Outside 1.0

AI translation, DeepL and Google integrations, real-time collaboration, Figma, database storage, cloud hosting, Angular, Vue, React Native and replacing next-intl remain outside this release.

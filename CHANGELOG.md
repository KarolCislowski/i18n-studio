# Changelog

This log covers the public betas of `dev-i18n-studio` and work since the last beta. Version numbers in the delivery plan are targets.

## 1.0.0-rc.1 — Unreleased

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

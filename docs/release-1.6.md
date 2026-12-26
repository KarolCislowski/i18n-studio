# Release checklist for 1.6.0

This release changes the local Studio workspace and media inspection. Existing projects keep their catalogs, media helpers, configuration and skill bundle 1.2.0. Upgrade the development dependency and restart Studio. Save open drafts before restarting.

## Local verification

1. Run `pnpm check` with Node.js 24 or later and pnpm 12.18.0. Run `pnpm test:e2e` separately. The browser suite uses a disposable playground with shared catalogs.
2. Check both themes and narrow touch layouts. Dock Project health after its results load and shrink the panel to its minimum. Try Translation table, Settings, Favorites and recent activity and Help. Check keyboard movement, resizing, focus return, nested dialogs and draft retention.
3. Inspect media and text in Compare. Check a market override, alternative text and an ambiguous source. Pin a selection, switch presets and hold Alt+P. Reload to verify layout persistence. See the [workspace architecture](architecture.md#workspace-tools).
4. Run `pnpm test:rc`. Verify the same archive with npm and Yarn and rehearse the [three migration scenarios](package-compatibility.md#rehearse-a-migration). Check the seven public entry points, notices, license and skill files. Record integrity and run the [offline publication simulation](../CONTRIBUTING.md#verify-an-npm-archive).
5. Run `pnpm docs:setup:check`, `pnpm docs:screenshots:check` and `pnpm test:handbook` separately. Verify the release notice opens the illustrated workspace guide. Follow the [capture instructions](../CONTRIBUTING.md#capture-documentation-screenshots) for changed illustrations.

## Remote verification and release

- Obtain approval before Git operations. Close the unreleased changelog entry and update the documentation map anchor together. Check the compatibility matrix and PR checks before merging.
- Verify main and compare its rebuilt archive with the reviewed artifact. Review any difference before publishing.
- Publish only with explicit approval. Check registry integrity, latest and unchanged prerelease tags. Repeat npm and Yarn consumer checks on the downloaded package and verify the deployed handbook.

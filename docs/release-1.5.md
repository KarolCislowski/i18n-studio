# Release checklist for 1.5.0

The release adds markets to localized media. The CLI version is 1.5.0 and the independently versioned skill bundle is 1.2.0. Existing applications can keep their global helpers and opt in later. Review the [upgrade and rollback steps](media-localization.md#upgrade-existing-helpers) before changing an application.

## Local verification

1. Run `pnpm check` with Node.js 24 or later and pnpm 12.18.0. Check the [public package contract](package-compatibility.md) and keep the seven supported entry points unchanged.
2. Run `pnpm test:rc` and record the archive integrity. Use the same verified archive for all [migration rehearsals](package-compatibility.md#rehearse-a-migration). Run the basic shop, complex configuration and workspace cases. Keep the temporary projects isolated from customer code.
3. Run `pnpm test:e2e tests/e2e/market*.e2e.ts tests/e2e/media*.e2e.ts tests/e2e/shop.e2e.ts tests/e2e/agents.e2e.ts`. Check the 1.4 upgrade, undo, client and server playback, market coverage, keyboard navigation, both themes and narrow layouts. Verify that a required film stays hidden without a matching market.
4. Follow the [documentation checks](../CONTRIBUTING.md#capture-documentation-screenshots). Run `pnpm docs:setup:check`, `pnpm docs:screenshots:check` and `pnpm test:handbook` separately. Inspect the new illustrations and verify links and dimensions in the static export.
5. Check the [offline publication simulation](../CONTRIBUTING.md#verify-an-npm-archive). Review package contents, license, skill files and notices. Keep the changelog marked unreleased until preparing the release PR.

## Remote verification and release

- Obtain approval for Git operations. Close the changelog entry and update the documentation map anchor together. Check the PR and the [compatibility matrix](package-compatibility.md#compatibility-matrix) before merging.
- Verify main and compare the rebuilt archive with the reviewed artifact. Record the final integrity and existing distribution tags. A changed artifact needs a fresh review.
- Publish only with explicit approval. Verify the registry integrity, the stable tag and the unchanged prerelease tags. Repeat consumer checks against the downloaded package and check the deployed handbook.

# Release checklist for 1.7.0

One package supports Next.js App Router with next-intl and client-rendered React with Vite and use-intl. Review [peer dependencies and rule composition](package-compatibility.md#shared-imports-in-17) before upgrading. Existing Next.js apps keep their configuration and catalogs. Review any managed skill updates separately.

## Local verification

1. Run `pnpm check`, `pnpm test:e2e` and `pnpm test:react`. Finish one build before starting another. A running Studio server can still reference chunks from the previous build.
2. Follow the [React setup wizard](react-vite.md#react-setup-wizard). Check framework selection, route parameters, manual views, file review, apply and undo. Verify Inspect, Compare and the production shop without Studio. Keep the existing Next.js flows covered.
3. Run `pnpm test:rc`. Verify clean npm and Yarn installs including skills context without TypeScript. Check the nine entry points, MIT license, dependency notices and eight skills in bundle 1.3.0. Record integrity and run the [offline publication simulation](../CONTRIBUTING.md#verify-an-npm-archive).
4. Use the same archive for all [eighteen consumer combinations](package-compatibility.md) and [three shop migrations](package-compatibility.md#rehearse-a-migration). Verify production output without inspection markers.
5. Run `pnpm docs:setup:check`, `pnpm docs:screenshots:check` and `pnpm test:handbook`. Check the illustrated React integration from Installation and the release notice.

## Hosted checks and publication

Obtain explicit approval before committing or pushing. Close the changelog and update its documentation map anchor together. Check the pull request and compatibility workflow before merging. Verify main and compare its rebuilt archive with the reviewed artifact. Investigate any differences.

Publish only with explicit approval. Keep beta and rc unchanged. Compare the registry integrity with the reviewed archive, install from the registry and repeat the consumer checks. Confirm the published handbook links after deployment.

---
name: i18n-studio-setup
description: Plan or verify a Next.js integration with dev-i18n-studio and next-intl. Use for initial setup, connecting existing catalogs or repairing generated configuration.
---

# Set up Studio

Work beside the selected app's package.json, even when dependencies are hoisted. Inspect the router, root layout, next.config, proxy or middleware, lockfile, workspace boundaries, existing providers and message loaders as text. Record local edits and any pending recovery. Use the installed CLI. Loading executable configuration or running package scripts requires a trusted project.

## Choose a path

- For an existing installation identify custom code before proposing repair. Preserve wrappers, provider order, parallel routes, metadata and aliases. For catalog editing alone use the wizard's existing catalog connection. It does not configure runtime translations.
- For a new integration run `dev-i18n-studio init --no-open` locally and open the printed URL if browser access is available. Preserve existing source language order. Confirm the default locale, public locales and who owns the language choice. Browser or profile selection can preserve URLs. Prefix routing may move pages and affect redirects, links and SEO. Keep unresolved choices explicit.
- Treat shared package access, live preview, media, agent installation and dependency changes as separate choices. Check the owning workspace before proposing next-intl 4. Preserve package manager and lockfile conventions. Never execute an install as a side effect of planning.

## Review and verify

Inspect the proposed file diffs, route moves and manual merge steps with the user before applying. Without wizard access, deliver a file-by-file plan and list unverified steps. A downloaded plan is not a completed installation. Keep a recoverable copy of affected files including untracked files. Use **Create new files only** only when manual integration is intended.

Check the wizard's integration results, restart the trusted app and test a direct visit, a language switch and hydration. Verify a client and a server translation. Run the project's build and report remaining manual steps. Use **Undo changes** before keeping the setup if rollback is requested. Later edits can block recovery. Report dependency and lockfile changes separately.

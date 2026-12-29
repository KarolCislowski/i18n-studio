---
name: i18n-studio-setup
description: Plan or verify a React + Vite or Next.js integration with dev-i18n-studio. Use for initial setup, connecting existing catalogs or repairing generated configuration.
---

# Set up Studio

Run the installed `dev-i18n-studio skills context` (Studio 1.7+) in the selected app. Check the reported integration against provider imports and the dev script. If unavailable, inspect package.json and entry points as text. For a null integration, check the reason. Move from a workspace root to the requested app. For missing dependencies, propose a setup path. For conflicting frameworks or runtimes, confirm the intended target before generating code. Keep unsupported projects on compatible catalog access only.

Work beside the selected app's package.json, even when dependencies are hoisted. Inspect the router, lockfile, workspace boundaries, existing providers and message loaders as text. Record local edits and any pending recovery. Use the installed CLI. Loading executable configuration or running package scripts requires a trusted project.

## Match the application

- **React + Vite** (`react-vite`). Check React 19, Vite 8 and an app dependency on `use-intl` 4. Review the JSX root in `src/main.tsx`, the existing `IntlProvider` and `vite.config.ts`. Put `studioVite()` before JSX transforms. Load `StudioPreview` and inspection CSS only in development with a Studio origin. Keep the app's normal language choice outside the preview. Use public samples for React Router parameters or manual views for ordinary links. Leave custom providers intact.
- **Next.js App Router** (`next-app`). Check Next.js 16, `next-intl` 4, the root layout, Next configuration, request module and proxy or middleware. Browser or profile selection can preserve URLs. Review redirects, links and SEO before moving pages for prefix routing.

## Choose a path

- For an existing installation identify custom code before proposing repair. Preserve wrappers, provider order, parallel routes, metadata and aliases. For catalog editing alone use the wizard's existing catalog connection. It does not configure runtime translations.
- For a new integration run `dev-i18n-studio init --no-open` locally and open the printed URL if browser access is available. Preserve existing source language order. Confirm the default locale, public locales and who owns the language choice. Keep unresolved choices explicit.
- Treat shared package access, live preview, media, agent installation and dependency changes as separate choices. Check the owning workspace before proposing a runtime. Preserve package manager and lockfile conventions. Never execute an install as a side effect of planning.

## Review and verify

Inspect the proposed file diffs, route moves and manual merge steps with the user before applying. Without wizard access, deliver a file-by-file plan and list unverified steps. A downloaded plan is not a completed installation. Keep a recoverable copy of affected files including untracked files. For Next.js, reserve **Create new files only** for a planned manual merge.

Check the wizard's integration results, restart the trusted app and test a direct visit, a language switch and Compare. For Vite, test a production build without Studio and verify the configured view URLs. For Next.js, verify hydration and client and server translations. Run the project's build and report remaining manual steps. Use **Undo changes** before keeping the setup if rollback is requested. Later edits can block recovery. Report dependency and lockfile changes separately.

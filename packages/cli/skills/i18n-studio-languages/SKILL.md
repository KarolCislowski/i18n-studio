---
name: i18n-studio-languages
description: Manage i18n Studio locales in a React + Vite or Next.js app. Use for drafts, activation readiness, fallback chains, archiving or reactivating a language.
---

# Plan a language change

Run the installed `dev-i18n-studio skills context` from the app (Studio 1.7+). When integration is null or unknown, verify the provider and language source manually before proposing writes.

For `react-vite` with `use-intl`, prepare a manual rollout plan. Trace locale selection, imported catalogs, the `IntlProvider` and the preview catalog map. Keep drafts out of public imports and selectors. Verify normal browsing and Compare after restarting Vite and Studio. Do not generate Next.js routing files. Use the lifecycle workflow below for recognized `next-app` installations using `next-intl`.

Inspect the current language order, source and default, active and draft catalogs, feature namespaces, fallback links, route rules and generated files. Confirm the exact locale variant and requested visibility. Keep market, currency and language decisions independent. Preserve local edits.

Open **Settings → Languages** in live Studio. When **Plan language** provides manual guidance, return a file-by-file plan covering the app's custom integration. Do not silently rewrite custom routing, session code or configuration.

## Choose a Next.js lifecycle operation

- **Add language** as **Draft** for Studio-only translation work. Confirm whether to start empty or copy a specific language. Copied messages require review. Adding directly as **Active** creates empty public catalogs.
- Before **Activate** or **Reactivate**, inspect missing messages, source issues, ICU, variables, tags and current approvals. Check direct references in **Project health** separately. Advisory translation issues need a rollout decision. Resolve blocking routing conflicts first.
- Under **Fallbacks**, use active targets and avoid cycles. A chain such as `de-AT → de → en` inherits a whole message. The requested locale still controls formatting. Inherited text contributes no saved translation coverage.
- Before **Archive**, check default language, incoming fallback links and public routes. Resolve dependencies explicitly. Preserve catalogs and review history.

## Review rollout

Show configuration, routing, metadata, shared and feature catalog changes and any media fallback impact. Review the diff and obtain authorization before applying. Keep the wizard's recovery option available until the files match expectations. Use **Undo changes** before **Keep changes** if needed.

After keeping the intended changes restart Studio and Next.js. Verify direct URLs, redirects, explicit selection and missing values in preview and normal browsing. Confirm draft isolation. Report incomplete coverage and outstanding translation reviews.

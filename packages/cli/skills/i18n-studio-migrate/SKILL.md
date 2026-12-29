---
name: i18n-studio-migrate
description: Extract hardcoded React + Vite or Next.js UI copy into ICU catalogs with i18n Studio. Use for selected JSX occurrences, repeated labels and dynamic or plural expressions.
---

# Migrate UI copy

Run the installed `dev-i18n-studio skills context` in the owning app (Studio 1.7+). Confirm the runtime against imports and providers. For a null or unavailable result, inspect package.json and the caller before proposing changes. Leave uncertain occurrences untouched.

- In `react-vite`, import `useTranslations` from `use-intl`. Reuse a compatible alias or add one unconditional hook at the top of a synchronous component under `IntlProvider`. Pass translated props to callbacks or async helpers. Never introduce a Next.js server import.
- In `next-app`, use `useTranslations` from `next-intl` in synchronous components. Use `await getTranslations()` from `next-intl/server` only in async server components. Preserve client directives.

Start in the requested app. Use the installed `dev-i18n-studio audit` for source candidates and **Find repeated text** for exact occurrences. Check scan completeness, enabled shared packages, exclusions and local edits. Respect intentional no-translate markers. Exclude user data, URLs and internal identifiers from the proposed batch.

## Choose occurrences

Group by meaning, component, role and source location. For example, two “Send” buttons may share a key while a navigation label needs independent wording. Preserve the user's selection across screens. Inspect source and rendered context. Never replace every matching string globally.

Read key conventions, glossary, source locale and feature catalog mappings. Reuse an existing key only if its meaning, translations and arguments match the selected uses. Otherwise propose a semantic key in the owning namespace. With `useTranslations('nav')`, call `t('home')` for `nav.home`. Check existing bindings and package dependencies before adding imports.

Trace interpolated labels to their definition and all consumers. For a formatted count, pluralize on the raw number and preserve the formatter when needed. Never infer the count from rendered digits or evaluate a side effect twice. Flag unknown types, conditional branches and ambiguous bindings for manual review.

## Apply a bounded batch

Show the selected and skipped occurrences, proposed source diff, catalog entries by locale and recovery path before applying an approved batch. Prefer Studio's replacement preview. If preparing a patch outside Studio, preserve local edits and keep a separate reversible diff. A catalog-only change leaves the component untouched.

Recheck the files before writing. Run the source audit again, type-check and render representative routes, counts and locales. Verify excluded and unselected uses stayed unchanged. Report coverage limits and regressions. Use **File history** for supported Studio batches only.

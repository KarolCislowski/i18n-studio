---
name: i18n-studio-migrate
description: Extract hardcoded Next.js UI copy into next-intl catalogs with i18n Studio. Use for selected JSX occurrences, repeated labels and dynamic or plural expressions.
---

# Migrate UI copy

Start in the requested app. Use the installed `dev-i18n-studio audit` for source candidates and **Find repeated text** for exact occurrences. Check scan completeness, enabled shared packages, exclusions and local edits. Respect intentional no-translate markers. Exclude user data, URLs and internal identifiers from the proposed batch.

## Choose occurrences

Group by meaning, component, role and source location. For example, two “Send” buttons may share a key while a navigation label needs independent wording. Preserve the user's selection across screens. Inspect source and rendered context. Never replace every matching string globally.

Read key conventions, glossary, source locale and feature catalog mappings. Reuse an existing key only if its meaning, translations and arguments match the selected uses. Otherwise propose a semantic key in the owning namespace. With `useTranslations('nav')`, call `t('home')` for `nav.home`. Use a valid hook scope in synchronous components and `await getTranslations` from next-intl/server in async server components. Check existing bindings and package dependencies before adding imports.

Trace interpolated labels to their definition and all consumers. For a formatted count, pluralize on the raw number and preserve the formatter when needed. Never infer the count from rendered digits or evaluate a side effect twice. Flag unknown types, conditional branches and ambiguous bindings for manual review.

## Apply a bounded batch

Show the selected and skipped occurrences, proposed source diff, catalog entries by locale and recovery path before applying an approved batch. Prefer Studio's replacement preview. If preparing a patch outside Studio, preserve local edits and keep a separate reversible diff. A catalog-only change leaves the component untouched.

Recheck the files before writing. Run the source audit again, type-check and render representative routes, counts and locales. Verify excluded and unselected uses stayed unchanged. Report coverage limits and regressions. Use **File history** for supported Studio batches only.

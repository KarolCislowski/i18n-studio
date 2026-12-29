---
name: i18n-studio-refactor
description: Rename, move, merge, split or retire existing i18n Studio translation keys across React + Vite or Next.js callers, namespaces and feature catalogs.
---

# Refactor existing keys

Run the installed `dev-i18n-studio skills context` in each affected app (Studio 1.7+). Trace `use-intl` hooks in `react-vite` and `next-intl` hooks and server translators in `next-app`. Preserve aliases and namespace-relative calls. For a null or unavailable result, verify imports manually and leave uncertain callers out of automated edits.

Open **Key usage → Manage** in live Studio. Confirm the full source and destination keys, intended callers and enabled packages. Check local edits, feature boundaries, shared consumers, dynamic access, wrappers and external references. A possibly unused finding is insufficient evidence for deletion.

## Choose the operation

- **Move** to an unused key. Inspect sibling calls if a namespace must be removed or qualified. Preserve missing locales, message context and review state.
- **Merge into existing key** when future edits should propagate to both groups. Compare arguments, rich tags, context and every locale. Record which wording survives each conflict and show how existing destination callers change. Stop for unresolved choices.
- **Split** only the selected static uses. Confirm the remaining references. The original retains its metadata. The copy needs its own context and review.
- **Delete** only after confirming no actual or possible uses and explicit removal scope. Include catalog and metadata loss in the preview.

Inspect glossary references and aliases separately. Do not use global string substitution or force an operation blocked by ambiguous usage. If Studio cannot perform the change, provide a scoped patch proposal identifying unsupported references.

## Verify the change

Preserve a recoverable checkpoint including local edits. Show per-locale values, paths, metadata and the caller diff. Apply only the reviewed operation with authorization. Rebuild the preview if inputs change. Use **File history → Undo batch** for a supported Studio operation while history is available.

Rescan usage and run type checks. Compare rendered examples before and after the change, including unselected callers. Run the installed `dev-i18n-studio audit --trusted-config` only with trusted configuration and imports. Compare against the same approved baseline when available. Report dynamic references and incomplete scans separately.

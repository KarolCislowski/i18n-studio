# Internationalization roadmap

The first milestone is interactive plural editing in the inspector. The remaining work is sequenced by the data and integration contracts it needs. Each milestone should ship independently with a playground example, tests and a short usage guide.

## Message editing

| Step                          | Scope                                                                                                                                            | Acceptance check                                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Cardinal plurals           | Parse ICU in core. Edit individual branches, switch to ICU source and preview a count without writing.                                           | The Polish cart distinguishes 1, 2, 5, 12, 22 and 1.5. Swedish has its own categories. Exact zero wins. A save changes only the selected locale. Unsupported messages stay editable in source. |
| 2. Interpolation and creation | Extract argument names and types. Add plain, interpolation and plural templates to the multilingual creation dialog.                             | Each locale starts with its own categories. Generation preserves user edits and reports required parameters before connecting a component.                                                     |
| 3. Variables playground       | Build typed controls from message arguments. Start with local samples, then add opt-in request-scoped overrides for client and server rendering. | A tester changes a count, name or price and resets it. Application records and production output remain unchanged. No real user values are collected by default.                               |
| 4. Message diagnostics        | Compare ICU arguments and types, select branches, rich text tags, missing locales and empty values. Link problems to the inspector.              | A missing argument is reported with key and locale. Different valid language-specific plural categories do not trigger a mismatch.                                                             |
| 5. Select and ordinals        | Add select and ordinal controls. Expand nested editing only when source round trips are covered.                                                 | A payment status can be previewed including fallback. Ordinals use ordinal rules. Unsupported nested syntax survives untouched.                                                                |

## Testing the application

| Step                        | Scope                                                                                                                                          | Acceptance check                                                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 6. Pseudolocalization       | Expand or accent literal text before rendering. Add keys, missing-only and directional test modes.                                             | Parameters, tags, ICU structure and control flow survive. Switching off restores the original view.                                                          |
| 7. Format playground        | Compare numbers, currencies, percentages, units, dates, times, ranges, durations, relative time and lists. Start with read-only named presets. | A fixed sample renders across locales. Currency display and conversion remain separate.                                                                      |
| 8. Accessibility inspection | Associate translated placeholder, alt, title and accessible names or descriptions with their element.                                          | An input exposes its distinct label and placeholder keys without interfering with keyboard use.                                                              |
| 9. Locale simulator         | Separate language, region, time zone, currency, direction and hour cycle. Introduce resettable presets.                                        | A Polish interface with Swedish regional preferences can preview a fixed timestamp across a daylight saving transition without updating the profile.         |
| 10. Comparison              | Isolate preview sessions before adding split and grid layouts. Route events by origin and frame, then synchronize selection and scrolling.     | Two frames render different languages on the same route. Changing one does not change the other. The current shared cookie must be replaced or scoped first. |

## Translation workflow

| Step                     | Scope                                                                                                          | Acceptance check                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 11. Translation memory   | Suggest similar existing messages with compatible parameters. Offer key reuse and copying as separate actions. | Reuse links a component to the chosen key. Copy creates an independent entry. Neither overwrites existing translations. |
| 12. Context and glossary | Add optional descriptions, limits, tone, review status, usage and preferred terminology in separate metadata.  | A reviewer can resolve an ambiguous label. Application catalogs remain usable without Studio.                           |
| 13. Rich text            | Represent known tags and variables as movable elements. Preserve application-owned React renderers.            | Translators can reorder links and text. Unknown or invalid tags are reported and no arbitrary HTML is executed.         |

## Shared decisions and checks

- Keep ICU strings in catalogs. Build a typed view of the syntax tree in core and preserve the original source for unsupported constructs. Use the same formatting semantics as the consumer.
- Extend the existing editor and signed save flow. Keep sample values separate from the catalog draft. Require explicit action for writes and preserve drafts on conflicts.
- Keep message controls in the inspector. Add separate navigation only when a cross-project task such as diagnostics or format comparison needs it.
- Start each step with failing behavior tests. Cover keyboard access, narrow panels, invalid inputs, profile isolation, stale writes and the production marker guard where relevant.
- Run `pnpm check` and the affected browser tests. Exercise packaged integration after dependency, CLI or protocol changes. Update the roadmap and the relevant guide with verified behavior.

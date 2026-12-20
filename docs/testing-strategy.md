# Testing strategy

Use test-driven development for every behavior change, including the first one. Start each bug fix with a regression test that reproduces the failure.

## Red, green, refactor

1. **Red.** Write one test against the public behavior. Run it and inspect the failure. A broken runner, missing dependency or unrelated error does not demonstrate the behavior is missing.
2. **Green.** Implement the smallest change that satisfies the test. Run the test again and check nearby behavior.
3. **Refactor.** Improve names, remove duplication and clarify responsibilities while the tests stay green. Run the affected suite again.

Repeat for the next behavior. If a requirement changes, document the new expectation and demonstrate the gap before updating implementation. Never weaken an assertion to hide a failure.

## Choose the smallest useful test

| Level       | Example                                                                         | Environment                                         |
| ----------- | ------------------------------------------------------------------------------- | --------------------------------------------------- |
| Unit        | A configured namespace groups a key as shared UI.                               | Pure inputs and outputs                             |
| Component   | A failed save keeps the draft and exposes an accessible error.                  | Rendered UI with user interactions                  |
| Integration | A stale revision prevents a JSON update.                                        | Real adapter and temporary catalog files            |
| End-to-end  | A click selects the correct key and the saved value appears in the application. | Studio with an embedded or external Next.js preview |

Colocate unit and component tests with their subjects. Keep cross-application scenarios in `tests/e2e/`. Use temporary fixtures for writes and clean them up after each test. Prefer real collaborators when practical. Replace only boundaries that make the test unreliable or unnecessarily expensive.

## First acceptance scenario

- Given two elements with the same Polish label, one rendered by a Server Component and one by a Client Component, each has its own translation key.
- When the developer selects each element in turn, Studio shows the corresponding key and raw message.
- When the developer saves a change to the second key, only that entry changes in the Polish catalog. The first element and the Swedish catalog stay unchanged.
- After refresh, the second element shows the new label. Clearing preview restores the profile locale at the same URL.

Also exercise invalid ICU, missing keys and concurrent edits. Verify a rejected write leaves the catalog unchanged.

## Accessibility regression tests

Run `pnpm test:e2e --grep @a11y` with Chromium installed. The [Playwright helper](../tests/e2e/accessibility.ts) runs axe-core in the Studio document. It checks rules tagged for WCAG A and AA through 2.2. The development dependency stays in the test runner. The embedded application belongs to the consumer and is excluded from these scans.

The nine scenarios exercise 19 states across setup, the workspace and its dialogs.

- Setup covers the project overview, language selection and plan review. Continue with Enter and verify focus moves to the new heading.
- The workspace covers live Studio, a variable editor and a 375-pixel viewport. Check for horizontal page overflow and use keyboard controls to open the inspector.
- Add key covers initial focus, Tab and Shift+Tab, arrow navigation and Escape. The first Escape dismisses suggestions. The second closes the dialog and restores focus to the opener.
- Catalog transfer covers file selection and import review, including a selective write and undo.
- Translation table covers search, namespace and review filters, bulk review, source lookup, a source comparison after an external edit, Escape and arrow navigation into the editor.
- Dialogs cover project health, formats, key usage, repeated text, file history, metadata, conflict resolution and version history. Verify focus returns after a keyboard dismissal or explicit close.

Wait for the intended content before scanning a new state. Keep a focused keyboard assertion alongside each automated scan. When unmounting a modal, close the native dialog before React removes its node so the browser can restore focus.

A passing run covers reported violations in the sampled states. It cannot establish full WCAG conformance. Manual review should include screen reader announcements, focus visibility and order, zoom, forced colors and other browser engines. Review findings requiring human judgment separately.

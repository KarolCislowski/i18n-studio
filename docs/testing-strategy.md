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

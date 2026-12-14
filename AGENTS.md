# Working on i18n Studio

## Start each session

1. Read the user request, inspect the working tree and check the relevant project files.
2. If present, read `ai-context-notes/README.md` and any relevant local checklists. Verify their assumptions against the repository. These notes may be stale or absent on another machine.
3. Read [Contributing](CONTRIBUTING.md) and the guides relevant to the change. Share a short plan before substantial work.

## Working agreements

- Communicate with the user in Polish. Write code, comments, documentation, test names, UI text, diagnostics, commits and pull requests in English. Translation values and locale fixtures use the language they represent.
- Use [TDD](docs/testing-strategy.md) from the first behavior. Run the new test, confirm the expected failure, implement the smallest passing change, then refactor and rerun. Start bug fixes with a regression test.
- Apply SOLID and the [coding standards](docs/coding-standards.md). Keep routing and essential wiring in `app/`, behavior in `features/` and reusable, feature-independent code in `shared/`.
- Keep changes focused. Preserve unrelated work. Explain significant trade-offs and justify new dependencies. Distinguish proposals from implemented behavior.
- Do not commit or push unless explicitly requested.

## Finish or hand off

- Follow the [completion checklist](CONTRIBUTING.md#completion-checklist). Report changes, checks run, failures and any limits on verification.
- Use `ai-context-notes/` for local plans, checklists and handoffs as useful. Keep the current state and next step easy to find. Exclude the directory locally via `.git/info/exclude` before creating notes in a fresh clone. Never put secrets there.
- Record durable team decisions in tracked documentation so contributors can work without local notes.

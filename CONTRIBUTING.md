# Contributing to i18n Studio

The project is in the design phase. There is no runnable workspace or test command yet. The [roadmap](docs/roadmap.md) describes the first development milestones.

## Working on a change

1. Define an observable outcome and the most important failure case. For a bug, capture the steps that reproduce it.
2. Identify the feature that owns the behavior using the [architecture guide](docs/architecture.md). Explain any changes to public contracts or dependency boundaries.
3. Follow the [testing strategy](docs/testing-strategy.md) and [coding standards](docs/coding-standards.md). Keep unrelated refactoring out of the change.
4. Describe the outcome and verification in the pull request. Include reproduction steps for UI changes and call out any migration steps.

Use English for repository content, commit messages, pull requests and product copy. Use the appropriate target language for translations and localized examples.

## Completion checklist

- [ ] The change meets its acceptance criteria, including relevant edge cases.
- [ ] New or changed behavior has a test that failed for the expected reason before implementation.
- [ ] Relevant tests pass after refactoring.
- [ ] Type checking, linting, formatting checks and the build pass where applicable.
- [ ] Imports respect feature boundaries and public APIs.
- [ ] Documentation and examples match the change. Local links resolve.
- [ ] The change summary identifies any checks that could not run and why.

For documentation-only changes, review accuracy, examples, formatting and links. Mark inapplicable checks as such.

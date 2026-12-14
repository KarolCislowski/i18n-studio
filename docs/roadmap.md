# Roadmap

The repository currently contains the product concept and development agreements. The milestones below describe planned work.

## 1. Establish the development baseline

- Choose workspace tooling and a test runner. Configure strict TypeScript, linting, formatting and repeatable checks.
- Document the commands in [Contributing](../CONTRIBUTING.md) and verify them from a clean checkout.
- Start with a failing test for grouping a translation key by a configured namespace. Complete the first red, green, refactor cycle.

## 2. Prove click-to-inspect

- Build a small Next.js App Router playground with next-intl, Polish and Swedish catalogs, and a profile-based locale fixture.
- Launch Studio alongside the app with an optional CLI command. Keep ordinary development independent.
- Open a real checkout route from Studio in a second tab. Mark two identical labels with distinct keys across Server and Client Components.

**Exit criterion** Selecting either label reliably shows its own key, effective locale and raw value in Studio.

## 3. Complete the first edit

- Preview a different locale without changing the route or saved preference.
- Save a single JSON translation and refresh the view. Reject invalid ICU and stale writes.
- Automate the [first acceptance scenario](testing-strategy.md#first-acceptance-scenario).

**Exit criterion** The preview displays the saved value and the Git diff contains only the intended change.

## 4. Expand the editor

Add view variants, grouped key browsing, missing translations and key creation. Test that production builds exclude Studio behavior before distributing the integration.

## Later exploration

Evaluate embedded preview, automatic metadata, hardcoded text discovery and additional storage adapters against real integration needs.

# 0001. Organize application code by feature

**Status** Accepted

## Context

Inspection, locale preview and translation editing evolve independently. A change to one workflow should keep its UI, logic and tests easy to find together.

## Decision

Keep routing, layouts, providers and essential composition in `app/`. Put each workflow in `features/<feature-name>/`. Place genuinely reusable, feature-independent code in `shared/`.

- `app` may import feature public APIs and shared code.
- Features may import shared code. Prefer composing features in the application. When a feature needs another feature, use its public API and keep dependencies acyclic.
- Shared code may depend on other shared modules, never on a feature or the application.
- Create directories as needed. Non-UI packages do not need an application layer.

## Consequences

The editor owns its form and save behavior. A route can mount the editor without knowing how it saves. A generic text input can move to shared code when a second feature needs it. Shared components must remain independent of translation-specific rules.

Reviewers check import boundaries until automated checks are available.

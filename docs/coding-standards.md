# Coding standards

Follow the [feature-first decision](decisions/0001-feature-first-architecture.md). A small feature can start with two files.

```text
src/
  app/
    routes/
  features/
    translation-editor/
      TranslationEditor.tsx
      TranslationEditor.test.tsx
      saveTranslation.ts
      saveTranslation.test.ts
      index.ts
  shared/
    components/
      TextField.tsx
```

## Design and SOLID

- **Single responsibility.** Separate message validation, file persistence and UI feedback. Each changes for a different reason.
- **Open for extension.** Keep storage-specific behavior behind the operations the editor needs. Add new implementations when a real use case appears.
- **Substitutability.** Run the same contract tests against adapters that promise the same behavior, including missing keys and conflicts.
- **Interface segregation.** Give a read-only inspector only the operations it uses.
- **Dependency inversion.** Pass storage operations into editing logic. Connect the concrete adapter at the application boundary.

Prefer composition and pure functions. Remove duplication when the underlying rule is shared. Avoid speculative abstractions, empty directories and generic dumping grounds such as `misc.ts`.

## TypeScript and naming

- Use strict TypeScript with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Treat external data as `unknown` until validated.
- Prefer inference for local values and explicit contracts for public APIs. Model mutually exclusive states with discriminated unions.
- Avoid `any`, unchecked assertions, non-null assertions and suppressed diagnostics. Explain unavoidable exceptions where they occur.
- Use kebab-case for directories, PascalCase for components and types, camelCase for functions and hooks, and UPPER_SNAKE_CASE for global constants. Follow framework-required filenames.
- Name files after their responsibility. Use `index.ts` for intentional public exports. Colocate `*.test.ts` and `*.test.tsx` with the code they exercise.

## React

Keep state close to its owner. Derive values during rendering when possible. Use effects for synchronization with external systems and hooks for reusable React behavior. Keep domain logic callable outside React.

Use semantic controls, accessible labels and keyboard navigation. Handle loading, empty, success and failure states where relevant. Preserve unsaved input when a save fails.

# i18n Studio

i18n Studio is a proposed local developer tool for inspecting and editing translations in a running Next.js app. Open a page, click a piece of text, and see the translation key, its value in the current language, and where that value is stored.

The idea borrows from Storybook. Each entry opens a real application route in a useful state, such as an empty checkout or a product page with sample data. The app renders with its own layouts, session, and data.

## The workflow

1. Pick a view from the catalog, such as **Checkout · Empty cart**.
2. Preview the page in the language selected by the app or choose another language for the current editing session.
3. Click a marked element to inspect its translation key. The panel groups keys into shared UI, view-specific UI, and page content using the project's namespace conventions.
4. Edit a translation, fill in a missing value, or add a new key. Check the result on the page and review local JSON changes in Git.

## How it would run

The studio would run as an optional companion process alongside `next dev`. The Next.js app would provide the active locale and the metadata that links rendered text to translation keys. The companion process would serve the editor and handle reads and writes to translation catalogs.

A project could expose it through a development script like this:

```json
{
  "scripts": {
    "dev": "next dev",
    "dev:i18n": "i18n-studio dev -- next dev"
  }
}
```

Locale selection and translation storage are independent. For example, `/checkout` can use a language preference from the user's database profile while its translations live in JSON files. A temporary preview language would apply to the development session and leave the saved preference intact. A future storage adapter could read and write translations in a database, with JSON available for import and export.

## First prototype

The first prototype would target Next.js App Router with `next-intl`. It would cover a small catalog of views, two locales, click-to-inspect support for marked text rendered by Server and Client Components, and local JSON editing with validation for ICU messages.

**Status:** Early concept. The CLI and workflows above describe the proposed design.

## Development

See [Contributing](CONTRIBUTING.md) for the development workflow, [Architecture](docs/architecture.md) for the proposed runtime design and [Roadmap](docs/roadmap.md) for the first milestones.

# i18n Studio

i18n Studio is a local developer tool under development for inspecting and editing translations in a running Next.js app. Open a page, click a piece of text, and see the translation key, its value in the current language, and where that value is stored.

The idea borrows from Storybook. Each entry opens a real application route in a useful state, such as an empty checkout or a product page with sample data. The app renders with its own layouts, session, and data.

## Inspect and edit a translation

Use Node.js 24 or later and pnpm 12.18.0. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev:i18n
```

Open [Studio](http://localhost:4400) and select **Checkout** to open the [Next.js playground](http://localhost:3000/checkout) in another tab. When working over SSH, forward both ports. The playground uses a Swedish profile fixture and includes Polish and Swedish JSON catalogs.

1. In the new tab, turn on **Inspect translations** and hover over the title or either **Betala** button.
2. Select a label and return to Studio. The first button maps to `ui.checkout.pay` (View UI). The second maps to `ui.common.pay` (Shared UI). Both are sample controls with no payment action.
3. In Studio, change **Preview language** from **Profile · Swedish** to **Polish**. Checkout stays at the same address. Both buttons now say **Zapłać**, and the inspector keeps the selected key and shows `pl.json`.
4. Change **Translation** to **Przejdź do płatności** and click **Save changes**. The selected button updates in the playground. Check the change with `git diff -- apps/playground-next/src/shared/i18n/pl.json`.
5. Choose **Profile · Swedish** to remove the override. Press **Esc** in the playground to stop inspecting.

The preview uses a browser session cookie shared by playground tabs on the same host. It survives a page reload and leaves the profile fixture unchanged. The standalone playground and production builds ignore this cookie.

Studio listens to the most recently opened checkout tab. After reloading Studio, open Checkout again from the catalog. Use `pnpm dev` for the standalone playground without inspection.

The editor writes existing string values in the playground's Polish and Swedish JSON files. Save your draft before selecting another key or language. Invalid ICU syntax and changes made to the file since loading block the save. After a conflict, copy any draft you want to keep before choosing **Discard draft and reload**.

The current script runs both development servers through pnpm. A dedicated CLI for external applications is planned.

## Planned workflow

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

## Development

See [Contributing](CONTRIBUTING.md) for the development workflow, [Architecture](docs/architecture.md) for the proposed runtime design and [Roadmap](docs/roadmap.md) for the first milestones.

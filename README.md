# i18n Studio

i18n Studio is a local developer tool under development for inspecting and editing translations in a running Next.js app. Open a page, click a piece of text, and see the translation key, its value in the current language, and where that value is stored.

The idea borrows from Storybook. Each entry opens a real application route in a useful state, such as an empty checkout or a product page with sample data. The app renders with its own layouts, session, and data.

## Inspect and edit a translation

Use Node.js 24 or later and pnpm 12.18.0. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev:i18n
```

Open [Studio](http://localhost:4400). The center panel loads [Checkout](http://localhost:3000/checkout) automatically. When working over SSH, forward both ports. The playground uses a Swedish profile fixture and includes Polish and Swedish JSON catalogs.

1. In the Studio toolbar, turn on **Inspect** and hover over the title or either **Betala** button.
2. Click a label to open its translation in the right panel. You can also search the key list on the left and select a key to highlight its element. The first button maps to `ui.checkout.pay` (View UI). The second maps to `ui.common.pay` (Shared UI). Both are sample controls with no payment action.
3. In Studio, change **Preview language** from **Profile · Swedish** to **Polish**. Checkout stays at the same address. Both buttons now say **Zapłać**, and the inspector keeps the selected key and shows `pl.json`.
4. Change **Translation** to **Przejdź do płatności** and click **Save changes**. The selected button updates in the playground. Check the change with `git diff -- apps/playground-next/src/shared/i18n/pl.json`.
5. Choose **Profile · Swedish** to remove the override. Press **Esc** in Studio or the playground to stop inspecting.

The preview uses a browser session cookie shared by playground tabs on the same host. It survives a page reload and leaves the profile fixture unchanged. The standalone playground and production builds ignore this cookie.

Use the preview toolbar to reload Checkout, collapse either side panel or change the preview width. Desktop fills the available space. Tablet and mobile cap the width at 768 and 390 CSS pixels respectively. Collapsing the inspector preserves the draft.

If the application blocks embedding, choose **Open externally**. Studio connects to the new tab until you choose **Return to embedded preview**. Use `pnpm dev` for the standalone playground without inspection.

If Studio reports that the catalog API is unavailable, restart the development servers with `pnpm dev:i18n` and click **Retry**. Use `http://localhost:4400` for the default configuration. The API checks the exact origin, including the hostname and port.

## Explore translations

The sidebar groups nested JSON messages by namespace. Search by full key or a fragment and use the filters to narrow the results.

- **All** includes keys from both catalogs and the current view.
- **View** lists only keys reported by the embedded or external preview.
- **Missing** lists catalog keys absent from at least one language. The badge identifies the missing locale. An empty string counts as an existing translation.

Choose **Add key** to create a message such as `views.cart.empty.title` in one language. Select it under **Missing** and use the inspector's **Add translation** action for the other language. Studio creates intermediate objects and rejects duplicate keys or paths that would replace an existing message or namespace. A new key appears on the page once a component renders it.

Use **Refresh translations** to rescan the catalogs after external changes. The editor writes to the playground's Polish and Swedish JSON files. Save your draft before selecting another key or language. Invalid ICU syntax and changes made to the file since loading block the save. After a conflict, copy any draft you want to keep before choosing **Discard draft and reload**.

The current script runs both development servers through pnpm. A dedicated CLI for external applications is planned.

## Workflow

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

# i18n Studio

A local prototype for inspecting and editing translations in a Next.js App Router application.

## Run locally

```sh
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The prototype includes Checkout (empty and sample cart) and Product sample views, with English and French catalogs. Click marked copy in the preview or a key in the inspector to edit its translation. Saves update `messages/{locale}.json` after ICU MessageFormat validation.

Run the focused checks with `npm test`; create a production build with `npm run build`.

This is an early local-only prototype: the preview routes and sample data are fixtures, and the save endpoint edits JSON catalogs on disk. It does not yet attach to another running application or persist locale preferences.
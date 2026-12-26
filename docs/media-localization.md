# Media localization

i18n Studio 1.3 can generate a typed media resolver for an existing Next.js App Router project using next-intl. The live Studio includes the Media Library and a quick entry form in Settings.

## Manifest

The command creates the manifest under `src/shared/i18n/media/manifest.json` for the default layout. Keep it in a child directory because [existing catalog detection](../apps/studio/server/setup/existing.ts) treats every JSON file directly in the catalog directory as a language.

Use a flat object with dotted keys. Each key identifies one resource. A shared film can have separate localized captions and a localized poster.

```json
{
  "intro.film": {
    "type": "video",
    "shared": "/media/shared/intro.mp4",
    "accessibility": {
      "labelKey": "tour.title",
      "poster": "intro.poster",
      "captions": "intro.captions",
      "transcript": "intro.transcript"
    }
  },
  "intro.transcript": {
    "type": "document",
    "variants": { "de": "/media/de/transcript.pdf" }
  },
  "intro.poster": {
    "type": "image",
    "accessibility": { "altKey": "tour.cover" },
    "variants": {
      "en": "/media/en/poster.webp",
      "de": "https://cdn.example.org/de/poster.webp"
    }
  },
  "intro.captions": {
    "type": "subtitles",
    "variants": {
      "de-AT": "/media/de-AT/intro.vtt"
    }
  }
}
```

- Supported types are `image`, `video`, `audio`, `document` and `subtitles`.
- Choose either one `shared` source or a nonempty `variants` object. Use canonical Studio locale codes such as `de-AT`. Parsing does not require the project’s active language list.
- Key segments contain letters, numbers, underscores or hyphens. Empty segments, `__proto__`, `constructor` and `prototype` are reserved. Duplicate properties and unexpected fields fail validation.
- Use root-relative public paths or absolute HTTPS URLs without embedded credentials. Encode spaces as `%20`. Keep secrets out of public URLs. Local paths reject dot segments, empty segments, encoded separators and nested escapes.

## Lookup

Call `parseMediaManifest(text)` once and pass the result to `resolveMedia(manifest, key, locale, fallbacks)`. For the example above and `{ "de-AT": "de", "de": "en" }`, requesting `de-AT` gives these results.

| Key              | Status     | Selected source                          |
| ---------------- | ---------- | ---------------------------------------- |
| `intro.film`     | `shared`   | `/media/shared/intro.mp4`                |
| `intro.poster`   | `fallback` | `https://cdn.example.org/de/poster.webp` |
| `intro.captions` | `exact`    | `/media/de-AT/intro.vtt`                 |
| `intro.voice`    | `missing`  | None                                     |

Localized results include the selected locale. A shared result has a source without a locale. An unknown key or an exhausted chain returns `missing` without a source. The lookup uses the [same chain as translations](../apps/studio/src/shared/fallbacks.ts). Cycles in a traversed chain raise an error. Without explicit links, only an exact locale or a shared source can match. A region never selects a market automatically.

Parsing and lookup perform no filesystem or network operations. A selected source can still point to a missing file. File access must separately verify project boundaries and symlinks.

## Market overrides in 1.5

The low-level resolver accepts an optional fifth argument for the store or market. Supply it explicitly from the application. Changing the language never selects a store. These examples target the new resolver only. The 1.4 parser rejects the new fields. Use the [generated adapters](#select-the-application-market) to select a market in Next.js. See [Preview a market](#preview-a-market) for the development-only integration.

```json
{
  "checkout.film": {
    "type": "video",
    "shared": "/intro.mp4",
    "markets": {
      "se": { "shared": "/se/checkout.mp4" },
      "pl": { "variants": { "pl": "/pl/checkout.mp4" } }
    },
    "accessibility": { "captions": "checkout.captions" }
  },
  "checkout.captions": {
    "type": "subtitles",
    "marketRequired": true,
    "markets": { "se": { "variants": { "pl": "/se/pl.vtt" } } }
  },
  "checkout.terms": {
    "type": "document",
    "marketRequired": true,
    "markets": { "se": { "variants": { "sv": "/se/terms.pdf" } } }
  }
}
```

```ts
const fallbacks = { 'pl-PL': 'pl' }
const film = resolveMedia(manifest, 'checkout.film', 'pl-PL', fallbacks, 'se')
const details = resolveMediaDetails(manifest, 'checkout.film', 'pl-PL', fallbacks, 'se')
```

The film is shared within Sweden. Its captions use Polish through the configured fallback and report `srcLang` as `pl`. A market ID starts with a lowercase ASCII letter and contains up to 63 lowercase ASCII letters, digits or hyphens. The names `constructor` and `prototype` are reserved. Each market has either one shared source or a nonempty locale map. Use the same path rules as global media.

| Key            | Language | Market  | Outcome                                                       |
| -------------- | -------- | ------- | ------------------------------------------------------------- |
| checkout.film  | pl       | se      | /se/checkout.mp4                                              |
| checkout.film  | pl       | pl      | /pl/checkout.mp4                                              |
| checkout.film  | sv       | pl      | /intro.mp4 because the Polish market has no matching language |
| checkout.film  | pl       | dk      | /intro.mp4 because this key has no Danish override            |
| checkout.terms | sv       | se      | /se/terms.pdf                                                 |
| checkout.terms | sv       | omitted | Missing                                                       |

Try the selected market first, including its locale fallback chain. A market match includes `market` in the result. If it fails, ordinary entries retry the original global lookup. A successful global retry reports `marketFallback` as `unlisted` for an absent override or `unavailable` for a language miss. Entries without overrides keep the original result shape. Never search another market.

With `marketRequired: true`, a nonempty market map is mandatory. The global source may be omitted and is never used. Missing or unmatched selections return `missing`. Poster, transcript and caption sources must match the resolved film or audio scope. Global playback uses global links. Market playback omits links without a matching market source. Every linked caption source must be localized WebVTT.

### Manage markets in Studio

1. Open **Settings → Markets**. If your app still uses the 1.4 helpers, follow the upgrade instructions below and click **Reload markets**. Opening Settings never creates files.
2. Enter a permanent ID such as `se` and a display name such as `Sweden`. Click **Preview changes**, inspect `markets.json` under **Review files**, then click **Apply changes**. Renaming changes only the display name.
3. Open **Media Library**, select an asset or click **Add media**, then choose **Media market**. **Global** edits the default. Choose **Sweden (se)** to edit only that override. Select the market before entering a URL or choosing a file. Switching markets reloads the saved source.
4. Choose **All languages** or one language. Converting a shared source to language variants copies it to the other configured languages within this market. Switching back replaces those variants with one source. Accessibility bindings apply to the whole key.
5. Check **Require a market for this key** to prevent global fallback for every market. A new key with only market sources requires this policy. To allow fallback, select **Global**, add a source and clear the checkbox. Review and apply the manifest and any upload together. Use **File history → Undo batch** to reverse one save.

To retire a market, choose **Remove this override for all languages** on each affected key. Files remain on disk. Keep at least one source and turn off the required policy before removing the last override. Once the override count reaches zero, check your application code for references to the ID, then remove the market in Settings. If another edit changes the manifest, registry or generated helpers during review, reload and review the current files again.

### Select the application market

In 1.5, `media init` creates `media/markets.json` with an empty list. Register the markets your app serves in this file. For example, use the following list with the checkout manifest above.

```json
[
  { "id": "se", "name": "Sweden" },
  { "id": "pl", "name": "Poland" }
]
```

Use a unique market ID and a trimmed display name of 1–100 characters without control characters. The list is public and validated when the generated module loads. Pass an ID from your application’s store selection. Pass the same ID to server and client components for the same visit.

```ts
// In an async Server Component
const serverMedia = await getLocalizedMedia('se')
const film = serverMedia('checkout.film')

// In a Client Component
const media = useLocalizedMedia('se')
const captions = media.details('checkout.film').captions
```

For code that already knows the language, use `localizedMedia(locale, market)`. The adapters treat omitted and unregistered IDs as no selection, even if a manifest happens to contain a matching override. Ordinary keys use their global sources. Required keys return `undefined`. The ID does not change the app language, URL, currency or cookies. Existing calls without arguments remain valid. Automatic JSX replacements leave the market argument empty because only the app knows where to obtain it. Add it explicitly for market-specific content.

### Preview a market

After registering a market, choose **Market** in the embedded preview toolbar. **Global** leaves the market parameter out. **Compare** starts with the current market in both panes. Set the same language on both sides to check store-specific content, or use one market with different languages to check captions. Leaving Compare restores the single preview selection. The market resets when Studio reloads. It stays out of Studio route history, external previews, cookies and saved profile preferences.

Studio sends the selected ID as `__i18nMarket` on each embedded page request. The app must read that parameter to see the effect in its own preview. The Media Library comparison works directly from the manifest without this integration. For a Next.js page, use the following pattern where `storeMarket` is the application's normal selection.

```ts
const preview = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
const override = preview ? (await searchParams).__i18nMarket : undefined
const market = preview ? (typeof override === 'string' ? override : undefined) : storeMarket
const media = localizedMedia(locale, market)
```

Pass the selected ID to client components too. Preserve the parameter on development links to avoid reloading the preview after navigation. Keep this override specific to media. Never use a preview parameter for authorization, pricing or checkout decisions.

### Upgrade existing helpers

From the trusted application directory run `dev-i18n-studio media upgrade`. This prints a JSON preview with a revision and file changes. Inspect the old and new contents before applying. Replace REVISION with the exact value from that preview.

```sh
dev-i18n-studio media upgrade --apply REVISION
```

Only the original 1.4 helper set can be upgraded automatically. The change replaces client.ts, server.ts and resolveMedia.ts and creates an empty markets.json. It preserves manifest.json and fallbacks.json. An up-to-date installation returns no changes. Mixed, missing or customized helpers and an unexpected markets.json block the operation. Keep local edits and reconcile custom integrations manually. Rebuild the app after the update.

Use `dev-i18n-studio media undo` to preview reversing the latest upgrade on this machine. Remove market arguments from application calls first. Market overrides in the manifest or later edits to generated files block undo. After an interrupted operation, use `dev-i18n-studio media recover` to inspect the remaining rollback. Repeat the chosen command with `--apply REVISION` after review. These commands use a separate local journal under `~/.i18n-studio/media`. Keep the journal private.

## Workspace playground

Run `pnpm dev:i18n` from the workspace root. Open **Coffee shop** and select **Duna** for espresso or **Sol** for filter coffee. Switch **Preview language** between Swedish and Polish. The brewing card changes with the recipe. It repeats the text instructions, so its alternative text is empty. If a variant cannot be resolved, the text recipe remains available.

Open **Coffee shop → Duna**, select **Sweden (se)** and switch the preview language to Polish. The Malmö espresso clip now uses Polish captions. Start **Compare**, choose Polish on both sides and select **Poland (pl)** on the right. The Warsaw clip and its captions appear only on that side. The two silent clips illustrate the same recipe in six seconds. **Global** hides the market-required lesson and leaves the recipe and guide visible.

Open **Media Library** and search for `shop.brew` to compare both language variants of `shop.brew.espresso` and `shop.brew.filter`. The [product page](../apps/playground-next/src/features/shop/Product.tsx) passes the active shop locale to the generated resolver. The [manifest](../apps/playground-next/src/shared/i18n/media/manifest.json) maps the guides to PNG files and the lesson to market-specific WebM and WebVTT files under `public/media`.

If the entire `apps/playground-next/src/shared/i18n/media` directory is absent, run `pnpm media:init` from the root to build Studio and initialize the playground. From `apps/playground-next`, the same script uses the already built CLI. Initialization refuses to overwrite an existing directory. Initialization creates an empty manifest. Restore the sample entries from version control before building the shop, preserving any local media entries.

## Enable media in one app

Open **Media Library → Discover media** even before a manifest exists. The same scanner is available in **Settings → Media** and in the setup wizard after keeping your changes. You can apply an empty selection to initialize a new library or import assets immediately. Setup remains opt-in.

To create the helpers from the command line instead, from the app directory containing your trusted `i18n-studio.config.ts`, run the local development CLI once.

```sh
dev-i18n-studio media init
```

Ordinary setup and development commands leave media disabled. The command creates a new `media/` directory under the configured `messages` directory. It refuses to overwrite an existing directory, file or symlink. It leaves translation files and components untouched.

1. Copy the example above into `media/manifest.json`. Keep actual files under the app’s public directory or on an HTTPS host.
2. Review `media/fallbacks.json`. It starts with the configured language links. Generated installations can keep these links synchronized through [language settings](#language-changes).
3. Commit all three JSON files and the generated TypeScript modules with your application. Enable `resolveJsonModule` in TypeScript. Rebuild after editing the manifest. The client can read all entries, so use public URLs only.

The generated `MediaKey` type in `resolveMedia.ts` follows the keys of the imported JSON. An empty manifest accepts no keys. Both helpers return a lookup function with a `string | undefined` result. Omit optional elements when a source is missing. The runtime checks source safety but does not include Studio’s full JSON parser or check whether files exist.

### Server Component

For a page in `src/app/page.tsx` with the default layout, use the locale selected by your next-intl request configuration.

```tsx
import { getTranslations } from 'next-intl/server'
import { getLocalizedMedia } from '../shared/i18n/media/server'

export default async function Page() {
  const media = await getLocalizedMedia()
  const film = media('intro.film')
  const t = await getTranslations()
  const { poster, captions, transcript, labelKey } = media.details('intro.film')
  if (!film) return null

  return (
    <>
      <video
        controls
        src={film}
        poster={poster}
        aria-label={labelKey ? t(labelKey) : t('tour.title')}
      >
        {captions && <track key={captions.src} kind="captions" {...captions} />}
      </video>
      {transcript && <a href={transcript}>{t('tour.readTranscript')}</a>}
    </>
  )
}
```

### Client Component

Render this component under `NextIntlClientProvider`. The client entry reads the provider locale and keeps server imports out of the browser bundle.

```tsx
'use client'

import { useTranslations } from 'next-intl'
import { useLocalizedMedia } from '../shared/i18n/media/client'

export function TourPoster() {
  const media = useLocalizedMedia()
  const poster = media('intro.poster')
  const t = useTranslations()
  const { decorative, altKey } = media.details('intro.poster')
  const alt = decorative ? '' : t(altKey ?? 'tour.cover')
  return poster ? <img src={poster} alt={alt} /> : null
}
```

Use an empty alternative only for decorative images. For meaningful images, translate the alternative text through your existing message catalog.

## Accessibility and video

Create the plain text messages `tour.title`, `tour.cover` and `tour.readTranscript` in your existing next-intl catalogs for the examples above. The app translates these keys in the active language, even when the file comes from a fallback language.

1. Open **Media Library** and choose a source or **Add media**. In **Accessibility**, choose **Describe with a translation** for an informative image. Select **Alternative text key** and check the values for each language. The selector lists plain messages without variables or rich text. A missing value is shown explicitly. Edit translations in Studio as usual.
2. Choose **Decorative image** only when the image conveys no information in any of its uses. This saves `"accessibility": { "decorative": true }`. Choose **Set in component** when the same image needs different descriptions in different contexts.
3. For a video, first add an image for the poster, a **Subtitles** key with one WebVTT variant per available language and a **Document** key for the transcript. Open the video, choose **Player label key**, **Poster image**, **WebVTT captions** and **Transcript document**. Audio supports the same choices except the poster. Choose **None** to unlink a resource.
4. Choose **Preview changes** and **Apply changes**. The links apply to the entire media key. Replacing a file keeps them. Use **File history** to undo the change.

Call `media.details(key)` from either generated helper. The source lookup `media(key)` still returns a URL or `undefined`. The details lookup resolves each linked asset separately. Missing resources are omitted. Captions return `src` and `srcLang` for the actual selected track, including on fallback. One shared video can serve every language. Caption tracks need localized variants because a shared URL carries no language. Studio checks the extension and the header of local WebVTT files. Check cue timing, content and remote files in your player.

Saving links updates the manifest. Existing JSX, including custom players, keeps its attributes until you wire the details into the component. The Inspect migration changes only the source. If you have an earlier development build without `media.details`, generate a fresh installation in a separate test copy and review the resolver changes before updating your project's helper. Keep your manifest and fallback settings.

## Discover existing media

1. Choose **Media Library → Discover media**. The scan starts when you open discovery. Check the counts by type and filter the list by source. Each row shows the source, type, number of uses and available component locations. Local raster thumbnails are limited to 2 MiB. Remote sources stay offline.
2. Select a source to include all its occurrences, or tick individual locations. **Select visible** includes the current page of up to ten sources. Selections persist across pages and filters. Public files without detected uses can also be registered.
3. Review the suggested keys and languages. **Select suggested groups** selects detected variants across pages. **Assign source language** changes all selected rows. **Make selected shared** assigns universal sources and separates keys that previously formed a group.
4. To group files manually, select sources of the same type and choose **Group as language variants**. This copies the first selected key to the others. Assign each variant a distinct configured language. Existing keys cannot be overwritten through discovery.
5. To skip a source on future scans, select it and choose **Exclude from discovery**. Review pending exclusions under **Excluded sources**. Choose **Restore** to include a previously excluded source on the next scan after applying changes. Exclusions store exact source strings in `media/exclusions.json`. Check for private query parameters or signed URLs before saving anything.
6. Optionally select **Replace selected JSX references**. Choose **Review media** and expand the locations and file diffs. **Replace** indicates a source edit. **Keep** preserves the occurrence. Review up to 100 sources, 100 replacements and 100 exclusion changes per batch. Split reviews larger than 1 MiB.
7. Choose **Apply media**. Open **File history** to undo or redo the entire batch. The first import can also create the app helpers. A nonempty media directory without a manifest requires manual review.

For example, with English and Polish enabled, `/images/banner-en.webp` and `/images/banner-pl.webp` suggest `images.banner`. Locale folders such as `/en/images/banner.webp` and `/pl/images/banner.webp` work too. The scanner recognizes exact configured codes in folders or filename suffixes separated by a dash, underscore or period. It skips ambiguous sets, repeated languages and URLs with query strings or fragments when suggesting groups.

Registration keeps the original assets on disk. Without immediate replacement, Studio remembers selected locations and revisions in `media/selections.json`. Use **Link selected uses** for supported JSX locations later. Component, workspace scope or file changes can invalidate a review. Scan again after resolving conflicts.

### Scan scope

Studio scans the app's public files, JS, JSX, TS, TSX, CSS and SCSS, including explicitly enabled shared packages. It recognizes literal JSX `src`, `poster`, media `href`, `image`, `icon` and `background` properties, static default imports, media paths in object properties, and literal `url(...)` values in background declarations. It uses the project scanner's size and directory limits. Add folders such as `public/private` to `.i18n-studioignore` to omit them from discovery.

Static imports and stylesheet URLs that point into the app's public directory can be registered using the public URL. Other local imports and unresolved paths appear under **Manual review**. Styles, configuration objects, imports, subtitle tracks and shared package references require manual edits. Automatic replacement is limited to supported literal JSX attributes in named app components. Check custom prop types and behavior in the file preview. If a location cannot be rewritten safely, deselect it or import without replacement. Studio does not evaluate app code or compile stylesheets.

## Link a component to media

In Studio 1.6, turn on **Inspect** and click an image, video or audio player. The right panel shows the media source even when the element has translated attributes. Select **Alternative text**, **Title** or another marked property to edit its translation. For an unmarked attribute, **Create translation** adds catalog text only. Connect it in the component. Earlier versions used Shift + click for media with translated attributes.

Studio reads the current URL and unwraps standard Next Image optimizer URLs. It looks for the same media type and source in the manifest, then resolves the current language and market of the clicked pane. A matching URL cannot prove that the component uses a particular key. Review every candidate before choosing **Edit**. A fallback opens the file actually used, so changes can affect other languages. To add a dedicated variant instead, open **Media Library** and choose the desired language. Linked posters, captions and transcripts follow the player’s market. Missing links need review in the library.

Initialize media before linking sources. Choose **Link media** in the inspector to review direct references or use **Media Library → Link selected uses** for saved Discovery selections. A single CSS background URL on an empty element can be inspected, but changing CSS requires manual integration. Inline data, blob URLs and unsupported sources cannot be linked from the preview.

1. Choose one matching reference by file, line, offset and component. A URL can be shared across pages. Check that the selected component actually forwards `src` to the element you want.
2. Choose **New localized media** and confirm the language of the original file, **New universal media** for a shared asset, or **Existing media** to reuse a key of the same type. Check the listed URLs for an existing key. Only use public URLs suitable for committing to the project.
3. Choose **Preview changes**. Expand the files and check the import, lookup and original URL fallback. For example, `<Image src="/hero.jpg" width={640} height={360} alt={title} />` keeps its dimensions and alternative text and gets `src={media("home.hero") ?? "/hero.jpg"}`.
4. Choose **Apply changes**. The component, any new manifest entry and the updated Discovery selections form one batch in **File history**. Reopen **Link selected uses** to migrate another selection. If source files changed outside Studio, use Inspect again to locate the current reference.

Automatic edits support literal JSX `src` attributes in named, top-level TSX and JSX components in the app. Client components use `useLocalizedMedia()`. Async server components use `await getLocalizedMedia()`. Other synchronous components use `localizedMedia(useLocale())`. Check the generated diff and run the app’s type checks, especially for custom components with restricted prop types.

For dynamic sources, imported images, callbacks, conflicting attributes, customized helpers or external workspace components, resolve the key in the app and pass the URL to the component manually. For example, pass `src={media("home.hero") ?? originalUrl}` to a shared banner. An optimized static import may also supply dimensions that you must preserve separately. Studio never evaluates a component to infer which prop produced the displayed media.

### Language changes

With a generated installation, Studio includes changes to `media/fallbacks.json` in the same language review and undo as the request module. Local edits to the generated snapshot require manual reconciliation. For custom integrations or direct configuration edits, update the snapshot manually and avoid cycles.

New languages can use shared assets or explicit fallbacks. Archiving a language removes its outgoing fallback link and preserves its media mappings and files. Reactivating the language makes its mappings available again. Restart Studio after changing the configured language list.

## Browse the Media Library

Open **Media Library** in the sidebar or search for it in the command palette. The library reads the app’s `media/manifest.json` and `media/fallbacks.json`. Use **Reload media** after editing either file outside Studio. If the manifest changed since opening the editor, return to the library, reload and review the current source before saving.

Search by key or source path and combine type, language and coverage filters. The table shows ten assets per page. With all languages visible, a coverage filter matches any visible language. To find assets with no Swedish source or fallback, select **sv** and **Missing**. To find assets that still use another language, choose **Fallback**.

| Cell          | Meaning                                    | Selecting it lets you                                 |
| ------------- | ------------------------------------------ | ----------------------------------------------------- |
| Exact         | The requested language has its own source. | Replace that source.                                  |
| From en       | The fallback chain selected English.       | Add a dedicated source without editing English.       |
| Missing       | The fallback chain has no matching source. | Add the missing variant.                              |
| All languages | One shared source covers every language.   | Replace it for everyone or create localized variants. |

Coverage describes the manifest. It does not confirm that a file exists or a URL works. Each image row previews the first resolved source among the visible languages. Select one language to see its thumbnail. Studio only previews declared local PNG, JPEG, GIF and WebP files up to 2 MiB. Other assets, unavailable images and remote URLs use type icons. The library never requests external URLs.

### Change the language mode

- To share a localized asset, select the variant you want to keep and change **Media language** to **All languages**. Review the warning and file diff. Applying removes all variant mappings for the key, including any languages outside the current view. Original files stay on disk.
- To localize a shared asset, select **All languages** in the row, choose a specific language in the form and provide its source. Studio copies the previous shared source into the other configured languages. Future languages will need their own mapping or fallback.

## Add or update a source

Choose **Add media** for a new key or select a table cell to edit an existing key. You can also use **Settings → Media** for quick entry without changing the language mode. For example, to add Swedish subtitles to a shared film, enter `intro.captions`, choose **Subtitles**, then select **sv**. Keep the film under its own key. Choose **All languages** for a single shared source.

1. Enter a public path such as `/media/sv/intro.vtt`, paste a public HTTPS URL, or choose or drop one file.
2. Select **Preview changes**. Check the previous and proposed sources. **Review files** shows the manifest diff and byte count for an upload. Nothing is written during preview. Use **Back** to edit the draft.
3. Select **Apply changes**. An existing key keeps its media type. Updating one language preserves the others. Linking a new source leaves the old file on disk.
4. To reverse the change, open **File history**, select the latest batch and choose **Undo batch**. This restores the original manifest and removes only a file created by that upload. **Redo batch** recreates it. History is session-local. After an interrupted write, reopen File history to review recovery options.

Studio checks the manifest and upload destination again at apply time. A local reference must point to a regular file under `public/` without symlinks, hard links or hidden segments. Studio checks its contents again before linking. If files changed, review a fresh preview. Only the most recent media preview can be applied. Studio never downloads a remote URL to verify it.

### Upload limits

Uploads create new files under `public/media/<locale>/` or `public/media/shared/`. Use simple ASCII filenames such as `intro-2026.vtt`. If a name is taken, choose another name. Studio checks the extension and leading bytes for PNG, JPEG, GIF, WebP, MP4, WebM, MP3, WAV, WebVTT and PDF. These checks do not decode or sanitize the contents. Use trusted files suitable for public distribution.

Each upload is limited to 16 MiB to bound memory used for preview and recovery. For larger videos, put the file in the app’s public directory and link its public path, or use an HTTPS URL. Neither option copies the video into Studio history.

## Compare two languages

Open **Media Library** and choose **Compare** beside an asset. **Left language** and **Right language** work independently of the app preview. Without markets, selecting the opposite language swaps the two columns. With registered markets, choose each column’s market independently, even in a single-language project. Each column explains whether the selected market supplied the file or Studio used a global source because the override or matching language was missing. Required assets show a missing result when no market matches. Press Escape to return to the library.

- **Exact** uses that language’s source. **From** identifies the fallback language. **All languages** indicates a shared source. **Missing** means that the chain has no usable source.
- Compare local PNG, JPEG, GIF or WebP images up to 2 MiB. Supported local audio and video clips up to 16 MiB use independent browser controls. Playback depends on the browser’s codecs. An icon or path remains when a preview is unavailable.
- Check the linked description or player label, poster, actual caption language and transcript path. A shared film can still have different resources in each column. The comparison shows the selected caption and transcript URLs. Verify timing and synchronization in the app.
- Studio does not contact remote hosts. HTTPS sources appear as URLs. Use **Reload media** after editing the manifest or fallback settings outside Studio.

## Media Health

Choose **Media Library → Media Health** for a read-only scan. Search by key or source, filter findings and choose **Show more** for large reports. Clear the finding filter to see the source inventory again. **Scan again** refreshes the report.

### Market coverage

In 1.5, projects with registered markets can select **Coverage market** and **Coverage language**. This changes only the report. **Global** excludes keys that require a market and shows the excluded count. Select a market to include those keys. Each key contributes to one source category.

- **Exact** and **Shared** indicate a direct language match or a source for all languages. A key without any market overrides uses its normal global language rules.
- **Language fallback** names the language that provided the file within the selected scope.
- **Global fallback** means an ordinary key has overrides but the selected market lacks an override or a matching language. The row shows which global language or shared source was used. A global retry can also use a language fallback. It counts only once, under **Global fallback**.
- **Missing** means there was no permitted match. Add a variant for the selected language or review its fallback chain. Required keys cannot retry globally.

**Missing links** counts keys with at least one linked poster, caption or transcript that cannot resolve in the same scope as playback. This filter overlaps the source categories. For example, a Swedish film with only global Polish captions needs a Polish caption variant in the Swedish market. When playback itself falls back globally, check its global links instead.

Select a count to narrow the list and select it again to clear the filter. Search by key, resolved path or missing linked key. **Scan again** retains the coverage selection. If the registry, manifest or fallback configuration changed outside Studio, close the report and reload the library.

### Project findings

The project findings and source inventory cover all markets regardless of the coverage selection. A resolved manifest path does not guarantee a readable file. Check local files below the coverage report and verify remote assets separately. **Unregistered market** indicates an override whose ID is absent from the registry. Check **Settings → Markets** and correct the ID or register the intended market.

| Finding                     | What to check                                                                                                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unknown key                 | Review the literal lookup at the reported file and line. Check the key against the manifest.                                                                                                                                            |
| Unavailable file            | Check the public path and file permissions. Symlinks and hard links are rejected. Excluded files are reported separately.                                                                                                               |
| Missing variant or fallback | Add the intended language variant or verify the configured fallback chain. A fallback can be intentional.                                                                                                                               |
| Duplicate                   | Local files have matching bytes or remote entries have identical URLs. Confirm the intended usage before sharing a key.                                                                                                                 |
| Changed source              | The URL or local bytes differ from the first successful scan of this key, market and language in the current Studio server session. Review other variants against the new original. Restarting Studio resets this in-memory comparison. |
| Possibly unused             | No recognized literal lookup or linked media reference was found. Check custom helpers, external packages and indirect consumers before removing a key.                                                                                 |
| Accessibility               | Review missing descriptions, labels, captions, transcripts, catalog text and text fallbacks. Check player and component markup for manually supplied alternatives. An invalid local WebVTT header needs manual review.                  |

The scanner follows direct calls to the generated media helpers, local aliases and `media.details` in the configured source scope. Dynamic calls, skipped files and ignored source directories suppress unused suggestions. The report covers manifest entries. Use **Discover media** to find public files outside the manifest. Invalid manifest structure or unsafe paths must be corrected before the library can load.

Local source rows include byte counts and, when available, encoded image dimensions from the first 64 KiB of PNG, GIF, JPEG and WebP files. The scan reads local files to compare their contents. Remote entries remain unchecked. Studio does not measure video dimensions or infer a size budget.

**Key usage** marks translation keys linked by media descriptions and player labels. They count as used in project health. Update the link in Media Library before removing, renaming or merging a linked source key.

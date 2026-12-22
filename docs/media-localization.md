# Media localization

The development version of Studio can generate a typed media resolver for an existing Next.js App Router project using next-intl. This command is unreleased. The 1.2 package does not include it. The live Studio includes a media form in Settings. The full Media Library is planned separately.

## Manifest

The command creates the manifest under `src/shared/i18n/media/manifest.json` for the default layout. Keep it in a child directory because [existing catalog detection](../apps/studio/server/setup/existing.ts) treats every JSON file directly in the catalog directory as a language.

Use a flat object with dotted keys. Each key identifies one resource. A shared film can have separate localized captions and a localized poster.

```json
{
  "intro.film": {
    "type": "video",
    "shared": "/media/shared/intro.mp4"
  },
  "intro.poster": {
    "type": "image",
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

## Enable media in one app

From the app directory containing your trusted `i18n-studio.config.ts`, run the local development CLI once.

```sh
dev-i18n-studio media init
```

Ordinary setup and development commands leave media disabled. The command creates a new `media/` directory under the configured `messages` directory. It refuses to overwrite an existing directory, file or symlink. It leaves translation files and components untouched.

1. Copy the example above into `media/manifest.json`. Keep actual files under the app’s public directory or on an HTTPS host.
2. Review `media/fallbacks.json`. This is a snapshot of the configured links at generation time. Update it manually when changing language settings. Avoid cycles.
3. Commit both JSON files and the generated TypeScript modules with your application. Enable `resolveJsonModule` in TypeScript. Rebuild after editing the manifest. The client can read all entries, so use public URLs only.

The generated `MediaKey` type in `resolveMedia.ts` follows the keys of the imported JSON. An empty manifest accepts no keys. Both helpers return a lookup function with a `string | undefined` result. Omit optional elements when a source is missing. The runtime checks source safety but does not include Studio’s full JSON parser or check whether files exist.

### Server Component

For a page in `src/app/page.tsx` with the default layout, use the locale selected by your next-intl request configuration.

```tsx
import { getLocalizedMedia } from '../shared/i18n/media/server'

export default async function Page() {
  const media = await getLocalizedMedia()
  const film = media('intro.film')
  const captions = media('intro.captions')
  if (!film) return null

  return (
    <video controls src={film} poster={media('intro.poster')}>
      {captions && <track kind="captions" src={captions} srcLang="de-AT" />}
    </video>
  )
}
```

### Client Component

Render this component under `NextIntlClientProvider`. The client entry reads the provider locale and keeps server imports out of the browser bundle.

```tsx
'use client'

import { useLocalizedMedia } from '../shared/i18n/media/client'

export function DecorativePoster() {
  const media = useLocalizedMedia()
  const poster = media('intro.poster')
  return poster ? <img src={poster} alt="" /> : null
}
```

Use an empty alternative only for decorative images. For meaningful images, translate the alternative text through your existing message catalog.

## Add or update a source

After enabling media, open **Settings → Media** in the live Studio. For example, to add Swedish subtitles to a shared film, enter `intro.captions`, choose **Subtitles**, then select **sv**. Keep the film under its own key. Choose **All languages** for a single shared source.

1. Enter a public path such as `/media/sv/intro.vtt`, paste a public HTTPS URL, or choose or drop one file.
2. Select **Preview changes**. Check the previous and proposed sources. **Review files** shows the manifest diff and byte count for an upload. Nothing is written during preview. Use **Back** to edit the draft.
3. Select **Apply changes**. An existing key keeps its type and shared or localized mode. Updating one language preserves the others. Linking a new source leaves the old file on disk.
4. To reverse the change, open **File history**, select the latest batch and choose **Undo batch**. This restores the original manifest and removes only a file created by that upload. **Redo batch** recreates it. History is session-local. After an interrupted write, reopen File history to review recovery options.

Studio checks the manifest and upload destination again at apply time. A local reference must point to a regular file under `public/` without symlinks, hard links or hidden segments. Studio checks its contents again before linking. If files changed, review a fresh preview. Only the most recent media preview can be applied. Studio never downloads a remote URL to verify it.

### Upload limits

Uploads create new files under `public/media/<locale>/` or `public/media/shared/`. Use simple ASCII filenames such as `intro-2026.vtt`. If a name is taken, choose another name. Studio checks the extension and leading bytes for PNG, JPEG, GIF, WebP, MP4, WebM, MP3, WAV, WebVTT and PDF. These checks do not decode or sanitize the contents. Use trusted files suitable for public distribution.

Each upload is limited to 16 MiB to bound memory used for preview and recovery. For larger videos, put the file in the app’s public directory and link its public path, or use an HTTPS URL. Neither option copies the video into Studio history.

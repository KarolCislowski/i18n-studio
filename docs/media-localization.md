# Media localization

The [Studio media feature](../apps/studio/src/features/media/index.ts) provides internal parsing and lookup for the 1.3 roadmap. The 1.2 package does not load a media manifest. App integration, file management and the Media Library are separate delivery stages.

## Manifest

Plan to store the manifest under `src/shared/i18n/media/manifest.json` for the default layout. Keep it in a child directory because [existing catalog detection](../apps/studio/server/setup/existing.ts) treats every JSON file directly in the catalog directory as a language.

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

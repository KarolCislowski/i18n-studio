---
name: i18n-studio-media
description: Localize images, video, audio, subtitles and documents with the i18n Studio Media Library. Use for resource discovery, market and language variants, accessibility links and fallback checks.
---

# Localize media

Check the app with the installed `dev-i18n-studio skills context` (Studio 1.7+). Verify the helpers before linking uses. For `react-vite`, use the generated client hook `useLocalizedMedia()` under the `use-intl` provider. Expect no server helper. For `next-app` with `next-intl`, preserve client and server boundaries and reserve `getLocalizedMedia()` for async server components. For a null or unknown integration, leave helper generation pending until the runtime is confirmed.

Inspect the configured catalog directory, existing media manifest, generated helpers, locale fallbacks and relevant callers. Preserve unrelated assets and local edits. In live Studio use **Media Library → Discover media** to group occurrences. Confirm which uses belong together. Filenames alone cannot establish language, ownership or accessibility intent.

## Propose the mappings

- Use a flat dotted key per resource in the media subdirectory. Choose either one `shared` source or a nonempty `variants` map keyed by canonical locale. For example, a shared video can reference a separate localized poster and captions.
- Keep descriptions and labels in translation catalogs. Distinguish decorative images from missing descriptions. Verify caption language, transcript and poster references independently. Preserve existing player controls, image dimensions and fallback behavior.
- Use root-relative public paths or public HTTPS URLs. Never include credentials or temporary signed links. Avoid contacting third-party hosts without permission. Flag unavailable assets instead of fabricating translations.

## Check markets when the app uses them

Read `media/markets.json` and the generated helpers before proposing overrides. If the registry is absent, keep the legacy integration intact. Preview `dev-i18n-studio media upgrade` separately when market support is requested. Review the diff and obtain authorization before applying. Preserve customized helpers.

Use registered IDs supplied by the app. Never infer a market from language or currency. Pick `shared` or `variants` independently for each market. Resolve the requested language and its fallback chain within that market first. Allow global fallback only for ordinary keys. Never borrow another market's source.

For example, the following manifest requires the Swedish store and supplies Polish captions there.

```json
{
  "tour.film": {
    "type": "video",
    "marketRequired": true,
    "markets": { "se": { "shared": "/media/se/tour.webm" } },
    "accessibility": { "captions": "tour.captions" }
  },
  "tour.captions": {
    "type": "subtitles",
    "marketRequired": true,
    "markets": { "se": { "variants": { "pl": "/media/se/pl.vtt" } } }
  }
}
```

Check each market and language in **Media Health**. Review global fallback separately from language fallback. Required keys are excluded from global coverage. Confirm that linked captions, posters and transcripts resolve in the same scope as playback. Inspect file findings too, since a resolved path can still be unavailable. Report unregistered overrides and missing matches before proposing changes.

## Review and verify

For a missing library, show the proposed initialization separately. The installed `dev-i18n-studio media init` writes files immediately. Run it only when initialization is authorized and configuration is trusted. Preserve the pre-change file list for recovery.

Review the selected uses, generated code, manifest, uploads and catalog changes before applying. Check for local edits again. Keep a reversible patch for changes outside Studio. Use **File history** for supported Studio batches.

Use **Compare** and **Media Health**. Check exact, shared, inherited and missing sources in representative locales. Test actual rendering, captions and accessible names. Report unresolved remote availability separately. A translation audit alone cannot certify media coverage.

---
name: i18n-studio-media
description: Localize images, video, audio, subtitles and documents with the i18n Studio Media Library. Use for resource discovery, variants, accessibility links and fallback checks.
---

# Localize media

Inspect the configured catalog directory, existing media manifest, generated helpers, locale fallbacks and relevant callers. Preserve unrelated assets and local edits. In live Studio use **Media Library → Discover media** to group occurrences. Confirm which uses belong together. Filenames alone cannot establish language, ownership or accessibility intent.

## Propose the mappings

- Use a flat dotted key per resource in the media subdirectory. Choose either one `shared` source or a nonempty `variants` map keyed by canonical locale. For example, a shared video can reference a separate localized poster and captions.
- Keep descriptions and labels in translation catalogs. Distinguish decorative images from missing descriptions. Verify caption language, transcript and poster references independently. Preserve existing player controls, image dimensions and fallback behavior.
- Use root-relative public paths or public HTTPS URLs. Never include credentials or temporary signed links. Avoid contacting third-party hosts without permission. Flag unavailable assets instead of fabricating translations.

## Review and verify

For a missing library, show the proposed initialization separately. The installed `dev-i18n-studio media init` writes files immediately. Run it only when initialization is authorized and configuration is trusted. Preserve the pre-change file list for recovery.

Review the selected uses, generated code, manifest, uploads and catalog changes before applying. Check for local edits again. Keep a reversible patch for changes outside Studio. Use **File history** for supported Studio batches.

Use **Compare** and **Media Health**. Check exact, shared, inherited and missing sources in representative locales. Test actual rendering, captions and accessible names. Report unresolved remote availability separately. A translation audit alone cannot certify media coverage.

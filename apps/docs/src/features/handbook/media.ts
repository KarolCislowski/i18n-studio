import { screenshots, section, type Article } from './guide'

const shot = screenshots('media')
export const media: Article = {
  path: '/docs/media/library/',
  group: 'Media localization',
  title: 'Manage localized media',
  icon: 'Columns2',
  description:
    'Give an image, video, audio clip, document or subtitle file one key and choose what visitors receive in each language. Media tools start in 1.3. In 1.5, you can show a Swedish store’s film with Polish captions.',
  keywords:
    'Media inspector Link media Media Library Discover media Media Health upload alt text captions transcript poster variants fallback markets store marketRequired upgrade',
  sections: [
    section(
      'start',
      'Enable media in your app',
      'Open Media Library in the sidebar. Choose Discover media even if the manifest is missing. Applying an empty selection initializes the library. You can also run dev-i18n-studio media init once from the configured app directory. If the media folder already exists, check manifest.json and fallbacks.json there before trying again.',
    ),
    section(
      'inspect-media',
      'Inspect media on the page',
      'In Studio 1.6, turn on Inspect and click an image, video or audio player. Try Coffee shop → Duna and click the brewing illustration. Check the source, language and market in the right panel. If several keys use that URL, verify the component before choosing Edit. A fallback opens the file currently in use. Open Media Library to add a separate language variant instead.',
    ),
    section(
      'inspect-parts',
      'Choose what to change',
      'Choose Alternative text or Title to edit a marked translation. Create translation for an unmarked attribute adds catalog text only. Connect it in your component. For video, check the linked poster, captions and transcript. In Compare, click the player in the pane you want to edit. To connect a literal source, choose Link media and review the file and line before applying. CSS backgrounds require manual integration.',
    ),
    section(
      'window',
      'Keep the preview in view',
      'In Studio 1.6, drag the Media Library title to move the window. Drag an edge or corner to resize it. You can interact with the exposed preview. For keyboard control, focus Move window or Resize window and press an arrow key. Hold Shift for one-pixel steps. Double-click the title to maximize or restore. Minimize keeps your draft open until you close the tool or reload Studio. Use Restore Media Library at the bottom right to return. Studio remembers the window position, size and maximized state in this browser when storage is available. Reset window restores the default size and position.',
    ),
    section(
      'dock',
      'Dock Media Library beside the preview',
      'Choose Dock Media Library in the title bar or drag the title to the right edge until Release to dock appears. Switch between Inspector and Media Library with the tabs or the left and right arrow keys. Drag a tab over the other tab to reorder them, or press Ctrl+Shift with a left or right arrow. Detach Media Library restores the floating window. Your draft stays open while you switch tabs or detach. When browser storage is available, Studio remembers the project’s tab order and selection after a reload. Reloading discards unsaved edits.',
    ),
    section(
      'compact',
      'Work in a narrow window',
      'When the library is narrow or shows more than four languages, each asset has a card. The language code appears beside each status. Select a variant to edit it. Use Filter language to focus on one language across all assets. Widening the window keeps your filters and drafts. With enough space and up to four visible languages, Studio shows the columns again.',
    ),
    {
      ...section(
        'upgrade-media',
        'Upgrade a 1.4 media folder',
        'Updating the package keeps your existing helpers. From the app directory, preview the upgrade and inspect the four changes. The plan replaces client.ts, server.ts and resolveMedia.ts and creates an empty markets.json. Substitute the returned revision on the second line only after review. Restart Next.js. The manifest and language fallbacks stay intact. If Studio reports custom or missing helpers, preserve your edits and reconcile them manually.',
      ),
      code: 'dev-i18n-studio media upgrade\ndev-i18n-studio media upgrade --apply REVISION',
    },
    section(
      'markets',
      'Register your stores',
      'Open Settings → Markets. Enter se as the permanent ID and Sweden as the display name. Select Preview changes → Review files, inspect markets.json and apply. Repeat with pl and Poland. These IDs represent stores. A Polish speaker can visit either one. Rename changes only the display name. Before removing a store, remove its overrides in Media Library and check your application for references to the ID.',
    ),
    section(
      'discover',
      'Group existing files',
      'Choose Select suggested groups to match language folders or suffixes such as recipe-sv.png and recipe-pl.png. Check the key and language beside each path. For unrelated filenames, select sources of the same type and choose Group as language variants. The first key becomes the group key. Assign each file a different language. Choose Make selected shared for assets such as a logo. Exclude from discovery hides a source on later scans. Use Restore under Excluded sources to bring it back.',
    ),
    section(
      'review',
      'Choose which components change',
      'Expand the uses of a source. Select the occurrences you want and enable Replace selected JSX references. Choose Review media and check each file before Apply media. Imports, CSS backgrounds and references marked for manual editing still need wiring in your code. Keep the generated helpers and manifest with your app. Use File history → Undo batch to reverse the latest import during this session.',
    ),
    section(
      'library',
      'Read language coverage',
      'Search Media Library for shop.brew. Exact means the language has its own file. From sv means the visitor receives the Swedish fallback. Select From sv to add a file for the chosen language and keep the Swedish original. Filter by a language and Missing to find keys with no usable source. All languages indicates a shared file.',
    ),
    section(
      'edit',
      'Add or replace a file',
      'Choose Add media for a new key or select a cell to update it. Choose the type and language, then drop a file, enter a public path such as /media/pl/espresso.png or paste a public HTTPS URL. Avoid private links and tokens. Select Preview changes and inspect Review files before Apply changes. Replacing a reference leaves the previous file on disk.',
    ),
    section(
      'override',
      'Give a store its own source',
      'Select a key or choose Add media. Set Media market before entering a source. Choose Sweden (se), select All languages and link /media/se/espresso.webm. Save the Swedish clip, then reopen the same key and repeat for Poland. Choose a language instead of All languages to give just that language its own file. Switching a group back to All languages replaces the variants in that group. Review the diff before applying.',
    ),
    section(
      'policy',
      'Decide whether a global file is safe',
      'Use Require a market for this key when store-specific instructions must never fall back to another source. With no market or no matching variant, the app receives undefined. Render a text alternative or hide the player. A new key without a global source requires a market. To allow global fallback, select Global, add a file and clear the checkbox. Studio never searches a different store.',
    ),
    section(
      'access',
      'Describe images and videos',
      'For an informative image, choose Describe with a translation and select an Alternative text key. Check each language. The brewing cards repeat the adjacent recipe, so Decorative image works here. Choose Set in component if the description depends on context. For a shared film, create separate keys for the poster, captions and transcript. Link those keys under Accessibility and render the corresponding resources in your player.',
    ),
    {
      ...section(
        'preview-market',
        'Connect the preview to your app',
        'Pass the store ID to getLocalizedMedia on the server or useLocalizedMedia on the client. The embedded Market selector sends __i18nMarket to your page. The example uses the normal storeMarket outside Studio. In development, Global omits the parameter. Forward the same selection to client components and preserve it on preview links. Keep prices, permissions and saved preferences independent of this preview.',
      ),
      code: "const preview = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN\nconst id = preview ? (await searchParams).__i18nMarket : undefined\nconst market = preview ? (typeof id === 'string' ? id : undefined) : storeMarket\nconst media = await getLocalizedMedia(market)\nconst clip = media('shop.brew.lesson')\nconst captions = media.details('shop.brew.lesson').captions",
    },
    section(
      'stores',
      'Compare two stores in Polish',
      'In the playground, open Coffee shop → Duna. Choose Sweden and Polish. Start Compare, keep Polish in both panes and select Poland on the right. Check that the clips and subtitles change together. For a file-level check, open Media Library → Compare shop.brew.lesson. Set both languages to pl. The two caption paths should end in /se/pl.vtt and /pl/pl.vtt. This comparison reads the manifest directly, even before your app uses the preview parameter.',
    ),
    section(
      'compare',
      'Compare two variants',
      'Choose Compare on a row. Set Left language and Right language and check the paths, labels and crop. A fallback can show the same image on both sides. Local raster previews support files up to 2 MiB. Studio displays remote URLs without contacting their hosts.',
    ),
    section(
      'coverage',
      'Check one market and language',
      'Open Media Health. Set Coverage market to Sweden and Coverage language to pl. Select a count to filter the results. Language fallback identifies another language within the same scope. Global fallback means the market has no matching source and the global file is allowed. Global excludes market-only keys. Missing links identifies players whose linked poster, captions or transcript cannot resolve in the playback scope. Add the missing variant to that scope. Check file availability in the project findings below.',
    ),
    section(
      'recovery',
      'Recover from a blocked change',
      'If Studio asks you to reload, close the report, reload Media Library and review the current files. For an unregistered market, check the ID in Settings and the manifest. Use File history → Undo batch for Studio edits. To reverse a helper upgrade, remove market arguments and overrides first, then preview dev-i18n-studio media undo. For an interrupted upgrade use dev-i18n-studio media recover. Review the plan before repeating the command with --apply REVISION. Later edits can block reversal.',
    ),
    section(
      'health',
      'Check before release',
      'Choose Media Health and filter by key or source. Check missing files and fallback languages. Identical file contents may be intentional. After external edits, use Reload media and Scan again. Open the product in each preview language to test how the component actually renders.',
    ),
  ],
  figure: shot(
    'library',
    'library',
    1140,
    800,
    'Two brewing guides with Swedish and Polish images, followed by a market-specific lesson and captions.',
    'Choose a language to edit its file or Compare to inspect the pair.',
  ),
  additionalFigures: [
    shot(
      'inspect-media',
      'inspector',
      343,
      578,
      'Media inspector showing the Swedish espresso guide and its matching key.',
      'Edit the matching source or link a component to a media key.',
    ),

    shot(
      'dock',
      'docked',
      384,
      938,
      'Media Library selected beside Inspector with the espresso image filtered by key.',
      'Use the arrow beside the close button to detach the library and keep the current filter.',
    ),
    shot(
      'compact',
      'compact',
      404,
      800,
      'Compact Media Library with Swedish and Polish sources for the espresso guide.',
      'Search for one asset and select a language directly on its card.',
    ),
    shot(
      'markets',
      'markets',
      700,
      836,
      'Settings lists Sweden and Poland with permanent IDs, override counts and controls to add a market.',
      'Use a stable ID for each store. You can rename the display label later.',
    ),
    shot(
      'override',
      'override',
      1600,
      1480,
      'The Swedish espresso lesson uses one file for all languages and requires a market.',
      'The source belongs to Sweden. The linked captions have their own variants.',
    ),
    shot(
      'stores',
      'stores',
      890,
      756,
      'Malmö and Warsaw espresso clips side by side, each with a Polish caption path.',
      'Keep the language fixed to isolate differences between stores.',
    ),
    shot(
      'coverage',
      'coverage',
      840,
      656,
      'All four keys resolve in Sweden for Polish speakers. The film is shared and the captions match Polish exactly.',
      'The two global illustrations use Polish files. The lesson and captions come from the Swedish store.',
    ),

    shot(
      'discover',
      'discovery',
      760,
      926,
      'Two selected recipe images from pl and sv folders share the media.recipe key.',
      'Check both language assignments before reviewing the import.',
    ),
    shot(
      'compare',
      'compare',
      890,
      842,
      'Swedish and Polish espresso cards show Bryggtid and Czas parzenia for the same extraction time.',
      'Both paths end in espresso.png. The language folders and labels differ.',
    ),
  ],
}

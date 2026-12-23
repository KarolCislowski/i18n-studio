import { screenshots, section, type Article } from './guide'

const shot = screenshots('media')
export const media: Article = {
  path: '/docs/media/library/',
  group: 'Media localization',
  title: 'Manage localized media',
  icon: 'Columns2',
  description:
    'Give an image, video, audio clip, document or subtitle file one key and choose what visitors receive in each language. This guide covers the development version planned for 1.3. Media tools are unavailable in 1.2.',
  keywords:
    'Media Library Discover media Media Health upload alt text captions transcript poster variants fallback',
  sections: [
    section(
      'start',
      'Enable media in your app',
      'Open Media Library in the sidebar. Choose Discover media even if the manifest is missing. Applying an empty selection initializes the library. You can also run dev-i18n-studio media init once from the configured app directory. If the media folder already exists, check manifest.json and fallbacks.json there before trying again.',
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
      'Read the language columns',
      'Search Media Library for shop.brew. Exact means the language has its own file. From sv means the visitor receives the Swedish fallback. Select that cell to add a dedicated variant while keeping Swedish intact. Filter by a language and Missing to find keys with no usable source. All languages indicates a shared file.',
    ),
    section(
      'edit',
      'Add or replace a file',
      'Choose Add media for a new key or select a cell to update it. Choose the type and language, then drop a file, enter a public path such as /media/pl/espresso.png or paste a public HTTPS URL. Avoid private links and tokens. Select Preview changes and inspect Review files before Apply changes. Replacing a reference leaves the previous file on disk.',
    ),
    section(
      'access',
      'Describe images and videos',
      'For an informative image, choose Describe with a translation and select an Alternative text key. Check each language. The brewing cards repeat the adjacent recipe, so Decorative image works here. Choose Set in component if the description depends on context. For a shared film, create separate keys for the poster, captions and transcript. Link those keys under Accessibility and render the corresponding resources in your player.',
    ),
    section(
      'compare',
      'Compare two variants',
      'Choose Compare on a row. Set Left language and Right language and check the paths, labels and crop. A fallback can show the same image on both sides. Local raster previews support files up to 2 MiB. Studio displays remote URLs without contacting their hosts.',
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
    1040,
    470,
    'Two brewing keys with exact sources in the Swedish and Polish columns.',
    'Choose a cell to edit one language or Compare to inspect the pair.',
  ),
  additionalFigures: [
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
      758,
      'Swedish and Polish espresso cards show Bryggtid and Czas parzenia for the same extraction time.',
      'Both paths end in espresso.png. The language folders and labels differ.',
    ),
  ],
}

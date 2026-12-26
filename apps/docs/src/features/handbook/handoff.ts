import { screenshots, section, type Article } from './guide'
const shot = screenshots('transfer')
export const changes: Article = {
  path: '/docs/translations/changes/',
  title: 'Review changed source text',
  group: 'Translations',
  icon: 'Table2',
  description:
    'Revisit a Polish button when its Swedish source changes from “Betala” to “Betala nu”.',
  sections: [
    section(
      'snapshot',
      'Save the initial source',
      'In Translation table choose Track source changes. Check the first configured language, Swedish in this shop, then choose Save baseline. This records the current source for nonblank translations without a snapshot across the project. Filters do not limit this step. Existing comparisons and review statuses stay intact.',
    ),
    section(
      'compare',
      'Find the changed words',
      'Edit ui.checkout.pay in Swedish to “Betala nu” and save. Reopen the table, choose Polish under Review language and filter by Source changed. Expand Source changed · sv. The added “nu” means “now”. Check whether the Polish action also needs that emphasis.',
    ),
    section(
      'accept',
      'Approve only the intended target',
      'Edit the Polish wording if needed. Select its row and choose Approved under Set status. Review the change and apply. This accepts the current source for Polish. The row leaves the filter. Choosing Needs review keeps the previous comparison. If the source changes again during review, reload before approving.',
    ),
    section(
      'storage',
      'Keep the comparison history',
      'The project stores source snapshots in i18n-studio.metadata.json. A changed, blank or missing source can trigger review. Switching preview languages or inheriting a fallback does not replace the source. Save the baseline again for new imports without snapshots.',
    ),
  ],
  figure: screenshots('translations')(
    'compare',
    'changes',
    1180,
    820,
    'Translation table filtered to one changed Swedish source for Polish review with nu highlighted.',
    'Read the source difference before approving the Polish button. The filter follows the review language.',
  ),
}
export const transfer: Article[] = [
  {
    path: '/docs/transfer/export/',
    group: 'Import and export',
    title: 'Export a translation handoff',
    icon: 'Download',
    description:
      'Send a translator two Polish payment labels and keep the rest of the shop out of the file.',
    sections: [
      section(
        'scope',
        'Set the file boundary',
        'Open Translation table. Choose Polish under Review language, ui under Namespace and then Import & export. Check the language, namespace and key count at the top. Export includes every key in scope even when search or status filters hide rows. Missing entries stay blank and inherited words stay out.',
      ),
      section(
        'files',
        'Compare three sample downloads',
        'Choose Export format and Download. These files contain the same two entries, ui.checkout.pay and ui.common.pay, both translated as “Zapłać”. Keep the distinct keys so the buttons can evolve independently.',
      ),
      section(
        'format',
        'Pick a format for the recipient',
        'JSON preserves the nested structure. CSV uses UTF-8 and the columns key and translation. Quote multiline values and double embedded quotes. Studio escapes formula-like values and leading apostrophes on export. XLSX uses one sheet with two text columns. Avoid formulas and numeric cells.',
      ),
      section(
        'return',
        'Agree on the return file',
        'Ask the translator to keep full key paths and preserve ICU variable names and tags. Send context separately after reviewing it for sensitive information. The files omit notes, glossary entries and review status. Keep a copy of the original workbook if you need other sheets.',
      ),
    ],
    figure: shot(
      'scope',
      'export',
      640,
      706,
      'Import and export dialog for Polish in the ui namespace with two keys and CSV selected.',
      'The scope above Export applies to all three formats. Check it before downloading.',
    ),
  },
  {
    path: '/docs/transfer/import/',
    group: 'Import and export',
    title: 'Import translations',
    icon: 'Table2',
    description: 'Add one new label and decline an unrelated change to a checkout button.',
    sections: [
      {
        ...section(
          'prepare',
          'Prepare a file for Polish',
          'Start in Translation table with Polish and the ui namespace. Choose Import & export. For an empty catalog you can supply nested JSON or dotted keys with string values. Save this example as ui-pl.json. Keep the ui prefix even inside this namespace.',
        ),
        code: '{\n  "ui": {\n    "checkout": { "pay": "Kup teraz" },\n    "new": "Nowy"\n  }\n}',
      },
      section(
        'review',
        'Choose what to update',
        'Choose the file and Review import. Missing only fills blank or absent entries. To see replacements too, go back, clear Missing only and review again. In the shop leave ui.checkout.pay unchecked and ui.new selected. Apply 1 change adds “Nowy” and keeps “Zapłać”. Blank input never deletes an entry.',
      ),
      section(
        'fix',
        'Resolve a blocked import',
        'Fix duplicate keys, namespace conflicts, malformed ICU and mismatched arguments or tags in the file. For example, restore the closing brace in {count} before retrying. Split large files by namespace. Limits are 4 MiB per file, 8 MiB of selected workbook XML and 1 MiB per decoded request.',
      ),
      section(
        'verify',
        'Check or reverse the batch',
        'If a catalog changed after preview, repeat the review against the latest files. After applying, reopen the table and search for ui.new. To reverse the import in this session, open File history, select the applied batch and choose Undo batch.',
      ),
    ],
    figure: shot(
      'review',
      'import',
      640,
      542,
      'Unchecked replacement of Zapłać with Kup teraz beside a checked new Polish entry Nowy.',
      'Two changes are proposed. Only the checked addition will be written.',
    ),
  },
]

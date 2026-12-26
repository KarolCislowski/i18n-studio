import { screenshots, section, type Guide } from './guide'
const shot = screenshots('languages')
const topics: Guide[] = [
  {
    slug: 'add',
    title: 'Add a language',
    icon: 'Languages',
    description: 'Prepare Austrian German for a shop that already supports English and Polish.',
    sections: [
      section(
        'select',
        'Choose the regional variant',
        'Open Settings → Languages → Add language. Search by English name, native name or code. Select Austrian German (de-AT). Check the region before continuing.',
      ),
      section(
        'draft',
        'Choose the starting text',
        'Keep Language status set to Draft. Start with empty catalogs for a blank slate or select Polish under Start from to follow this example. Studio copies the literal messages and marks them Needs review. Adapt the wording and plural forms yourself. Choosing Active instead creates empty catalogs for immediate rollout.',
      ),
      section(
        'review',
        'Check the proposed files',
        'Choose Review changes. Expand the request module, Studio configuration, language catalogs and review metadata. Verify the destination for each shared or feature catalog. If your custom setup offers Plan language, follow its manual instructions. That plan does not write files.',
      ),
      section(
        'preview',
        'Save and restart',
        'Choose Apply changes. Undo changes is available while the affected files remain unchanged. Choose Keep changes to finish. Restart Studio and Next.js, then look for de-AT in Preview language.',
      ),
    ],
    figure: shot(
      'select',
      'add',
      700,
      740,
      'Austrian German selected as a Studio-only draft starting from Polish.',
      'The code selects the destination. Start from selects the source of the initial wording.',
    ),
    additionalFigures: [
      shot(
        'review',
        'plan',
        700,
        740,
        'Review changes showing a new de-AT catalog and metadata alongside two configuration updates.',
        'In this shop the new language file belongs under shared/i18n. Check your own paths before applying.',
      ),
    ],
  },
  {
    slug: 'draft',
    title: 'Preview a draft language',
    icon: 'Columns2',
    description:
      'Check an unpublished shop against English without making it available to visitors.',
    sections: [
      section(
        'switch',
        'Open the copied language',
        'After keeping the changes and restarting both processes, select de-AT in Preview language. Open the storefront. If you copied Polish, seeing “Strona sklepu” at first is expected. Check Settings → Languages for the Draft badge.',
      ),
      section(
        'edit',
        'Translate the home link',
        'Turn on Inspect and click the home link. Confirm that Editing language is de-AT and the destination is de-AT.json. Replace “Strona sklepu” with “Startseite” and save. Leave the sale heading unchanged for comparison.',
      ),
      section(
        'compare',
        'Read both pages together',
        'Turn Inspect off. Choose Compare languages and select English for preview 2. Compare “Startseite” with “Store home”. The heading still reads “Wyprzedaż” on the left. Find copied entries under Needs review before activation. Drafts participate in catalog checks but stay out of public language selection and URL prefixes.',
      ),
    ],
    figure: shot(
      'compare',
      'draft',
      1600,
      1000,
      'Austrian German preview with Startseite and a Polish heading beside the English shop with Store home.',
      'One saved link has changed. The copied sale heading still needs translation even though its field is full.',
    ),
  },
  {
    slug: 'fallbacks',
    title: 'Configure fallback chains',
    icon: 'ListTree',
    description: 'Trace a missing sale heading through Austrian German, Polish and English.',
    sections: [
      section(
        'chain',
        'Choose the lookup order',
        'In Settings → Languages → Fallbacks select English for Polish, then Polish for Austrian German. The example uses these languages to make inherited words easy to recognize. Choose active fallback languages appropriate for your visitors. None ends a chain.',
      ),
      section(
        'cycle',
        'Check for loops',
        'With Polish pointing to English, trying to send English back to Polish would create a cycle. That option is disabled. Choose Review changes, Apply changes and Keep changes. Restart Studio and Next.js.',
      ),
      section(
        'source',
        'Inspect the inherited value',
        'Open a de-AT preview where nav.sale is blank. Inspect “Wyprzedaż”. Preview source shows Fallback from pl and stops at the first nonblank message. If Polish is also blank the lookup continues to English. The requested locale still controls number formatting and plural selection for the inherited message.',
      ),
      section(
        'override',
        'Write an override',
        'Check that Editing file is de-AT.json. Enter “Angebote” and save. For an absent key use Add de-AT translation first. Check Project health after saving. Only a value in the target catalog increases its coverage. A fallback supplies a whole ICU message, never individual missing branches.',
      ),
    ],
    figure: shot(
      'chain',
      'fallbacks',
      700,
      740,
      'Fallback settings with the chain de-AT to Polish to English and no fallback for English.',
      'Read the path under Austrian German from left to right. The first nonblank value wins.',
    ),
    additionalFigures: [
      shot(
        'source',
        'origin',
        384,
        938,
        'Inspector showing a blank de-AT sale translation and the Polish fallback Wyprzedaż.',
        'Preview source identifies the visible text. Editing file identifies where your next save will go.',
      ),
    ],
  },
  {
    slug: 'activate',
    title: 'Check readiness and activate',
    icon: 'Activity',
    description:
      'Decide whether a language is ready when every field has text but none has been approved.',
    sections: [
      section(
        'report',
        'Open the saved report',
        'Save your edits. In Settings → Languages choose Activate beside the draft. The report compares the candidate with the union of keys in the active catalogs and candidate, including feature files. Other drafts and fallback values are excluded.',
      ),
      section(
        'issues',
        'Read the two totals',
        'Expand Needs review. In this example both nav.home and nav.sale have values, yet zero of two are approved. Check the original language under Source issues. A single key can appear under multiple issues, including invalid ICU and mismatched variables or tags.',
      ),
      section(
        'decision',
        'Resolve blockers before rollout',
        'Translation issues are advisory. Choose Back to fix them or decide whether a partial release is appropriate. For standard URL prefixes, route or public asset collisions can block activation. Check custom redirects separately. Browser preference keeps the current URLs.',
      ),
      section(
        'apply',
        'Verify visitor access',
        'Check the files and choose Apply changes. If saved catalogs, reviews or routes changed, refresh the plan and inspect it again. Keep the changes and restart both processes. Check normal language selection outside Studio before deployment.',
      ),
    ],
    figure: shot(
      'issues',
      'activate',
      650,
      351,
      'Activation readiness with two translated messages, zero approvals and two expanded review entries.',
      'Copied words count toward coverage immediately. Approval requires a separate review.',
    ),
  },
  {
    slug: 'archive',
    title: 'Archive and reactivate',
    icon: 'Languages',
    description: 'Pause a language while retaining translations and review history.',
    sections: [
      section(
        'prepare',
        'Check dependencies',
        'In Settings → Languages choose a nondefault language. Change the default first if needed. Remove incoming fallback links and record the outgoing one because archiving clears it. Review public links, redirects and bookmarks for routed languages.',
      ),
      section(
        'archive',
        'Review the archive plan',
        'Choose Archive beside Austrian German. Confirm that the proposed changes retain its catalogs. Apply, keep and restart Studio and Next.js. Verify that de-AT is absent from Preview language and visitor selection. Check previously published URLs separately.',
      ),
      section(
        'restore',
        'Bring the language back',
        'Find the Archived row and choose Reactivate. Review readiness and the proposed files. Apply, keep and restart. Reactivation makes the language active. Verify the retained translations and revisit any fallback rules before rollout.',
      ),
    ],
    figure: shot(
      'archive',
      'archive-plan',
      700,
      740,
      'Archive plan updates the generated request and Studio configuration while retaining the language files.',
      'The shop will stop offering Austrian German. Its translation files stay on disk.',
    ),
    additionalFigures: [
      shot(
        'restore',
        'archive',
        700,
        740,
        'Austrian German listed as Archived with saved catalogs and a Reactivate button.',
        'Reactivate opens the readiness review for the saved language.',
      ),
    ],
  },
]
export const languages = topics.map(({ slug, ...content }) => ({
  ...content,
  ...(slug === 'add' ? { keywords: 'draft locale Settings Languages' } : {}),
  path: '/docs/languages/' + slug + '/',
  group: 'Language management',
}))

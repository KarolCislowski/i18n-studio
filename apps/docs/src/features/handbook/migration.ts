import { screenshots, section, type Guide } from './guide'
const shot = screenshots('migration')
const wizard = screenshots('setup')

const topics: Guide[] = [
  {
    slug: 'scan',
    title: 'Scan and rescan source files',
    icon: 'ListTree',
    description: 'Find text across routes before you have a single translation key.',
    sections: [
      {
        ...section(
          'start',
          'Start with the application directory',
          'With TypeScript installed, run the command below and choose Scan project text on the first screen. This optional scan reads JavaScript and TypeScript sources without running them. Use Cancel scan to stop a long search.',
        ),
        code: 'dev-i18n-studio init',
      },
      section(
        'scope',
        'Check what the count means',
        'Filter by text, file or category. In the lamp shop, “Add to cart” has three source locations. Open each result to see its role. A placeholder, a validation error and a button can need different wording. Inspect the source behind any {…} expression.',
      ),
      {
        ...section(
          'ignore',
          'Skip generated directories',
          'Place .i18n-studioignore beside the app’s package.json. Use one exact, case-sensitive relative directory per line with forward slashes. Wildcards, absolute paths and parent segments stop the scan.',
        ),
        code: 'src/features/archive/\nsrc/shared/api/generated/',
      },
      section(
        'retry',
        'Run the scan again',
        'Partial results leave gaps. Check skipped entries and ignored folders before drawing conclusions about duplicates. Fix invalid rules or review skipped files manually. Choose Scan project text again after edits. Studio reuses unchanged files in the same session and drops obsolete paths.',
      ),
    ],
    figure: wizard(
      'scope',
      'scan',
      651,
      758,
      'Three Add to cart matches in the lamp shop source scan.',
      'The filter narrows the list to one phrase. Open each location before deciding which labels belong together.',
    ),
  },
  {
    slug: 'detect',
    title: 'Find hardcoded text',
    icon: 'MousePointer2',
    description: 'Trace the words on a page to the component that renders them.',
    sections: [
      section(
        'find',
        'Find a label',
        'Project health → Hardcoded text covers the scanned project. Missing translations counts gaps in known keys. A project with empty catalogs can have hundreds of hardcoded labels and zero missing keys. Open Checkout and turn on Inspect to see the visible candidates.',
      ),
      section(
        'replace',
        'Check the component',
        'Click the dashed outline around “Free shipping” or select its row under Hardcoded text. Check the file and line in Add key. A component that forwards the inspection attributes can be traced directly. Multiple renders of one source location share a row.',
      ),
      section(
        'source-preview',
        'Check the source before replacing text',
        'In Studio 1.2, choose View source in Add key. Studio checks the JSX or TSX file against the inspected revision and highlights the selected line. For a traced label you can also see its definition. Open in VS Code uses the local file handler. When working over SSH, use the displayed project path and line in your remote editor. If the file changed, inspect the label again.',
      ),
      section(
        'rendered',
        'Follow a dotted underline',
        'For bare text or a custom heading that drops the attributes, select the words under Rendered text and choose Find in project. Compare file paths and nearby code even for a single match. The text may come from an API. Use fictional data while inspecting.',
      ),
      section(
        'recover',
        'Recover a missing source location',
        'If a shared component is outside the scan, open Shared packages in Add key. Check the package, save the selection and run Find in project again. Review the matching code and expressions before choosing Use source. Studio carries over the proposed key. Cancel the match to return to the original draft. Restart Studio and Next.js to refresh live inspection after changing packages.',
      ),
      section(
        'catalog',
        'Save only the translation',
        'If you cannot verify the source, clear Replace text in component when available. Enter the key and translations and choose Create. The page will keep displaying the literal until you connect it to the key.',
      ),
    ],
    additionalFigures: [
      shot(
        'source-preview',
        'source-preview',
        560,
        924,
        'Component source showing the Free shipping label in Checkout.',
        'Verify the location before replacing the label. View source leaves the component unchanged.',
      ),
    ],
    figure: shot(
      'replace',
      'detect',
      560,
      692,
      'Add key opened from Free shipping with the checkout source line and a suggested key.',
      'Check the location above the key field. A suggested name is editable before saving.',
    ),
  },
  {
    slug: 'replace',
    title: 'Replace text in a component',
    icon: 'MousePointer2',
    description: 'Check a JSX replacement alongside its Swedish and Polish translations.',
    sections: [
      section(
        'choose',
        'Create or reuse a key',
        'Inspect “Free shipping”. Enter views.checkout.shipping, “Fri frakt” in Swedish and “Darmowa dostawa” in Polish. Leave Replace text in component selected. For an existing key, check the read-only translations and fill any gaps. Use existing key connects an already translated message.',
      ),
      section(
        'preview',
        'Review all three files',
        'Choose Preview changes. Look for the translator call in the component and the two new catalog entries. With a matching translator and a simple literal, Create & replace can also write directly. New translator imports and argument bindings require review.',
      ),
      section(
        'translator',
        'Check where the translator comes from',
        'A translator scoped to views.checkout can call t(“shipping”). For a supported component without a translator, check the proposed useTranslations() hook in a synchronous component or await getTranslations() in an async server component. Verify next-intl is configured. If several bindings could match, resolve the scope in code first.',
      ),
      section(
        'save',
        'Verify the result',
        'Choose Apply changes and switch the preview language. If a component or catalog changed since review, reopen the label, scan again and compare the latest files. Keep intervening edits intact.',
      ),
    ],
    figure: shot(
      'preview',
      'replace',
      540,
      614,
      'Review files with a small JSX element and two translations for views.checkout.shipping.',
      'The component now reads the same key that appears in both language files. A catalog-only preview would leave the literal in place.',
    ),
  },
  {
    slug: 'exclude',
    title: 'Exclude and restore labels',
    icon: 'Languages',
    description: 'Keep an intentional literal such as a brand name out of translation suggestions.',
    sections: [
      section(
        'hide',
        'Exclude one occurrence',
        'Inspect the brand name and choose Exclude from translation. You can try this on “Free shipping” in Checkout and undo it below. The outline disappears across languages. Other source locations with identical text remain eligible.',
      ),
      section(
        'restore',
        'Bring the suggestion back',
        'Reload, turn on Inspect and expand Excluded under Hardcoded text. Use the restore arrow next to the correct file and line. The dashed outline should return. In the setup scan use Show excluded and Restore.',
      ),
      {
        ...section(
          'team',
          'Choose how to share the decision',
          'Commit i18n-studio.metadata.json to share exclusions. Moving a file or changing the literal can invalidate its ID. To express the intent directly in markup, use a local translate="no" subtree. Studio treats this attribute on the document root as a browser preference and continues inspecting the page.',
        ),
        code: '<span translate="no">Fika</span>',
      },
    ],
    figure: shot(
      'restore',
      'exclude',
      261,
      156,
      'Excluded Free shipping entry with its restore arrow and source location.',
      'The arrow restores just this occurrence. The text stays in the component throughout.',
    ),
  },
  {
    slug: 'repeated',
    title: 'Link repeated text',
    icon: 'ListTree',
    description: 'Use one translation for two product buttons and leave a cart label independent.',
    sections: [
      section(
        'find',
        'Compare occurrences',
        'In the lamp shop wizard, open Review repeated text and choose “Add to cart”. In live Studio open Find repeated text. Compare roles, components and nearby source. Show in current view can locate a visible match. A loop rendering ten products can still represent one source edit.',
      ),
      section(
        'select',
        'Choose the two buttons',
        'Choose Select Button (2) and leave the cart label unchecked. Check the total after filtering or changing pages because hidden selections count too. Use English as the original language, enter actions.add as the shared key and supply “Dodaj do koszyka” for Polish.',
      ),
      section(
        'apply',
        'Review the selection',
        'Choose Review 2 occurrences. Verify the two component locations and both language entries. If the cart label appears in the changes, go back and uncheck it. Choose Apply 2 replacements only when the list is right. Future edits to actions.add will reach both buttons.',
      ),
    ],
    figure: wizard(
      'select',
      'repeated',
      651,
      792,
      'Two button occurrences selected for actions.add while a third Add to cart label stays unchecked.',
      'Two of three occurrences share the action. The third can keep its own wording.',
    ),
  },
  {
    slug: 'bindings',
    title: 'Bind component arguments',
    icon: 'Terminal',
    description: 'Keep a live count in JSX while translators test different numbers.',
    sections: [
      {
        ...section(
          'source',
          'Identify the value',
          'Inspect the job count and check Source expression for count under Component arguments. Select the expression that supplies the quantity. If asked to confirm the type, check the implementation first. A formatted string cannot reliably select a plural form.',
        ),
        code: '<small>{statistics.jobs.total} jobs</small>',
      },
      section(
        'forms',
        'Try a different count',
        'Enter views.checkout.jobCount. Change Preview count to 37 and use Insert number in the default form. Start with “# jobb” in Swedish. For Polish add language-specific forms before shipping. The default alone is enough to check the binding.',
      ),
      section(
        'diff',
        'Verify the argument',
        'Choose Preview changes. The call should pass statistics.jobs.total as count. The catalogs should contain a plural and a number token. If you see the sample number hardcoded in either place, go back. After applying, test changing the actual app data.',
      ),
    ],
    figure: shot(
      'diff',
      'bindings',
      540,
      672,
      'Checkout replacement passes statistics.jobs.total to a plural with a default form in each language.',
      'The preview used 37. The application still reads statistics.jobs.total on every render.',
    ),
  },
  {
    slug: 'labels',
    title: 'Trace local and conditional labels',
    icon: 'ListTree',
    description: 'Follow “25 000 jobs” from a custom heading back to a formatted count.',
    sections: [
      {
        ...section(
          'trace',
          'Find the local constant',
          'Select “25 000 jobs” in Rendered text, choose Find in project and then Use source beside the matching file. Compare the declaration line and reference count. The numeric value is inside the formatter.',
        ),
        code: 'const jobCountLabel = `${formatJobCount(getHeroJobCount(jobFilters))} jobs`\nreturn <CampaignHeadline>{jobCountLabel}</CampaignHeadline>',
      },
      section(
        'scope',
        'Decide which references should change',
        'For a shared constant, keep Only this JSX usage to leave other consumers alone. Choose the definition to change all references after checking each one. With a single reference Studio can update the definition and keep the JSX intact.',
      ),
      section(
        'format',
        'Preserve the display format',
        'Confirm that getHeroJobCount returns a number. Choose Keep formatJobCount and insert # in each form that displays it. Review the generated {formattedCount} and the numeric count that chooses the branch. Use locale formatting keeps # instead. The editor previews locale formatting without executing the app formatter.',
      ),
      section(
        'branches',
        'Check hidden alternatives',
        'For a local array, verify the field path such as links[1].label. For a conditional such as busy ? “Saving” : “Save”, choose Other branch to review the inactive label. Give each branch its own key. Trace memoized or imported definitions manually.',
      ),
    ],
    figure: shot(
      'scope',
      'labels',
      760,
      1516,
      'Two references to jobCountLabel with one JSX usage selected and the original formatter retained.',
      'Check scope before editing the forms. Both places read the constant, but only one has been selected for replacement.',
    ),
  },
  {
    slug: 'usage',
    title: 'Find key usages',
    icon: 'ListTree',
    description: 'Check who reads a translation, including components outside the current preview.',
    sections: [
      section(
        'filter',
        'Search across files',
        'Open Key usage and filter by actions.start, a component name or a file path. Use Show results to narrow the list. Follow the file, line and column to verify each direct call. Scan again after edits.',
      ),
      section(
        'dynamic',
        'Account for computed keys',
        'Studio can follow literal keys on recognized translators, including rich and raw calls. A call such as t(status) inside orders may reach any orders key. Inspect Dynamic references and Needs review to find uncertain consumers.',
      ),
      section(
        'limits',
        'Check the scan boundaries',
        'Missing translations identifies gaps per language. Possibly unused means the scan found no call. Check skipped files, ignored directories, custom wrappers and external packages before deleting a message.',
      ),
    ],
    figure: shot(
      'filter',
      'usage',
      720,
      448,
      'Key usage filtered to actions.start with one direct reference in ContactForm.',
      'The contact form appears in the results even though Checkout is open in the preview.',
    ),
  },
  {
    slug: 'move',
    title: 'Rename, move or delete keys',
    icon: 'ListTree',
    description: 'Move actions.start into checkout and verify the source calls before applying.',
    sections: [
      section(
        'manage',
        'Prepare the change',
        'Save drafts and create a version control checkpoint. Open Key usage, filter by actions.start and choose Manage. Enter checkout.begin in New key to move across namespaces. Enter actions.begin for a rename within the same namespace.',
      ),
      section(
        'review',
        'Check the affected calls',
        'Choose Review move. Verify the destination, translations and every changed file. Moving outside a translator’s namespace can require qualifying its other calls. Apply move carries context and review status along. Missing values stay missing.',
      ),
      section(
        'delete',
        'Decide whether deletion is safe',
        'Review deletion is disabled for actions.start while ContactForm uses it. Check dynamic references and skipped files too. For a verified unused key, review each locale before choosing Delete key. This removes its translations, context and reviews. Recheck the affected screens afterwards.',
      ),
    ],
    figure: shot(
      'review',
      'move',
      720,
      662,
      'Move review showing checkout.begin, two language values and a changed ContactForm reference.',
      'Check the new full key and the source replacement together before choosing Apply move.',
    ),
  },
  {
    slug: 'merge',
    title: 'Merge keys',
    icon: 'Languages',
    description: 'Combine two existing keys while keeping the best wording in each language.',
    sections: [
      section(
        'target',
        'Pick the key to keep',
        'Save drafts and make a checkpoint. In Key usage choose Manage for actions.send, the key to remove. Choose Merge into existing key, enter actions.submit in Destination key and choose Compare keys.',
      ),
      section(
        'compare',
        'Resolve differences by language',
        'Keep “Skicka” from actions.send for Swedish and “Prześlij” from actions.submit for Polish. Equal values and translations available on just one side carry over automatically. If the guidance differs, choose the context to retain.',
      ),
      section(
        'apply',
        'Check both audiences',
        'Choose Review merge and read the destination usages as well as the redirected calls. Back to editing preserves your choices. Apply merge removes actions.send. In this example all sixteen calls now use actions.submit, including the original submit button.',
      ),
    ],
    figure: shot(
      'compare',
      'merge',
      720,
      838,
      'Merge comparison selecting Skicka from the source and Prześlij from the destination.',
      'Both languages will share one key even though their chosen translations came from different sides.',
    ),
  },
  {
    slug: 'split',
    title: 'Split selected references',
    icon: 'ListTree',
    description: 'Give three of fifteen send buttons a separate translation for confirmation.',
    sections: [
      section(
        'new',
        'Start from the original key',
        'Start with the original fifteen actions.send calls before any merge. Save drafts and make a checkpoint. In Key usage choose Manage, then Split key. Enter actions.confirm in New key.',
      ),
      section(
        'select',
        'Select three calls across pages',
        'Check the second and eleventh calls in ContactForm, then choose Next usages and check the last call. Confirm 3 of 15 selected. Filters and page changes keep earlier selections. Leave at least one call on actions.send.',
      ),
      section(
        'review',
        'Verify the remaining twelve',
        'Choose Review split and check all three replacements. Apply split copies the translations to actions.confirm. Edit the new wording independently, then scan again. Expect three calls to actions.confirm and twelve to actions.send. Use File history to undo the recent batch in this session if needed.',
      ),
    ],
    figure: shot(
      'select',
      'split',
      720,
      704,
      'Second page of ContactForm usages showing three of fifteen selected for actions.confirm.',
      'One checked row is visible here. The selection count also includes the two rows on the previous page.',
    ),
  },
]
export const migration = topics.map(({ slug, ...content }) => ({
  ...content,
  path: '/docs/migration/' + slug + '/',
  group: 'Migration',
}))

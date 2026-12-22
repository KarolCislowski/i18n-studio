import { screenshots, section, type Article } from './guide'
const shot = screenshots('quality')
export const quality: Article[] = [
  {
    path: '/docs/quality/health/',
    group: 'Quality assurance',
    title: 'Project health',
    icon: 'Activity',
    description: 'Separate missing catalog values from text that still lives in source files.',
    sections: [
      section(
        'coverage',
        'Review coverage',
        'Open Project health in the sidebar. Each card counts nonblank saved values across catalog keys and direct code references in live Studio. A dash means there are no keys to measure. Complete coverage can still include invalid messages. The standalone catalog editor checks only its connected catalogs.',
      ),
      section(
        'issues',
        'Open a finding',
        'Choose Missing for the affected language. Filter by key and choose Add for an absent entry or Edit for a blank one. Check ICU errors for broken syntax and Variables & tags for differences against the first valid nonblank translation in configured order. One key can have several differences.',
      ),
      section(
        'migration',
        'Check migration progress',
        'Under Project sources, open Hardcoded text for literals and Repeated phrases for groups. Excluded text lets you revisit earlier decisions. Before deleting a Possibly unused key, check dynamic lookups and consumers outside the scanned files. The example has full language coverage and still has hardcoded labels.',
      ),
      section(
        'report',
        'Copy a diagnostic report',
        'In Studio 1.2, expand Diagnostic report after the scan finishes or fails. Review the JSON before choosing Copy report. It contains Studio and Node.js versions, editor mode, scan status and aggregate counts when available. A partial scan may have skipped entries or reached a limit. The catalog editor reports “not run” for the source scan. A failed scan omits counts and error details. Scan again clears the previous preview.',
      ),
      section(
        'sharing',
        'Share only what you review',
        'The preview and copy actions run locally. The report excludes paths, URLs, source code, translation keys and values. Counts can reveal project size. If clipboard access is blocked, copy the selected text with Ctrl+C or ⌘C. Paste it into a support request only if you want to share it.',
      ),
      section(
        'refresh',
        'Confirm saved changes',
        'Reopen Project health after a fix and choose Scan again after external edits. Check skipped files and entries before treating the report as complete. Closing the dialog cancels an active scan.',
      ),
    ],
    additionalFigures: [
      shot(
        'report',
        'report',
        770,
        428,
        'Diagnostic report preview with versions, mode and aggregate scan counts.',
        'Review these values before copying. The report stays local until you share it.',
      ),
    ],
    figure: shot(
      'coverage',
      'health',
      820,
      820,
      'Project health with full Swedish and Polish catalogs and hardcoded source occurrences remaining.',
      'Read the language cards and source counts separately. A full catalog can coexist with untranslated text.',
    ),
  },
  {
    path: '/docs/quality/migration/',
    group: 'Quality assurance',
    title: 'Track source migration',
    icon: 'Activity',
    description:
      'Find the next component to migrate and understand when a percentage would be misleading.',
    sections: [
      section(
        'project',
        'Count source occurrences',
        'Open Project health → Migration progress. Entire project covers the app and enabled shared packages. Six direct calls and four active literals give 60% linked even if all calls share a key. Missing translations still count as linked. Dynamic references, ignored paths and excluded labels stay out.',
      ),
      section(
        'scope',
        'Narrow the search',
        'Choose a single project under Workspaces. App Router pages groups page files by route, keeping segments like [id]. Imported features, layouts and shared components remain in their workspace totals.',
      ),
      section(
        'current',
        'Explain a missing percentage',
        'Current preview counts distinct visible keys and matched source occurrences. Those units cannot be combined into a reliable percentage. Unverified text stays in Rendered text. Partial scans and scopes with no active occurrences also hide the percentage.',
      ),
      section(
        'next',
        'Choose the next edit',
        'Choose Continue migration to see ready occurrences, then Translate. Check Needs manual review for unsupported expressions. Use Excluded occurrences to restore an ignored label. Scan again after changing files.',
      ),
    ],
    figure: shot(
      'current',
      'migration',
      770,
      197,
      'Current preview showing eleven visible keys and one remaining source occurrence.',
      'The one remaining occurrence can be opened from Continue migration. It is not a twelfth key.',
    ),
  },
  {
    path: '/docs/quality/diagnostics/',
    group: 'Quality assurance',
    title: 'Fix translation diagnostics',
    icon: 'Activity',
    description:
      'Restore a missing currency argument in Polish while keeping Swedish Checkout open.',
    sections: [
      section(
        'find',
        'Find the affected language',
        'Open Diagnostics in the translation sidebar. Clear the key search if the list looks empty. Select views.checkout.price in Polish. The reference message uses amount and currency but the Polish message contains only the number.',
      ),
      {
        ...section(
          'repair',
          'Restore the argument',
          'Check that the inspector points to pl.json. Move to the end of {amount, number}, insert a space and choose the currency insertion button. For an ICU error, repair the syntax before comparing variables. For a missing language entry use Add.',
        ),
        code: '{amount, number} {currency}',
      },
      section(
        'verify',
        'Confirm the issue disappeared',
        'Save changes and clear any search filter. In this example Diagnostics returns to No issues found. Reopen Project health and scan again. The Swedish preview can still show 99 SEK while you edit Polish.',
      ),
    ],
    figure: shot(
      'find',
      'diagnostics',
      261,
      85,
      'Polish checkout price flagged for the missing currency variable compared with Swedish.',
      'The diagnostic names the missing argument and the language used for comparison.',
    ),
    additionalFigures: [
      shot(
        'verify',
        'fixed',
        261,
        22,
        'Diagnostics showing No issues found after the Polish price was saved.',
        'With the search cleared, the repaired message leaves the list.',
      ),
    ],
  },
  {
    path: '/docs/quality/pseudo/',
    group: 'Quality assurance',
    title: 'Stress-test the layout',
    icon: 'PanelsTopLeft',
    description:
      'Simulate longer labels and right-to-left layouts before commissioning a translation.',
    sections: [
      section(
        'accent',
        'Spot untranslated words',
        'Open Checkout in a supported embedded preview. Choose Accented from Original text in the toolbar. “Din varukorg” becomes “Ďïñ ṽåŕüķøŕğ”. Hardcoded words stay unchanged. Compare them with intentional brand names and app data.',
      ),
      section(
        'expand',
        'Find clipping',
        'Choose Longer text. Each translated word grows by about half. Try a narrow viewport and check the heading, price row, placeholder and both payment buttons for wrapping or overlap. ICU arguments and tags remain intact.',
      ),
      section(
        'keys',
        'Locate the source of a label',
        'Show keys reveals views.checkout.title in place of the heading. Mark missing shows paths such as ⟦ui.common.pay⟧ for blank or absent values in the active language when the key is known to the supplied catalogs.',
      ),
      section(
        'rtl',
        'Check direction and reset',
        'Choose Right to left. Inspect alignment and mixed-direction prices. This changes container direction while retaining Swedish. Verify actual translations separately. Choose Original text to finish. Switching modes reloads the route and can reset local app state. The inspector keeps its draft and the catalogs stay unchanged.',
      ),
    ],
    figure: shot(
      'expand',
      'expand',
      512,
      609,
      'Checkout with padded Swedish labels and an unchanged Free shipping literal.',
      'Check the two payment buttons and the price row after the translated labels grow.',
    ),
    additionalFigures: [
      shot(
        'rtl',
        'rtl',
        512,
        609,
        'Right-aligned Swedish checkout with the price on the opposite side of the product row.',
        'Compare the alignment of the heading, input and currency with the longer-text example.',
      ),
    ],
  },
  {
    path: '/docs/quality/ci/',
    group: 'Quality assurance',
    title: 'Adopt a CI baseline',
    icon: 'Terminal',
    description: 'Allow known findings while failing a build when a new one appears.',
    sections: [
      {
        ...section(
          'capture',
          'Record a reviewed starting point',
          'In a configured Yarn app, run check and review existing findings. For this exercise the only finding is a hardcoded paragraph in Panel.tsx. Capture the baseline once, inspect the file and commit it alongside the project. The command refuses to overwrite a file and requires a complete scan.',
        ),
        code: 'yarn dev-i18n-studio check --write-baseline i18n-baseline.json\n# Saved baseline with 1 issue.',
      },
      {
        ...section(
          'run',
          'Check each change',
          'Install development dependencies in CI and run the comparison below. Exit 0 means no new findings. Version 1 stores sorted fingerprints. A hardcoded label is identified by its file, component, kind, role and text. Moving it a few lines within the same component preserves its identity.',
        ),
        code: 'yarn dev-i18n-studio check --baseline i18n-baseline.json\n# 0 new · 1 known',
      },
      {
        ...section(
          'fail',
          'Reproduce a regression',
          'Start with the first line in Panel.tsx. Change the words as shown and repeat the comparison. The total is still one, but the new text produces a different fingerprint. The command exits with 1. An unreadable or invalid baseline or an incomplete scan exits with 2.',
        ),
        code: '-const panel = <p>Review order</p>\n+const panel = <p>Another action</p>\n\nPanel.tsx:1:18 hardcoded JSX "Another action"\n1 new · 0 known',
      },
      {
        ...section(
          'refresh',
          'Review reports and retire old findings',
          'After fixing a finding, capture a separate file and review the fingerprint diff before replacing the old baseline. Otherwise a resolved issue can return unnoticed. Keep automatic refresh out of CI. Review the JSON report for source paths, text and project details before sharing it.',
        ),
        code: 'yarn dev-i18n-studio report --format json > i18n-report.json\nyarn dev-i18n-studio check --write-baseline i18n-baseline-next.json\ngit diff --no-index i18n-baseline.json i18n-baseline-next.json',
      },
    ],
  },
]

import { screenshots, section, type Article } from './guide'
const shot = screenshots('troubleshooting')
export const troubleshooting: Article[] = [
  {
    path: '/docs/troubleshooting/setup/',
    group: 'Troubleshooting',
    title: 'Why is Apply unavailable?',
    icon: 'Activity',
    description:
      'Use the heading and file actions to distinguish a dependency check, a recovery decision and a manual integration.',
    sections: [
      {
        ...section(
          'dependency',
          'Runtime dependency says Add',
          'Check the app’s package.json. In a Yarn workspace run yarn add next-intl@^4 inside the Next.js app and review the shared lockfile. Choose Check dependencies again. This refreshes the declaration. Verify installation separately. The Yarn 4.18 floor for automatic Yarn 4 installs does not prevent manual installation.',
        ),
        related: '/docs/setup/dependencies/',
      },
      {
        ...section(
          'previous',
          'Previous setup found after a reset',
          'Setup records live outside the Git branch. Reopen init under the same account on the original machine. Run checks again and compare the files with Git. Undo changes can restore unchanged setup files. If later edits block undo, preserve them and reconcile the differences before deciding whether to keep the current files. Keep changes releases the setup undo copy after confirmation.',
        ),
        related: '/docs/setup/recovery/',
      },
      section(
        'fresh',
        'Project files already restored',
        'If the wizard verifies that the original files are back, choose Start fresh. If it detects existing integration files instead, check the plugin, request module and generated catalogs. Do not delete the recovery directory to clear a warning.',
      ),
      section(
        'manual',
        'Manual integration needed',
        'Expand rows marked Review. A custom plugin wrapper or provider tree can need a manual merge even when next-intl is installed. Download the file preview. If Create new files only is offered, it leaves existing files untouched. A plan download alone writes nothing into the project.',
      ),
      {
        ...section(
          'finish',
          'Finish the integration',
          'Follow the generated steps for your actual request module path. Wrap the final Next.js configuration, preserving existing plugins. Add the provider around children in the existing layout and use the resolved locale for html lang. Restart Next.js and verify a translated route. File checks alone cannot confirm the running app.',
        ),
        related: '/docs/integrations/next/',
      },
    ],
    figure: screenshots('setup')(
      'dependency',
      'dependency',
      651,
      655,
      'Runtime dependency review showing the package manager and proposed next-intl dependency.',
      'Resolve the app dependency first, then refresh the review to see any remaining file conflicts.',
    ),
    additionalFigures: [
      shot(
        'previous',
        'previous',
        741,
        1181,
        'Previous setup found with integration checks, a dependency warning and the undo and keep actions.',
        'Review the recovery record before starting another installation. A Git reset can leave this record intact.',
      ),
      shot(
        'manual',
        'merge',
        651,
        1165,
        'Manual integration needed for a custom Next.js config and root layout with new catalog files proposed.',
        'Review identifies an existing file you must merge. Create identifies a proposed new file.',
      ),
      shot(
        'finish',
        'finish',
        741,
        1433,
        'Finish the integration panel with generated plugin and layout instructions after creating new files.',
        'After partial setup the wizard keeps the manual steps available when you return.',
      ),
    ],
  },
  {
    path: '/docs/troubleshooting/connection/',
    group: 'Troubleshooting',
    title: 'Why is the preview disconnected?',
    icon: 'Activity',
    description: 'Check the editor, application frame and file API separately.',
    sections: [
      section(
        'server',
        'The browser reports connection refused',
        'Check that the terminal process is still running. A wizard started without --port can print a different address each time. Open the latest URL. If a port is occupied, choose a free one and update the app command and Studio configuration consistently.',
      ),
      {
        ...section(
          'frame',
          'Studio opens but the frame is empty',
          'Open the configured appOrigin directly and check the Next.js terminal for build errors. Match the hostname and port exactly. A live editor on localhost and an app opened through 127.0.0.1 can disagree about the origin. Over SSH check both forwards, even if the wizard worked.',
        ),
        related: '/docs/integrations/ssh/',
      },
      section(
        'bridge',
        'The app renders without Connected',
        'Use the Studio launcher instead of starting Next.js alone. Open Studio at the top level and check that one development Inspection component receives the origin, locale and catalogs. Restart both processes after changing configuration or workspace scope.',
      ),
      {
        ...section(
          'retry',
          'Catalog API unavailable',
          'If you see a key and its values but cannot open the editable file, check that the Studio backend is serving this editor. Start the configured dev:i18n script from the app directory. Reopen the printed address if it changed. Choose Retry and verify the language and filename before saving.',
        ),
        related: '/docs/integrations/next/',
      },
    ],
    figure: shot(
      'retry',
      'connection',
      384,
      938,
      'Inspector showing catalog values and a Catalog API unavailable error with a Retry button.',
      'The preview supplied the labels. The inspector still needs the file API to load the editable translation.',
    ),
  },
  {
    path: '/docs/troubleshooting/translator/',
    group: 'Troubleshooting',
    title: 'Why is replacement unavailable?',
    icon: 'Terminal',
    description:
      'Check the source location, translator scope and required arguments before changing a component.',
    sections: [
      section(
        'location',
        'Check whether Studio found the source',
        'Look for a file and line under Add key. For an unmarked label use Find in project and verify the intended occurrence first. If you see only catalog entries in the preview, saving those entries leaves the component unchanged.',
      ),
      section(
        'namespace',
        'No translator matches this key',
        'The example component has a translator scoped to ui.common. It can call t(“payNow”) for ui.common.payNow. The proposed actions.payNow falls outside that namespace. Use the suggested key only if the message belongs there. Otherwise add the intended translator in code. If several bindings match, select one manually.',
      ),
      {
        ...section(
          'first',
          'This component needs a translator',
          'For a supported synchronous component without a translator, review the new useTranslations import, binding and call. In an async Server Component expect getTranslations from next-intl/server and an awaited call. Check the provider or server setup before applying. The first insertion requires preview.',
        ),
        code: '// Synchronous component\nconst t = useTranslations()\n\n// Separate async Server Component\nconst t = await getTranslations()',
      },
      {
        ...section(
          'manual',
          'Keep the edit manual when necessary',
          'For a dynamic namespace, nested callback or uncertain argument type, inspect the source before proceeding. Clear Replace text in component to save a catalog entry only. Connect the key and its arguments manually, then verify the rendered result in two languages.',
        ),
        related: '/docs/migration/replace/',
      },
    ],
    figure: shot(
      'namespace',
      'translator',
      560,
      736,
      'Add key reports a namespace mismatch for actions.payNow and suggests ui.common.payNow.',
      'The suggested key uses the existing namespace. Check the intended meaning before accepting it.',
    ),
    additionalFigures: [
      shot(
        'first',
        'insert',
        540,
        612,
        'Review files shows a proposed useTranslations import, binding and Pay now replacement.',
        'With no translator in scope, Studio proposes the first binding for this client component.',
      ),
    ],
  },
  {
    path: '/docs/troubleshooting/faq/',
    group: 'Troubleshooting',
    title: 'Why is a visible label missing?',
    icon: 'MousePointer2',
    description:
      'Trace the difference between an empty key list, a project scan and the text visible in a running page.',
    sections: [
      section(
        'keys',
        'The key list is empty',
        'View lists detected translation keys on the current screen. All lists catalog keys. A new app can have zero keys while Project health → Hardcoded text finds hundreds of candidates across routes. Open a page where the label is visible and turn on Inspect.',
      ),
      section(
        'rendered',
        'The component uses a custom name',
        'Click a dashed source outline or select the label under Hardcoded text. If a custom component drops the inspection attributes, try Rendered text for dotted text ranges or bare words. Choose Find in project and compare the candidates. An API value and a JSX literal can display the same words.',
      ),
      {
        ...section(
          'excluded',
          'The label was intentionally skipped',
          'Expand Excluded under Hardcoded text and restore the correct location if appropriate. A local translate="no" subtree hides intentional literals. The same attribute on the document root is a browser preference. Also check hidden elements, editable text, code blocks and ignored directories.',
        ),
        related: '/docs/migration/exclude/',
      },
      {
        ...section(
          'outside',
          'The header comes from a shared package',
          'Check the file that actually renders the navigation. Enable the package under Settings, save, scan again and restart the live preview. If the component is precompiled, use the source scan. For an ambiguous runtime value, confirm its origin before replacing anything.',
        ),
        related: '/docs/integrations/workspaces/',
      },
    ],
    figure: screenshots('migration')(
      'rendered',
      'detect',
      560,
      644,
      'Free shipping opened as a hardcoded occurrence with a file location and a suggested key.',
      'A visible source label can open Add key before any corresponding catalog entry exists.',
    ),
  },
]

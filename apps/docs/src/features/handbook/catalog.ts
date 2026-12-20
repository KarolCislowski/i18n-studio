import { setup, upgrade, first } from './setup'
export { first }
import type { IconName } from './Icon'
export const commands = [
  ['scan', 'Find hardcoded text'],
  ['doctor', 'Check project configuration'],
  ['check', 'Check for regressions'],
  ['report --format json', 'Export project health'],
] as const
export type Section = { id: string; title: string; text: string; code?: string }
export type Article = {
  path: string
  group: string
  title: string
  description: string
  icon: IconName
  sections: Section[]
  keywords?: string
  figure?: {
    section: string
    file: string
    width: number
    height: number
    alt: string
    caption: string
  }
}
function section(id: string, title: string, text: string) {
  return { id, title, text }
}
export const intro: Article = {
  path: '/docs/',
  group: 'Getting started',
  title: 'Introduction',
  icon: 'BookOpen',
  description:
    'i18n Studio is a visual workspace for translating your Next.js app. Inspect text, edit translations, and compare languages in context.',
  sections: [
    section('start', 'Get started', ''),
    section(
      'workflow',
      'How it works',
      'Open a real page in Studio and turn on Inspect. Select a label to find its key and edit the message alongside the running app. If the text lives directly in a component, review the proposed code change before applying it.',
    ),
    section(
      'requirements',
      'Requirements',
      'Use Node.js 24 or later, Next.js 16 and React 19. The live setup guide assumes a TypeScript App Router project. Studio uses next-intl 4 for this integration.',
    ),
    section('next', 'Next steps', ''),
  ],
}
export const install: Article = {
  path: '/docs/start/install/',
  group: intro.group,
  title: 'Installation',
  icon: 'Download',
  description:
    'Open a terminal beside the Next.js app’s package.json. In a monorepo, use that workspace even when the header lives in a shared package.',
  sections: [
    section(
      'package',
      'Install the package',
      'For live inspection, use Node.js 24 or later, Next.js 16 App Router, React 19 and TypeScript. Check node --version and the versions in package.json. The runtime needs next-intl 4. You can add it during setup. Commit or back up your files first.',
    ),
    section(
      'init',
      'Start the wizard',
      'Check that dev-i18n-studio appears in devDependencies and review the lockfile. Run the second command above from the same directory. Open the local URL printed by the CLI and keep the terminal running. Append --no-open if you prefer to open it yourself.',
    ),
    section(
      'launch',
      'Open Studio',
      'On Review, select Set up live preview if available. Check the proposed files, apply the changes and keep them. Choose Launch Studio with the app and Studio ports free.',
    ),
    {
      id: 'archive',
      title: 'Install a local archive instead',
      text: 'For a local build, run pnpm pack:cli in the Studio repository. Verify the printed integrity value and copy the archive next to your app manifest. Choose just one command below, then run init as above. Keep the archive available to teammates and CI. A file dependency requires manual runtime installation.',
      code: 'npm install -D ./dev-i18n-studio-1.1.0.tgz\nyarn add -D dev-i18n-studio@file:./dev-i18n-studio-1.1.0.tgz\npnpm add -D ./dev-i18n-studio-1.1.0.tgz',
    },
  ],
}
export const guides: Article[] = [
  {
    path: '/docs/workspace/tour/',
    figure: {
      section: 'views',
      file: 'workspace/overview.png',
      width: 1600,
      height: 1000,
      alt: 'Swedish coffee catalog between the Views sidebar and the Inspector.',
      caption:
        'Selecting Coffee shop opens the storefront. The View filter lists the keys detected on this page.',
    },
    group: 'Studio workspace',
    title: 'Workspace overview',
    icon: 'PanelsTopLeft',
    description: 'Navigate the same routes and layouts your visitors use.',
    sections: [
      section(
        'views',
        'Browse views',
        'Filter Views by name or URL, then open a route. Use the address bar to visit a path that is missing from the list.',
      ),
      section(
        'preview',
        'Test the layout',
        'Switch between desktop, tablet and phone widths. Use Back and Forward to retrace your steps in the preview.',
      ),
      section(
        'keys',
        'Find visible keys',
        'Choose View under Translations to focus on keys detected on the current page. All includes keys from other pages too.',
      ),
    ],
  },
  {
    path: '/docs/workspace/inspect/',
    figure: {
      section: 'text',
      file: 'workspace/inspector.png',
      width: 1600,
      height: 1000,
      alt: 'The selected Swedish cart button on the Duna product page and its translation in the Inspector.',
      caption:
        'The highlighted button uses views.shop.product.add. Check the editing language before changing the text.',
    },
    group: 'Studio workspace',
    title: 'Inspector',
    icon: 'MousePointer2',
    description: 'Trace a visible label back to its translation key.',
    sections: [
      section(
        'text',
        'Select text',
        'Turn on Inspect and select a translated element. Use the key path to distinguish two buttons with the same wording.',
      ),
      section(
        'attribute',
        'Edit an attribute',
        'Select an input with a translated placeholder. Choose the placeholder in the Inspector and check the editing language before saving.',
      ),
      section(
        'source',
        'Find hardcoded text',
        'An amber outline indicates a candidate for extraction. Choose a key and review the source match. Clear Replace text in component to create catalog entries only.',
      ),
    ],
  },
  {
    path: '/docs/workspace/compare/',
    figure: {
      section: 'pair',
      file: 'workspace/compare.png',
      width: 1600,
      height: 1000,
      alt: 'Two previews of Duna coffee, Swedish on the left and Polish on the right.',
      caption:
        'Compare the cart button and product details at the same width. Collapse both side panels to give the previews more space.',
    },
    group: 'Studio workspace',
    title: 'Compare languages',
    icon: 'Columns2',
    description: 'Review the same page in two languages side by side.',
    sections: [
      section(
        'pair',
        'Choose a pair',
        'With a connected live preview and two configured languages, choose Compare in the preview toolbar. Set a different language above each pane.',
      ),
      section(
        'review',
        'Check both layouts',
        'Navigate from either pane. Compare wrapping and spacing, then inspect a label to see its matching translation.',
      ),
      section(
        'return',
        'Return to one page',
        'Choose Compare again to return to the single preview. Your app’s profile language stays unchanged.',
      ),
    ],
  },
  {
    path: '/docs/languages/add/',
    group: 'Translations',
    title: 'Add a language',
    icon: 'Languages',
    keywords: 'draft locale Settings Languages',
    description:
      'Prepare an Austrian German draft in a supported wizard-generated project before enabling it for visitors.',
    sections: [
      section(
        'select',
        'Choose a language',
        'Open Settings → Languages → Add language. Search for German and select de-AT. Check the region before continuing.',
      ),
      section(
        'draft',
        'Start a draft',
        'Keep Language status set to Draft. Start with empty catalogs or copy an existing language. Copied messages are marked Needs review.',
      ),
      section(
        'review',
        'Review the files',
        'Choose Review changes. Expand the configuration and catalog entries, then choose Apply changes. Use Undo changes to restore unchanged files or Keep changes to finish.',
      ),
      section(
        'preview',
        'Preview and activate',
        'Restart Studio and Next.js. Choose de-AT in Preview language and compare it with English. After translating, return to Languages, select Activate and check the readiness report before applying.',
      ),
    ],
  },
  {
    path: '/docs/translations/table/',
    figure: {
      section: 'filter',
      file: 'translations/table.png',
      width: 1180,
      height: 582,
      alt: 'Translation table filtered to three navigation keys with Swedish and Polish columns.',
      caption:
        'Choose views.shop.nav to isolate the navigation labels. Swedish is the review language in this example.',
    },
    group: 'Translations',
    title: 'Translation table',
    icon: 'Table2',
    keywords: 'draft import export CSV XLSX JSON',
    description: 'Review translations across languages without changing the preview.',
    sections: [
      section(
        'filter',
        'Filter the table',
        'Open Translation table. Set Review language, then filter by namespace or status. Missing includes both absent keys and blank values.',
      ),
      section(
        'open',
        'Edit a cell',
        'Move with the arrow keys and press Enter to edit the selected translation. Save before marking a message as approved.',
      ),
      section(
        'transfer',
        'Import and export',
        'Choose Import & export to download JSON, CSV or XLSX for the selected language and namespace. Review proposed replacements individually before applying.',
      ),
    ],
  },
  {
    path: '/docs/messages/plurals/',
    figure: {
      section: 'sample',
      file: 'messages/plurals.png',
      width: 343,
      height: 720,
      alt: 'Polish quantity editor showing 22 produkty in the few form and examples for zero, one, many and other.',
      caption:
        'For 22, Polish uses the few form. Compare it with 5 in the many row and 1.5 in the other row.',
    },
    group: 'Translations',
    title: 'Plural forms',
    icon: 'ListTree',
    description: 'Write natural quantities for each language with the form editor.',
    sections: [
      section(
        'forms',
        'Add a form',
        'Choose Plural forms in the creator. Add a one form and keep the default other form. Use Insert number wherever the count belongs.',
      ),
      section(
        'sample',
        'Test the count',
        'Try 1 and 2 in English. For Polish, check 1, 2, 5 and 22. Add an exact zero form if you want a separate empty state. Preview counts stay out of the catalog.',
      ),
    ],
  },
  {
    path: '/docs/quality/health/',
    group: 'Reference',
    title: 'Project health',
    icon: 'Activity',
    description: 'Check catalog coverage and spot text that still lives in source files.',
    sections: [
      section(
        'coverage',
        'Review coverage',
        'Open Project health and select a language. Follow Missing to a key, or investigate ICU errors and mismatched variables or tags.',
      ),
      section(
        'migration',
        'Check migration progress',
        'Review Hardcoded text separately. A project can have hundreds of hardcoded labels and zero missing catalog keys. Rescan after source edits.',
      ),
    ],
  },
  {
    path: '/docs/reference/cli/',
    group: 'Reference',
    title: 'CLI commands',
    keywords: commands.flat().join(' '),
    icon: 'Terminal',
    description: 'Run project checks from your application directory.',
    sections: [
      section(
        'checks',
        'Available commands',
        'Use the locally installed dev-i18n-studio executable with TypeScript installed in the app.',
      ),
      section(
        'privacy',
        'Local access',
        'Use a trusted checkout. Inspect reports for private text before sharing them. Keep recovery data on the machine that runs Studio.',
      ),
    ],
  },
  {
    path: '/docs/migration/detect/',
    group: 'Migration',
    title: 'Find hardcoded text',
    icon: 'MousePointer2',
    description: 'Turn a label written directly in JSX into a reusable message.',
    sections: [
      section(
        'find',
        'Find a label',
        'Open Project health and choose Hardcoded text under Project sources. Look for a button such as “Add to cart”. The count includes files outside the current view. An empty translation catalog can still have hundreds of source labels.',
      ),
      section(
        'replace',
        'Check the component',
        'Open the page that shows the button. Turn on Inspect and select the label. Enter a key such as cart.add and its translations. With Replace text in component selected, choose Preview changes. Check the source file and the proposed translator call before applying. If only catalogs appear, the component still needs a manual edit.',
      ),
    ],
  },
  {
    path: '/docs/migration/repeated/',
    group: 'Migration',
    title: 'Link repeated text',
    icon: 'ListTree',
    description: 'Use one key for two product buttons and leave the cart button alone.',
    sections: [
      section(
        'find',
        'Compare occurrences',
        'Choose Find repeated text and select an exact phrase such as “Read more”. Check each role, component and source location. Show in current view highlights a visible match. A button rendered in a loop counts as one source occurrence.',
      ),
      section(
        'select',
        'Choose the two buttons',
        'Check just the two product rows. Choose the original language, enter product.readMore or reuse a compatible key and supply every language. Review both JSX edits before applying. Future edits to that key now reach both buttons.',
      ),
    ],
  },
  {
    path: '/docs/integrations/workspaces/',
    group: 'Integrations',
    title: 'Shared packages',
    icon: 'PanelsTopLeft',
    description: 'Include a navigation component that lives outside your app workspace.',
    sections: [
      section(
        'select',
        'Choose a package',
        'Run Studio in the app workspace. In the wizard, open Project → Shared packages. For an existing setup, open Settings in the sidebar. Select the package that owns the header and choose Save packages.',
      ),
      section(
        'verify',
        'Verify the source path',
        'Inspect the navigation label and check that its path points into the shared package. The app stays in scope. Review i18n-studio.workspaces.json separately because undoing setup leaves these choices intact.',
      ),
    ],
  },
  {
    path: '/docs/integrations/ssh/',
    group: 'Integrations',
    title: 'Studio over SSH',
    icon: 'Terminal',
    description:
      'Keep the project on the remote machine and open the preview in your local browser.',
    sections: [
      section(
        'wizard',
        'Forward the wizard',
        'In the remote app directory, run yarn dev-i18n-studio init --port 4401 --no-open. In VS Code Remote SSH, privately forward port 4401 to the same local port. Open http://localhost:4401 on your computer.',
      ),
      section(
        'preview',
        'Connect the preview',
        'Forward the chosen Next.js and Studio ports too. For example, use 3010 and 4410 on both machines. Keep the tunnel open. If a local port is busy, choose a free port on both ends and update the wizard before applying.',
      ),
    ],
  },
]
export const explore: Article = {
  path: '/explore/',
  group: 'Explore',
  title: 'Explore features',
  icon: 'Compass',
  description: 'Choose a task to see how Studio fits into your translation workflow.',
  sections: [],
}
export const learn: Article = {
  path: '/learn/',
  group: 'Learn',
  title: 'Your first translation',
  icon: 'GraduationCap',
  description: 'Follow a single label from the running app to a saved translation.',
  sections: [
    section(
      'before',
      'Before you start',
      'Use a local development project with at least two languages and a translated button. Follow these guides in order to set up Studio, edit the label and verify both layouts.',
    ),
  ],
}
export const menu = [intro, install, upgrade, first, ...setup, ...guides]
export const pages = [...menu, explore, learn]
export const top = [
  { title: 'Documentation', path: intro.path },
  { title: 'Explore', path: explore.path },
  { title: 'Learn', path: learn.path },
]

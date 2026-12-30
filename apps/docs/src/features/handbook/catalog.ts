import { agents } from './agents'
import { media } from './media'
import { lessons } from './tutorials'
export { lessons }
import { integrations } from './integrations'
import { reference } from './reference'
import { troubleshooting } from './troubleshooting'
import { languages } from './languages'
import { changes, transfer } from './handoff'
import { quality } from './quality'
import { migration } from './migration'
import { messages } from './messages'
import { setup, upgrade, first } from './setup'
export { first }
import { workspace } from './workspace'
import { editing } from './editing'
import { section, type Article } from './guide'
export type { Article, Section } from './guide'
export { commands } from './reference'
export const intro: Article = {
  path: '/docs/',
  group: 'Getting started',
  title: 'Introduction',
  icon: 'BookOpen',
  description:
    'i18n Studio is a visual workspace for translating your Next.js or React + Vite app. Inspect text, edit translations, and compare languages in context.',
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
      'Use Node.js 24 or later and React 19 with Next.js 16 or Vite 8. The live setup guide assumes a TypeScript App Router project. Studio uses next-intl 4 for this integration.',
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
    'Open a terminal beside the app’s package.json. In a monorepo, use that workspace even when the header lives in a shared package.',
  sections: [
    {
      ...section(
        'framework',
        'Choose your framework',
        'Both integrations use the same Studio package. Follow the React and Vite guide for a client-rendered app. Continue below for Next.js App Router.',
      ),
      related: '/docs/integrations/react/',
    },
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
      code: 'npm install -D ./dev-i18n-studio-1.7.0.tgz\nyarn add -D dev-i18n-studio@file:./dev-i18n-studio-1.7.0.tgz\npnpm add -D ./dev-i18n-studio-1.7.0.tgz',
    },
  ],
}
export const guides: Article[] = [
  ...workspace,
  media,
  agents,
  ...editing,
  {
    path: '/docs/translations/table/',
    figure: {
      section: 'filter',
      file: 'translations/table.png',
      width: 1180,
      height: 820,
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
        'Open Translation table. Set Review language, then filter by namespace or status. Choose views.shop.nav to inspect three navigation keys. Missing includes both absent keys and blank values, even if the app displays a fallback.',
      ),
      section(
        'open',
        'Edit a cell',
        'Move with the arrow keys and press Enter. An absent value opens the creator and a blank value opens the editor. Save the translation, then reopen the table. Use Key usage under a key to inspect its source locations in live Studio. Escape returns to the table.',
      ),
      section(
        'batch',
        'Approve a selection',
        'Check individual nonblank values or use Select page. Paging preserves selections and changing filters clears them. Choose Approved under Set status and review the proposed count, keys and values. Apply changes updates review metadata and leaves the translated words intact.',
      ),
      section(
        'transfer',
        'Import and export',
        'Choose Import & export to download JSON, CSV or XLSX for the selected language and namespace. Review proposed replacements individually before applying.',
      ),
    ],
  },
  changes,
  ...migration,
  ...messages,
  ...languages,
  ...transfer,
  ...quality,
  ...integrations,
  ...reference,
  ...troubleshooting,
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
  title: 'Hands-on tutorials',
  icon: 'GraduationCap',
  description:
    'Pick a task, watch a short demonstration and try it in a disposable project. Check off the results as you go.',
  sections: [
    section(
      'choose',
      'Choose a tutorial',
      'Coffee and Checkout use the Studio playground. Lamps starts with an untranslated Next.js shop. Each lesson includes a silent recording and a written walkthrough.',
    ),
  ],
}
export const menu = [intro, install, upgrade, first, ...setup, ...guides]
export const pages = [...menu, explore, learn, ...lessons]
export const top = [
  { title: 'Documentation', path: intro.path },
  { title: 'Explore', path: explore.path },
  { title: 'Learn', path: learn.path },
]

import { screenshots, section, type Article } from './guide'

export const commands = [
  ['init --port 4401 --no-open', 'Open setup on a fixed port without launching a browser'],
  ['dev -- next dev --hostname localhost --port 3000', 'Launch Studio and Next.js together'],
  ['dev -- vite --host localhost --port 5173 --strictPort', 'Launch Studio and Vite together'],
  ['media init', 'Create an empty media library and generated helpers'],
  ['media upgrade', 'Preview adding market support to unmodified 1.4 helpers'],
  ['media undo', 'Preview reversing a media helper upgrade'],
  ['media recover', 'Inspect an interrupted media helper change'],
  ['scan', 'Find hardcoded text before or after setup'],
  ['audit', 'Scan sources without loading configuration'],
  ['skills init --target codex', 'Preview project instructions for Codex'],
  ['skills context', 'Identify the framework and translation runtime without changing files'],
  ['skills doctor', 'Check installed skills and local edits'],
  ['skills update', 'Preview a bundle upgrade'],
  ['doctor', 'Check configuration, catalogs and prerequisites'],
  ['check', 'Fail on translation problems or hardcoded text'],
  ['report --format json', 'Export project health as versioned JSON'],
] as const

export const reference: Article[] = [
  {
    path: '/docs/reference/cli/',
    title: 'CLI commands',
    icon: 'Terminal',
    group: 'Reference',
    keywords: commands.flat().join(' '),
    description: 'Run the installed executable beside the application’s package.json.',
    sections: [
      section(
        'checks',
        'Available commands',
        'Append a row below to yarn dev-i18n-studio, pnpm exec dev-i18n-studio or npm exec --no -- dev-i18n-studio. Install TypeScript in the app for source analysis.',
      ),
      section(
        'launch',
        'Start a local session',
        'By default init chooses a dynamic port and tries to open a browser in an interactive terminal. Both options are optional. Use --port with a number from 1 to 65535. Stop with Ctrl+C. For dev, follow the -- separator with the executable and its arguments. The launcher passes Studio settings to the child and forwards its exit code. Startup errors can return 1.',
      ),
      section(
        'status',
        'Interpret project check exits',
        'For scan, doctor, check and report, 0 means success. Only check returns 1 for findings. Code 2 indicates invalid arguments, configuration or an operational failure. Skipped entries cause check to return 2. Scan and report can succeed with findings. Scan works without a Studio config. Doctor checks Studio prerequisites and pending recovery, so still run your app build.',
      ),
      {
        ...section(
          'agents',
          'Check agent findings',
          'Audit scans sources by default. Add --trusted-config only for a trusted project and --baseline FILE to compare with reviewed findings. Exit 0 means no actionable findings in scope, 1 means findings and 2 means incomplete results or an error. For skills doctor, 1 means the installation needs attention. Preview skill changes before applying a revision.',
        ),
        related: '/docs/agents/review/',
      },
      {
        ...section(
          'baseline',
          'Compare with reviewed findings',
          'Capture once in a new file, inspect it and commit the reviewed baseline. Use the second command on each change. An incomplete scan cannot establish a baseline.',
        ),
        code: 'yarn dev-i18n-studio check --write-baseline i18n-baseline.json\nyarn dev-i18n-studio check --baseline i18n-baseline.json',
        related: '/docs/quality/ci/',
      },
      {
        ...section(
          'privacy',
          'Read the JSON report',
          'Version 1 writes one object to stdout and redirects configuration console logs to stderr. Check complete before relying on counts. The languages array counts affected messages. The issues array can include several differences per key. A partial report has complete set to false. Review text and paths before sharing.',
        ),
        code: 'yarn dev-i18n-studio report --format json > health.json\nnode -e "const r = require(\'./health.json\'); console.log(r.version, r.complete, r.issues.length)"',
      },
    ],
  },
  {
    path: '/docs/reference/config/',
    title: 'Studio configuration',
    icon: 'Terminal',
    group: 'Reference',
    description:
      'Configure a minimal two-language application and verify it before launching the editor.',
    sections: [
      {
        ...section(
          'minimal',
          'Create i18n-studio.config.ts',
          'Put this trusted TypeScript module beside package.json. Create src/messages/en.json and src/messages/pl.json with {} in each. Restart the CLI after changing configuration.',
        ),
        code: "import {defineConfig} from 'dev-i18n-studio'\n\nexport default defineConfig({\n  appOrigin: 'http://localhost:3000',\n  studioPort: 4400,\n  messages: 'src/messages',\n  languages: {en: 'English', pl: 'Polish'},\n  views: [{name: 'Checkout', path: '/checkout'}],\n  groups: {}\n})",
      },
      section(
        'origin',
        'Match the application origin',
        'Use an HTTP origin on localhost or 127.0.0.1 with an explicit port and no path or trailing slash. Studio uses the same hostname and a distinct studioPort, defaulting to 4400. Include at least one named view. Use unique local paths such as /checkout and /checkout?cart=empty. The first opens automatically.',
      ),
      section(
        'files',
        'Declare language and catalog ownership',
        'The first language is the source for review. Each code needs a nonblank label and a JSON file in every catalog directory. The code profile is reserved. Keep messages and featureCatalogs paths relative and inside the application. Use groups to organize namespaces in the sidebar.',
      ),
      {
        ...section(
          'optional',
          'Add optional settings gradually',
          'Each feature owns a top-level namespace. For this example add the checkout directory and both language files, then merge those messages in the app. List renderer names by full key in richTextTags. Keep fallback links acyclic and implement the same lookup in custom runtime code.',
        ),
        code: "featureCatalogs: {checkout: 'src/features/checkout/i18n'},\nrichTextTags: {'checkout.offer': ['link', 'strong']},\nfallbacks: {pl: 'en'}",
      },
      {
        ...section(
          'verify',
          'Check and launch',
          'Run doctor before starting. Check that the dev command matches appOrigin and the application actually serves /checkout. Resolve missing directories and conflicting namespace ownership before editing.',
        ),
        code: 'yarn dev-i18n-studio doctor\nyarn dev-i18n-studio dev -- next dev --hostname localhost --port 3000',
      },
    ],
  },
  {
    path: '/docs/reference/api/',
    title: 'Public API and compatibility',
    icon: 'BookOpen',
    group: 'Reference',
    description:
      'Use the nine public entry points in dev-i18n-studio 1.7.0. Keep internal server bundles and wizard endpoints out of application code.',
    sections: [
      {
        ...section(
          'vite',
          'Connect a Vite app',
          'Add studioVite from dev-i18n-studio/vite to the Vite plugins. Load StudioPreview from dev-i18n-studio/react only during a Studio development session.',
        ),
        related: '/docs/integrations/react/',
      },
      {
        ...section(
          'root',
          'Configure the project',
          'defineConfig(config) returns a StudioConfig. ClientConfig contains the browser-facing fields. StudioView describes a name and path. RegionalSettings describes region, time zone, currency, direction and hour cycle. studioRules() returns the development rules for Turbopack.',
        ),
        code: "import {defineConfig, studioRules} from 'dev-i18n-studio'\nimport type {StudioConfig, ClientConfig, StudioView, RegionalSettings} from 'dev-i18n-studio'",
      },
      {
        ...section(
          'server',
          'Resolve the request',
          'Await getStudioLanguage(profileLocale, locales, frameLocale?) for origin, mode, locale and optional comparison. Outside Studio the origin can be falsy. regionalPreview(input) returns validated regional settings or undefined. requestSamples(input, locale, defaults) uses the declared sample keys and arguments.',
        ),
        code: "import {getStudioLanguage, regionalPreview, requestSamples} from 'dev-i18n-studio/next'",
      },
      {
        ...section(
          'client',
          'Connect the preview',
          'Inspection renders no UI. It needs origin, locale, catalogs, mode and profileLocale. Optional controls include comparison, localeSimulator, pseudolocalization and requestSampleKeys. The generated client uses useRefreshMessages(origin, locale, base). A custom bridge can call connectStudio(connection) and invoke its returned cleanup function if present.',
        ),
        code: "import {Inspection, useRefreshMessages} from 'dev-i18n-studio/client'\nimport {connectStudio, type Connection} from 'dev-i18n-studio/bridge'\nimport 'dev-i18n-studio/inspection.css'",
      },
      section(
        'fallbacks',
        'Keep raw and displayed messages separate',
        'ClientConfig.fallbacks maps a language to the next language to try. Connection.renderedCatalog supplies the effective messages for rendered text detection in Inspection or connectStudio. Keep original values in catalogs so missing translations remain editable. Existing integrations can omit both optional fields.',
      ),
      {
        ...section(
          'build',
          'Transform messages and source',
          'previewCatalog(messages, catalogs, mode) returns a preview catalog using the active messages and the array of supplied catalogs. Pass original catalogs to the inspector. The default source loader is installed through studioRules() and accepts source text in a loader context.',
        ),
        code: "import {previewCatalog} from 'dev-i18n-studio/pseudo'\n// Turbopack loader path used by studioRules()\n'dev-i18n-studio/loader'",
      },
      section(
        'matrix',
        'Compatibility targets',
        'Use Node.js 24 or newer. Next.js and React are optional peers. Declare your framework dependencies in the app. TypeScript 5.4+ is optional for installation and needed for automatic source inspection. The compatibility workflow targets Node 24 and 26 with npm, pnpm 12.18.0 and Yarn 4.18.0 using node_modules. The Vite build uses Vite 8.4.2, React and React DOM 19.3.1 and TypeScript 6.0.3 without Next.js. The two dependency sets below sample App Router projects. They do not establish support for all patches or Plug’n’Play.',
      ),
    ],
  },
  {
    path: '/docs/reference/keyboard/',
    title: 'Keyboard and focus',
    group: 'Reference',
    icon: 'MousePointer2',
    description: 'Navigate suggestions, tables and dialogs without leaving the keyboard.',
    sections: [
      section(
        'panels',
        'Open and dismiss a panel',
        'Tab to Key usage and press Enter. Press Escape to close the dialog and check that focus returns to Key usage. Use Shift+Tab to move to the preceding control. The same pattern works for Find repeated text.',
      ),
      section(
        'complete',
        'Complete one key segment',
        'Open Add key. The key field receives focus and shows available root segments. Type views. to open the next level. Press Arrow Down to highlight checkout and Enter to insert it with a trailing dot. Escape dismisses the suggestions first, keeping the creator open.',
      ),
      section(
        'table',
        'Open a translation',
        'Open Translation table and focus a translation cell. Use arrow keys within the current page and Enter to open the language editor or creator. Save the value before marking it approved.',
      ),
      section(
        'docs',
        'Search this handbook',
        'Use Ctrl+K or Command+K to open documentation search. Type a term, move through results with the arrow keys and press Enter to follow one. Escape closes an enlarged screenshot and returns focus to its trigger.',
      ),
    ],
    figure: screenshots('reference')(
      'complete',
      'keyboard',
      560,
      406,
      'Add key dialog with focus on views. and checkout highlighted above shop in the suggestion list.',
      'The highlight shows which segment Enter will insert. Escape dismisses this list first.',
    ),
  },
  {
    path: '/docs/reference/privacy/',
    title: 'Local access and privacy',
    group: 'Reference',
    icon: 'BookOpen',
    description:
      'Understand which data moves between the browser, your application and the machine running Studio.',
    sections: [
      {
        ...section(
          'host',
          'Choose a trusted checkout',
          'The CLI can execute project configuration, start a development server and edit project files. Use a machine with trusted local users and processes. Studio has no user login. Keep listeners private and forward loopback ports over SSH for remote work.',
        ),
        code: 'Studio tab  ↔  Application preview   Selected keys and visible text\nStudio tab  ↔  Local CLI             Catalog and source operations\nLocal CLI   ↔  Project files         Reviewed edits and recovery',
      },
      section(
        'browser',
        'Check the preview boundary',
        'Open the exact printed editor URL as a top-level page. The embedded application uses appOrigin. The bridge exchanges inspection and navigation messages between browser windows. During inspection rendered labels can include user or API data. Use a fictional account and restrict the configured views to suitable examples.',
      ),
      section(
        'data',
        'Review what can leave the screen',
        'Server-rendered samples can appear in URLs, history, referrers and request logs. Use fictional values only. Review JSON reports, exports, screenshots and source diffs before sharing. Your app can still call its own services while running in the preview.',
      ),
      {
        ...section(
          'recovery',
          'Protect recovery copies',
          'Keep ~/.i18n-studio/ private on the CLI host. Setup records and interrupted batches can contain original source and catalog text. Reopen the same project under the same account to review recovery. Avoid deleting pending records or copying them into the repository.',
        ),
        related: '/docs/integrations/ssh/',
      },
    ],
  },
  {
    path: '/docs/reference/license/',
    title: 'License and notices',
    group: 'Reference',
    icon: 'BookOpen',
    description: 'Locate the license and third-party notices shipped with dev-i18n-studio 1.7.0.',
    sections: [
      section(
        'license',
        'Find the project license',
        'The package declares MIT. The LICENSE file at the package root contains the complete terms and the copyright notice for Karol Cisłowski.',
      ),
      {
        ...section(
          'notices',
          'Locate the bundled notices',
          'From the installed package root, inspect the notices for the library, server and Studio interface separately. Each file covers dependencies bundled into that part of the distribution.',
        ),
        code: 'LICENSE\ndist/THIRD-PARTY-NOTICES.md\ndist/server/THIRD-PARTY-NOTICES.md\ndist/studio/THIRD-PARTY-NOTICES.md',
      },
      {
        ...section(
          'archive',
          'Inspect the archive',
          'For a local release archive, list the matching files and print the project license directly. Archive paths start with package/. Use the archive name for the version you are reviewing.',
        ),
        code: "tar -tzf dev-i18n-studio-1.7.0.tgz | grep -E 'LICENSE|THIRD-PARTY-NOTICES'\ntar -xOf dev-i18n-studio-1.7.0.tgz package/LICENSE",
      },
    ],
  },
]

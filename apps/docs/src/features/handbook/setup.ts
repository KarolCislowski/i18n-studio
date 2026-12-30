import { screenshots, type Article, type Section, type Guide } from './guide'
const shot = screenshots('setup')
function step(id: string, title: string, text: string, code?: string): Section {
  return { id, title, text, ...(code && { code }) }
}

export const upgrade: Article = {
  group: 'Getting started',
  path: '/docs/start/upgrade/',
  icon: 'Download',
  title: 'Upgrade and roll back',
  description:
    'Move from a beta, release candidate, local archive, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5 or 1.6 installation to 1.7.0. Skip this guide for a new project.',
  sections: [
    step(
      'save',
      'Record the current installation',
      'Run npm ls dev-i18n-studio, yarn why dev-i18n-studio or pnpm list dev-i18n-studio. Record the version and whether it resolves to an archive. Finish or undo pending setup with the current CLI. Stop Studio and Next.js and save the manifest, lockfile, app code, configuration, catalogs and metadata, including untracked files.',
    ),
    step(
      'upgrade',
      'Replace the package',
      'Use one command below in the app workspace. For a local candidate, install the archive instead. If you still use the old i18n-studio package name, remove that dependency and update imports, subpaths and scripts to dev-i18n-studio. Keep i18n-studio.config.ts and i18n-studio.metadata.json.',
      'npm install -D dev-i18n-studio@1.7.0\nyarn add -D dev-i18n-studio@1.7.0\npnpm add -D dev-i18n-studio@1.7.0',
    ),
    step(
      'verify',
      'Verify the change',
      'Repeat the version check and look for 1.7.0. Run the local dev-i18n-studio doctor and check commands. If a beta generated URL routing, start init and review routing upgrades separately. Restart Studio, switch languages and test links and forms. Stop development servers and run your production build without I18N_STUDIO_ORIGIN. Check that inspection controls are absent.',
    ),
    step(
      'media-upgrade',
      'Check optional media and agent updates',
      'Existing media helpers keep working. To enable markets, preview dev-i18n-studio media upgrade and review the files before applying the returned revision. For custom helpers, preserve your changes and integrate manually. To receive updated media guidance, open Settings → AI Agents and preview the bundle update.',
    ),
    step(
      'restore',
      'Restore the previous version',
      'Undo pending setup with the new CLI before switching back. Stop both servers and set aside newer edits. Restore the saved application files, manifest and matching lockfile. Run npm ci, yarn install --immutable on Yarn 4 or pnpm install --frozen-lockfile. Verify the original version and routes again. A lockfile alone cannot restore components or catalogs.',
    ),
  ],
}
export const first: Article = {
  group: 'Getting started',
  path: '/docs/start/first-run/',
  title: 'Quick start',
  icon: 'Zap',
  description:
    'Open a first preview in an English Next.js shop. The example uses Yarn 4.18, Polish as the second language and no previous translation setup.',
  sections: [
    step(
      'project',
      'Start in the app directory',
      'After installing Studio, run the command below and open the printed URL. On Project, check the app name and App Router detection. Choose Continue. Leave Source language and Default language at English, enter pl in Additional languages and keep Browser preference. Choose Review plan.',
      'yarn dev-i18n-studio init',
    ),
    step(
      'runtime',
      'Prepare the runtime',
      'If Runtime dependency shows Add, install next-intl 4 in the application and choose Check dependencies again. This walkthrough uses a local archive, so we installed the runtime separately. Keep the wizard open and run this in another terminal.',
      'yarn add next-intl@4.17.2',
    ),
    step(
      'apply',
      'Review and apply',
      'Check Set up live preview. Enter 3014 for Next.js and 4414 for Studio. Select Add dev:i18n to package.json and keep Home selected. Review the files and choose Apply changes. Inspect Integration checks and your working tree. Once satisfied, choose Keep changes and confirm Forget undo history. This ends setup undo.',
    ),
    step(
      'connect',
      'Verify both local addresses',
      'Choose Launch Studio. Leave the setup terminal running. Studio should open at http://localhost:4414 and show Home from http://localhost:3014 in the preview. Look for Connected and the shop heading. Open Cart under Views to test navigation.',
    ),
    step(
      'inspect',
      'Inspect your first label',
      'Turn on Inspect and select Add to cart. The new catalogs start empty. A hardcoded button can appear before there are any translation keys. If your app already has translations, click a translated button to see its key in the Inspector. Stop the servers with Ctrl+C in the setup terminal.',
    ),
  ],
  figure: shot(
    'connect',
    'connected',
    1600,
    1000,
    'Studio connected to the lamp shop with Home selected and Lighting in the preview.',
    'The storefront runs inside Studio. Home, Cart and Products / Lamp are available in Views.',
  ),
}

const wizard: Guide[] = [
  {
    slug: 'detect',
    title: 'Understand the project scan',
    icon: 'Compass',
    description:
      'Run init beside the package.json for the app you want to translate. Project is the first of three steps.',
    sections: [
      step(
        'project',
        'Check the project identity',
        'Compare the project name, Next.js and React versions, router, source directory and package manager with your checkout. If the wizard found the repository root instead of your app, stop the CLI with Ctrl+C and run it inside the app workspace.',
      ),
      step(
        'inspect',
        'Choose a starting point',
        'On a clean TypeScript App Router app, choose Continue. For a project with an existing library or catalogs, use Check existing setup first. Scan project text finds source labels independently of your catalogs. Select shared packages explicitly if the app imports a workspace header.',
      ),
      step(
        'custom',
        'Investigate unexpected results',
        'The scan reads files without executing your Next.js configuration. Dynamic wrappers may hide settings. If you add a custom next.config.ts or root layout, restart init and compare Integration preview with the earlier plan. A Review entry requires a manual merge. Resolve competing lockfiles before choosing a package manager.',
      ),
    ],
    figure: shot(
      'project',
      'project',
      741,
      1035,
      'Project report for lamp-shop showing App Router, Yarn, TypeScript and no translation library.',
      'The scan found app at the project root. This shop has no previous Studio configuration.',
    ),
  },
  {
    slug: 'existing',
    title: 'Connect existing catalogs',
    icon: 'Languages',
    description:
      'Edit existing JSON translations without adding a provider or changing routing. This path also works for Pages Router and mixed projects.',
    sections: [
      step(
        'files',
        'Check the file structure',
        'Use one JSON file per locale. For example, put the following object in messages/en.json and its Polish equivalent in messages/pl.json. The wizard also checks common directories such as locales, src/shared/i18n and public/locales.',
        '{ "title": "Lighting" }',
      ),
      step(
        'connect',
        'Open the catalog editor',
        'Finish or undo pending setup. Run init and choose Check existing setup. Confirm the directory and languages. Choose Connect messages for this example and look for the title key. The connection lasts for this CLI session.',
      ),
      step(
        'limits',
        'Protect the original files',
        'Opening the editor leaves files intact. Saving writes directly to the original JSON outside setup undo. Back up files first. Check how your runtime interprets placeholders. Studio does not convert other message formats, YAML or remote storage. Live inspection requires a separate integration.',
      ),
    ],
    figure: shot(
      'connect',
      'existing',
      651,
      332,
      'Existing translations panel with Connect messages and the languages en and pl.',
      'Choose the directory whose original files you intend to edit.',
    ),
  },
  {
    slug: 'dependencies',
    title: 'Review runtime dependencies',
    icon: 'Download',
    description:
      'Keep Studio in devDependencies and next-intl 4 in dependencies. The runtime must also be available when you deploy.',
    sections: [
      step(
        'read',
        'Read the proposed change',
        'Add proposes next-intl 4. Move keeps a compatible version from devDependencies. Keep means a runtime declaration already exists. Check the manager and lockfile. The final version range can differ from the proposal.',
      ),
      step(
        'manual',
        'Install in the correct workspace',
        'For a workspace, local archive, Plug’n’Play or custom setup, choose Copy command. Run it beside the app manifest. Review the shared lockfile and choose Check dependencies again. Your language choices stay intact. The refreshed declaration alone cannot prove the package loads.',
        'yarn add next-intl@^4',
      ),
      step(
        'automatic',
        'Use automatic installation when eligible',
        'For a trusted standalone app on Linux or macOS, use a compatible lockfile and exact packageManager version. Supported versions include npm 10 or 11, pnpm 12, Yarn Classic 1.22 and stable Yarn 4 starting at 4.18.0. Yarn 4 requires .yarnrc.yml containing only the line below. Older Yarn 4 versions can still generate configuration after manual installation.',
        'nodeLinker: node-modules',
      ),
      step(
        'confirm',
        'Confirm the package operation',
        'If available, choose Install dependencies and read the prompt before Confirm installation. This can change the manifest, lockfile and node_modules. Apply changes is a separate step. If interrupted, let the package manager exit, reopen init and review Restore package files or Keep package files. Reconcile installed modules separately.',
      ),
    ],
    figure: shot(
      'manual',
      'dependency',
      651,
      654,
      'Runtime dependency shows Yarn 4.18.0, Add next-intl and a manual install command.',
      'This app uses a local Studio archive. Even on Yarn 4.18.0 the wizard asks for a manual install.',
    ),
  },
  {
    slug: 'selection',
    title: 'Choose a language strategy',
    icon: 'Languages',
    description:
      'Decide which preference wins for a visit. The source language describes your current copy. The default language is the fallback.',
    sections: [
      step(
        'languages',
        'Define the language list',
        'Choose Continue on Project. Use en for Source language, pl for Additional languages and English as Default language. Separate extra codes with commas. Leave Feature namespaces empty for one shared catalog per language.',
      ),
      step(
        'visit',
        'Test a guest visit',
        'Choose Browser preference and Review plan. Under Try a visit, clear Remembered language and enter pl-PL, en;q=0.8 in Browser languages. Expect Polish. Pick English as the remembered language and verify that it wins. With neither preference supported, English wins by default.',
      ),
      step(
        'profile',
        'Try a signed-in profile',
        'Go Back and choose User profile. On Review, check Signed in and select Polish as Profile language. The supported profile preference wins over an English cookie. Sign out to test the guest fallback. Connect the generated server lookup to your own session before relying on profile data.',
      ),
      step(
        'url',
        'Choose shareable addresses',
        'URL prefix or domain lets the address select the language. Test a Polish prefix against an English cookie. A bare URL with Skip the default language always uses the default. Simulator inputs stay on Review and leave cookies and accounts untouched.',
      ),
    ],
    figure: shot(
      'languages',
      'languages',
      741,
      892,
      'English source and default, Polish selected and Browser preference enabled.',
      'Browser preference keeps existing URLs. Choose User profile or URL prefix or domain to change the selection rule.',
    ),
  },
  {
    slug: 'presets',
    title: 'Build route policies',
    icon: 'ListTree',
    description: 'Give products a shareable language URL and use account preferences at checkout.',
    sections: [
      step(
        'preset',
        'Start with Store',
        'In Languages, keep Browser preference. Expand Route rules, choose Store under Starter preset and select Add suggested rules. Review /products, /checkout and /account. Existing paths are skipped. The main strategy still applies elsewhere.',
      ),
      step(
        'match',
        'Test the matching rule',
        'Add a rule for /account/billing with scope This page only and a fixed language. On Review, compare /account/billing with /account/billing/history. A page match wins first. Otherwise the most specific matching section wins. Enter paths without a language prefix, base path, query or fragment.',
      ),
      step(
        'priority',
        'Change the source order',
        'For /account, select Source priority. Put organization before profile, remembered choice and browser. Give a signed-in visitor a Polish profile and an English organization. Expect English. Clear the organization to let Polish win. Download plan to share the policy.',
      ),
      step(
        'apply',
        'Review the integration',
        'Resolve route conflicts first. For supported projects, choose Review route integration, inspect the files and confirm before Apply route rules. Pages stay in place. After keeping changes, connect shared/i18n/routeContext.ts to your session and test full page navigation across sections.',
      ),
    ],
    figure: shot(
      'preset',
      'presets',
      617,
      271,
      'Store preset proposing URL routing for products and profile routing for checkout and account.',
      'Inspect suggested paths before adding them. You can edit each rule afterwards.',
    ),
  },
  {
    slug: 'switcher',
    title: 'Simulate a language switch',
    icon: 'Languages',
    description:
      'Test where a language choice would be stored before implementing persistence in your app.',
    sections: [
      step(
        'enable',
        'Enable a switcher',
        'Start with the Store preset and set Language switcher for /checkout to Profile when signed in, device for guests. A fixed language has no writable destination. Choose Review plan.',
      ),
      step(
        'guest',
        'Switch as a guest',
        'Enter /checkout in Visit path. Leave Signed in unchecked. Select Polish under Switch language and choose Simulate switch. Remembered language now shows Polish. Sign in, switch to English and check Profile language. Sign out again to recover the guest choice.',
      ),
      step(
        'tenant',
        'Test a higher priority',
        'With the SaaS preset, enable the same switcher for /app. Set Organization language to English and try switching to Polish. The higher-priority source can disable the switch. Change Sample organization and compare the results. Only sample state changes. Implement actual cookie or profile writes in the app.',
      ),
    ],
    figure: shot(
      'guest',
      'switcher',
      651,
      868,
      'Try a visit with /checkout, a signed-out visitor and Polish remembered on this device.',
      'The Store rule matches checkout. The simulated guest choice stays on the sample device.',
    ),
  },
  {
    slug: 'addresses',
    title: 'Preview localized URLs',
    icon: 'Compass',
    description: 'Compare public addresses for the same product without moving any source files.',
    sections: [
      step(
        'policy',
        'Set the public address',
        'Choose URL prefix or domain, Prefix every language and /store as Base path. Enter shop.example as Site domain for metadata previews. On Review, compare /store/en/products/lamp and /store/pl/products/lamp. With Skip the default language and English as default, the English address becomes /store/products/lamp.',
      ),
      step(
        'domain',
        'Try a translated segment',
        'Go Back and select One domain per language. Use distinct hostnames such as shop.example and shop.pl without protocols, paths or ports. Choose Add segment and map products to produkty for Polish. A products/[id] page for id 42 now has the Polish address https://shop.pl/store/produkty/42. The parameter stays intact.',
      ),
      step(
        'export',
        'Export the complete route list',
        'Return to Review, select Preview language and expand a matching route. Use Scan routes again after adding pages. Download route plan saves i18n-routes.json with all rows and warnings, even those hidden by filters. Domains and translated segments require manual routing.',
      ),
    ],
    figure: shot(
      'policy',
      'addresses',
      651,
      487,
      'Public addresses with Prefix every language, base path /store and site domain shop.example.',
      'The base path comes before the language. Site domain supplies the hostname for search engine links.',
    ),
  },
  {
    slug: 'prefixes',
    title: 'Migrate to URL prefixes',
    icon: 'ListTree',
    description:
      'Use a checkpoint before moving pages. This example uses a single URL strategy without route overrides.',
    sections: [
      step(
        'compare',
        'Read the proposed moves',
        'Choose Prefix every language, then Review plan. Expand the product row and compare the original file with the proposed destination. A bare page redirects temporarily to the negotiated language. Skip the default language instead serves the default on the bare path and permanently redirects redundant default prefixes.',
        'app/products/lamp/page.tsx\n→ app/[locale]/products/lamp/page.tsx',
      ),
      step(
        'review',
        'Resolve conflicts before writing',
        'Check the layout, page imports, route handlers and any existing [locale] folder. Existing proxies or conflicting routes need manual integration. Download the route plan to work through them. Otherwise choose Review file migration. Inspect the generated proxy, navigation helpers, request module and catalogs.',
      ),
      step(
        'apply',
        'Apply and verify',
        'Confirm the reviewed moves and choose Apply URL migration. Review again if inputs changed. Supported pages and the root layout move under [locale]. API and webhook handlers stay in place. Verify the changes before keeping them. Run a production build and next start. Test direct visits, redirects and form submissions on both bare and prefixed paths.',
      ),
    ],
    figure: shot(
      'compare',
      'prefixes',
      651,
      154,
      'Three Add prefix rows for the cart, home and product paths under /store.',
      'Preview language is Polish. The preview inserts /pl after /store.',
    ),
  },
  {
    slug: 'navigation',
    title: 'Connect navigation and metadata',
    icon: 'PanelsTopLeft',
    description:
      'After keeping a URL migration, update links and publish the correct language alternatives on each page.',
    sections: [
      step(
        'link',
        'Preserve the active language',
        'Import Link from the generated shared/i18n/navigation module. Pass an application path without a base path or language prefix. Omit locale to stay in the current language or set locale explicitly to switch.',
        '<Link href="/products/lamp" locale="pl">Polski</Link>',
      ),
      step(
        'metadata',
        'Build page metadata',
        'With Site domain configured, import getAlternates from the same module. For a dynamic product page use the concrete ID without query strings or fragments. Merge alternates into any existing metadata.',
        "type Props = { params: Promise<{ locale: string; id: string }> }\n\nexport async function generateMetadata({params}: Props) {\n  const {locale, id} = await params\n  return {\n    alternates: getAlternates(locale, '/products/' + encodeURIComponent(id))\n  }\n}",
      ),
      step(
        'verify',
        'Check the rendered head',
        'Expand the product route on Review. Compare its Search engine links with the canonical and alternate links in the rendered page head. Expect an HTTPS URL per language and x-default for the default address. Test the legacy redirect and check for loops.',
      ),
    ],
    figure: shot(
      'verify',
      'navigation',
      651,
      384,
      'Legacy 307 redirect and canonical, English, Polish and x-default links for the lamp.',
      'A visitor choosing Polish reaches /store/pl/products/lamp. The default alternate points to English.',
    ),
  },
  {
    slug: 'proxy',
    title: 'Test proxy decisions',
    icon: 'Compass',
    description:
      'Use the route simulator to predict what happens to a request before integrating proxy code.',
    sections: [
      step(
        'request',
        'Test a product link',
        'Choose URL routing with /store as the base path. On Review, choose Polish under Preview language. Enter /store/pl/products/lamp?color=blue in Test request path. Check that the page resolves to Polish. Try the bare path with required prefixes to see the redirect decision.',
      ),
      step(
        'existing',
        'Simulate an earlier rewrite',
        'If the wizard detects a proxy or middleware, change Existing proxy result from Continue to Response, redirect or rewrite. A handled request ends there. Let language routing run only on pass-through and preserve existing cookies and headers.',
      ),
      step(
        'verify',
        'Verify the exclusions',
        'Test an API path and a public asset. The simulator considers GET and HEAD page requests and excludes handlers, framework files, APIs, webhooks and assets. It does not execute your proxy. Review changes to generated routing separately under Check existing setup and test real form submissions after building.',
      ),
    ],
    figure: shot(
      'request',
      'proxy',
      651,
      327,
      'Proxy preview with a product path, a color query and the decision Serve page in Polish.',
      'The language prefix identifies the locale. The request keeps the color parameter.',
    ),
  },
  {
    slug: 'review',
    title: 'Review files and manual merges',
    icon: 'BookOpen',
    description:
      'Use Integration preview to separate generated files from changes that require your judgment.',
    sections: [
      step(
        'files',
        'Expand each entry',
        'For Browser preference or User profile, expand Create to inspect the request module, language resolver and empty catalogs. Update changes an existing file. Review gives manual merge instructions. Choose Download file preview to save i18n-preview.json. Download plan saves your choices separately. Neither download applies changes.',
      ),
      step(
        'manual',
        'Finish a custom integration',
        'When Manual integration needed appears, Create new files only skips every existing file, including Update entries. Follow Finish the integration. Wrap the final Next.js settings once with the next-intl plugin. Keep existing plugins and providers in order, use the request locale for html lang and wrap the body contents with NextIntlClientProvider.',
      ),
      step(
        'check',
        'Validate the result',
        'Choose Run checks again. Custom aliases may need manual verification. Restart Next.js and check a page in each language. Setup undo removes the generated files but leaves your manual edits to revert separately. For a fully supported plan, review the live preview options before Apply changes.',
      ),
    ],
    figure: shot(
      'files',
      'review',
      651,
      1027,
      'Integration preview with Keep next-intl 4.17.2, an expanded empty English catalog and an update to app/layout.tsx.',
      'The runtime is present. The wizard proposes two catalogs and a development preview for this shop.',
    ),
  },
  {
    slug: 'views',
    title: 'Choose pages for Studio',
    icon: 'PanelsTopLeft',
    description: 'Start with a small set of working URLs. You can add more pages after setup.',
    sections: [
      step(
        'select',
        'Select ready pages',
        'On Review, check Set up live preview. Under Studio views, compare each selected URL with your running app. Static pages start selected. Use Clear selection to focus on one journey or Select ready pages to include all complete examples.',
      ),
      step(
        'dynamic',
        'Supply a safe example',
        'For products/[id], enter a public test ID such as 42. For docs/[...slug], enter guide/start. Leave an optional catch-all blank to test its parent page. Select the completed row. Examples go into project files and the downloaded plan. Never enter private tokens or personal data.',
      ),
      step(
        'rescan',
        'Check routing warnings',
        'Verify at least one unique URL. Route groups disappear from URLs. Handlers, private folders, parallel slots and intercepted routes are skipped. Check proxy and rewrite warnings against the app. Use Find pages again after changing routes. Revisit migration review if selected paths change.',
      ),
    ],
    figure: shot(
      'select',
      'views',
      651,
      466,
      'Three selected views with preview URLs on localhost port 3014.',
      'The shop has three static pages. The wizard checks route patterns without fetching records or signing in.',
    ),
  },
  {
    slug: 'launch',
    title: 'Launch and stop Studio',
    icon: 'Terminal',
    description:
      'Run the app and Studio together in a trusted checkout. The setup terminal owns both processes when the wizard launches them.',
    sections: [
      step(
        'ports',
        'Choose separate ports',
        'Before applying, enable Set up live preview. The defaults are 3000 for Next.js and 4400 for Studio. This example uses 3014 and 4414. Avoid port 80 and the wizard port. Check ports tests availability briefly. Free occupied ports yourself or pick another pair.',
      ),
      step(
        'launch',
        'Start the preview',
        'Optionally select Add dev:i18n to package.json. Existing dev:i18n, predev:i18n or postdev:i18n scripts prevent automatic insertion. Review files and choose Apply changes. Once checks pass and you have kept the setup, choose Launch Studio. Open in Studio opens the catalog editor alone.',
      ),
      step(
        'retry',
        'Recover from startup errors',
        'Check the terminal for missing dependencies or build errors. The wizard waits up to 90 seconds for the first selected page without browser cookies. Fix the issue and retry Launch Studio. For protected pages or slower builds, copy the command into another terminal. When the shortcut exists, use the command below.',
        'yarn dev:i18n',
      ),
      step(
        'stop',
        'End the session',
        'Press Ctrl+C in the setup terminal to stop the wizard and its preview. Stop a manually started command in its own terminal. If you change ports later, keep the configured preview origin and the Next.js command in sync.',
      ),
    ],
    figure: shot(
      'launch',
      'launch',
      651,
      368,
      'Launch Studio button and the alternative yarn dev:i18n command for the lamp shop.',
      'Use either the launch button or the terminal command. Running both would compete for the same ports.',
    ),
  },
  {
    slug: 'recovery',
    title: 'Apply, undo and repair setup',
    icon: 'Activity',
    description:
      'Decide whether to keep or undo a setup before saving translations or editing generated files.',
    sections: [
      step(
        'apply',
        'Check the applied files',
        'After Apply changes, read Integration checks. Compare each file with the proposed content. Verify next-intl in dependencies and in the installed modules. Hoisting can require a manual check. Choose Run checks again after repairs. These checks do not start Next.js.',
      ),
      step(
        'recover',
        'Resume after an interruption',
        'Wait for any running package operation to finish. Run init from the same app directory on the same machine under the same account. The wizard reopens the recovery record. Treat local recovery copies as private. If setup is already kept, use Check existing setup to review repairs instead.',
      ),
      step(
        'undo',
        'Choose Undo or Keep',
        'Undo changes restores original files and removes generated files if all affected files still match. A deleted file or edited catalog blocks undo. Save later edits separately and inspect the reported path. Keep changes followed by Forget undo history discards the recovery record and leaves the current files intact. Neither choice uninstalls dependencies.',
      ),
      step(
        'reset',
        'Handle a branch reset',
        'If all original files are back and every generated file is gone, choose Start fresh. The wizard checks the state before clearing the old record. For a partial reset, compare the affected files with your checkpoint first. Keep any unrelated work safe.',
      ),
    ],
    figure: shot(
      'apply',
      'checks',
      651,
      687,
      'Integration checks passing for the runtime, catalogs, configuration, layout and package manifest.',
      'All files match the preview. Launch the app separately to verify its behavior.',
    ),
  },
]
export const setup: Article[] = wizard.map(({ slug, ...content }) => ({
  ...content,
  path: '/docs/setup/' + slug + '/',
  group: 'Setup wizard',
}))

import { screenshots, section, type Article } from './guide'
const shot = screenshots('integrations')
export const integrations: Article[] = [
  {
    path: '/docs/integrations/react/',
    title: 'Connect React and Vite',
    group: 'Integrations',
    icon: 'PanelsTopLeft',
    keywords: 'React Router use-intl SPA createRoot StudioPreview studioVite',
    description:
      'Set up a client-rendered shop, preview a product in two languages and check the production build.',
    sections: [
      {
        ...section(
          'install',
          'Start in the app workspace',
          'Use Node.js 24 or later, React and React DOM 19, Vite 8 and TypeScript. Save your changes first. Run these commands beside the app package.json. Keep use-intl 4 in dependencies. The wizard leaves your package files and lockfile alone.',
        ),
        code: 'yarn add -D dev-i18n-studio@1.7.0\nyarn add use-intl@^4\nyarn dev-i18n-studio init',
      },
      section(
        'project',
        'Check the detected framework',
        'If both frameworks appear, select React + Vite. Choose Continue, use en as the source language and enter pl under Additional languages. Choose Review plan. Already using another runtime? Choose Check existing setup to review compatible JSON files. Keep your existing provider and check message syntax before editing. Studio cannot automatically convert react-i18next plural suffixes.',
      ),
      section(
        'views',
        'Choose a product to preview',
        'Studio reads common React Router declarations. Select /shop and enter 42 for the id in /shop/:id. Use a public example from your own app. Studio saves it in project files. Choose Add manual view for paths the scanner missed. A shop with an empty cart example can use /cart?empty=true. Without a router, keep Home or add your own paths.',
      ),
      section(
        'files',
        'Review the proposed files',
        'Choose Preview files. Expand each row to check the plugin, provider and empty catalogs. Automatic edits expect one createRoot(…).render(…) in src/main.tsx and a literal plugins array in defineConfig in vite.config.ts. Choose Apply changes, then check the result before editing translations. Run init again to undo or keep the changes. Later edits can block undo.',
      ),
      {
        ...section(
          'launch',
          'Inspect a label in both languages',
          'Start the app and open Studio at http://localhost:4400. Select Shop, turn on Inspect and click Coffee. Create the key shop.title with Coffee in English and Kawa in Polish. Review the component replacement. Compare the two languages. Outside Studio the generated provider uses the source language until you connect your own language preference.',
        ),
        code: 'yarn dev-i18n-studio dev -- vite --host localhost --port 5173 --strictPort',
      },
      {
        ...section(
          'custom',
          'Adapt a custom entry point',
          'Place studioVite() before JSX transforms. Keep a stable catalog map and render your own IntlProvider with the locale and messages supplied by StudioPreview. In ordinary builds render IntlProvider directly. A synchronous component can call useTranslations() from use-intl.',
        ),
        code: `// vite.config.ts
import { studioVite } from 'dev-i18n-studio/vite'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [studioVite()] })`,
      },
      {
        ...section(
          'production',
          'Keep inspection in development',
          'Guard both dynamic imports in your preview module. Stop Studio, run yarn vite build and open the result with yarn vite preview. Check that the shop still renders and that it makes no requests to Studio. Run yarn dev-i18n-studio skills context before handing work to an agent. For this shop expect react-vite and use-intl.',
        ),
        code: `// Languages.tsx, beside en.json and pl.json
import type { ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import en from './en.json'
import pl from './pl.json'

const catalogs = { en, pl }
const origin = import.meta.env.I18N_STUDIO_ORIGIN
const Preview = import.meta.env.DEV && origin
  ? (await import('dev-i18n-studio/react')).StudioPreview
  : null
if (import.meta.env.DEV && origin) {
  await import('dev-i18n-studio/inspection.css')
}

type Props = { locale: keyof typeof catalogs, children: ReactNode }

export function Languages({ locale, children }: Props) {
  function render(language: string, messages: typeof en) {
    return (
      <IntlProvider locale={language} messages={messages}>
        {children}
      </IntlProvider>
    )
  }
  return Preview ? (
    <Preview origin={origin} profileLocale={locale} catalogs={catalogs}>
      {render}
    </Preview>
  ) : render(locale, catalogs[locale])
}`,
      },
    ],
    figure: shot(
      'views',
      'react-views',
      651,
      784,
      'A product route with example id 42 and a manual Empty cart view.',
      'Use a real public product ID to turn the route pattern into a working link.',
    ),
    additionalFigures: [
      shot(
        'files',
        'react-files',
        651,
        504,
        'Updates to Vite and main.tsx plus four new configuration, provider and catalog files.',
        'Choose Edit views to change the selection before applying the plan.',
      ),
    ],
  },
  {
    path: '/docs/integrations/next/',
    title: 'Connect Next.js and next-intl',
    group: 'Integrations',
    icon: 'PanelsTopLeft',
    description: 'Use one locale for a server heading, a client button and the Studio inspector.',
    sections: [
      {
        ...section(
          'rules',
          'Enable inspection in development',
          'For an existing App Router project, keep your next-intl plugin and request module. Merge these Turbopack rules into next.config.ts and preserve any existing loaders for the same glob. Install TypeScript 5.4 or newer and restart through the Studio launcher. Wizard-generated live setups already include the integration.',
        ),
        code: "import {studioRules} from 'dev-i18n-studio'\nimport createNextIntlPlugin from 'next-intl/plugin'\n\nconst withNextIntl = createNextIntlPlugin('./src/shared/i18n/request.ts')\nexport default withNextIntl({turbopack: {rules: studioRules()}})",
      },
      {
        ...section(
          'locale',
          'Resolve the locale once',
          'In src/shared/i18n/request.ts start with en.json and pl.json, each containing checkout.title and checkout.pay. Replace the fixed English default with the validated route or profile locale from your app. Keep the lookup inside the request. Both the layout and next-intl use the same request-scoped result.',
        ),
        code: `import {cache} from 'react'
import {getRequestConfig} from 'next-intl/server'
import {getStudioLanguage} from 'dev-i18n-studio/next'
import en from './en.json'
import pl from './pl.json'

const catalogs = {en, pl}
export const resolveRequest = cache(async () => {
  const profileLocale = 'en'
  const state = await getStudioLanguage(profileLocale, ['en', 'pl'] as const)
  return {...state, profileLocale, catalogs, messages: catalogs[state.locale]}
})

export default getRequestConfig(async () => {
  const {locale, messages} = await resolveRequest()
  return {locale, messages}
})`,
      },
      {
        ...section(
          'bridge',
          'Create the development wrapper',
          'Place StudioPreview.tsx beside the request module. Keep inspection styles and the client entry point together so your layout can load them only during Studio development.',
        ),
        code: `'use client'

import 'dev-i18n-studio/inspection.css'
export {Inspection as default} from 'dev-i18n-studio/client'`,
      },
      {
        ...section(
          'layout',
          'Connect the root layout',
          'Merge the following into src/app/layout.tsx. Keep existing providers and parallel route slots. Pass only browser-safe catalogs to the inspector. The app provider uses the selected messages while the inspector needs all original languages.',
        ),
        code: `import {NextIntlClientProvider} from 'next-intl'
import {resolveRequest} from '../shared/i18n/request'

export default async function Layout({children}: {children: React.ReactNode}) {
  const {locale, mode, origin, profileLocale, messages, catalogs} = await resolveRequest()
  let preview = null
  if (process.env.NODE_ENV === 'development' && origin) {
    const {default: Preview} = await import('../shared/i18n/StudioPreview')
    preview = <Preview origin={origin} mode={mode} locale={locale}
      profileLocale={profileLocale} catalogs={catalogs} />
  }
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
          {preview}
        </NextIntlClientProvider>
      </body>
    </html>
  )
}`,
      },
      {
        ...section(
          'server',
          'Translate a server heading',
          'In src/features/checkout/Heading.tsx use getTranslations inside the async Server Component. A literal namespace and key let the loader identify checkout.title.',
        ),
        code: `import {getTranslations} from 'next-intl/server'

export default async function Heading() {
  const t = await getTranslations('checkout')
  return <h1>{t('title')}</h1>
}`,
      },
      {
        ...section(
          'labels',
          'Translate a client button',
          'In src/features/checkout/Pay.tsx call useTranslations under the provider. Render Heading and Pay on your checkout page. The client will receive the same locale as the server.',
        ),
        code: `'use client'

import {useTranslations} from 'next-intl'

export default function Pay() {
  const t = useTranslations('checkout')
  return <button>{t('pay')}</button>
}`,
      },
      {
        ...section(
          'verify',
          'Check development and production',
          'Start dev:i18n. Turn on Inspect and select the heading and button in turn. Switch the preview language and verify both change together. Then build normally without the Studio launcher. Inspect generated HTML and browser bundles for data-i18n-key, data-i18n-static and i18n:select. These development markers should be absent.',
        ),
        related: '/docs/reference/config/',
      },
    ],
    figure: screenshots('workspace')(
      'verify',
      'inspector',
      1600,
      1000,
      'Studio showing the selected shop label and its translation in the inspector.',
      'Use the inspector to confirm the full key and language behind a rendered label.',
    ),
  },
  {
    path: '/docs/integrations/catalogs/',
    title: 'Organize feature catalogs',
    group: 'Integrations',
    icon: 'ListTree',
    description: 'Give checkout its own files while keeping common actions in the shared catalog.',
    sections: [
      {
        ...section(
          'paths',
          'Assign ownership in the app configuration',
          'Back up existing catalogs. Add these fields to i18n-studio.config.ts. The first segment of checkout.pay routes it to the checkout directory. A key such as common.cancel stays in shared messages. The groups field only organizes the interface.',
        ),
        code: "messages: 'src/shared/i18n',\nfeatureCatalogs: {checkout: 'src/features/checkout/i18n'},\ngroups: {Payment: ['checkout']}",
      },
      {
        ...section(
          'tree',
          'Create one file per language in each directory',
          'Move the contents of the old checkout object out of each shared file. Remove that object from shared messages. A feature file begins with pay at its root. Start empty files with {} and keep each directory inside the application.',
        ),
        code: 'src/shared/i18n/en.json             {"common":{"cancel":"Cancel"}}\nsrc/shared/i18n/pl.json             {"common":{"cancel":"Anuluj"}}\nsrc/features/checkout/i18n/en.json  {"pay":"Pay"}\nsrc/features/checkout/i18n/pl.json  {"pay":"Zapłać"}',
      },
      {
        ...section(
          'merge',
          'Reassemble the runtime catalog',
          'The wizard generates this merge for new installations. In a custom app load each feature under its namespace for both the app and the preview. Repeat for each language. Restart Studio and run doctor to check ownership.',
        ),
        code: "import shared from './en.json'\nimport checkout from '../../features/checkout/i18n/en.json'\n\nexport const en = {...shared, checkout}",
      },
      {
        ...section(
          'review',
          'Check the destination before saving',
          'In Add key enter checkout.receipt and supply an English label. Choose Preview changes. The destination should be src/features/checkout/i18n/en.json. If the shared file appears, check the exact first segment and confirm Studio loaded the right config.',
        ),
        related: '/docs/translations/table/',
      },
    ],
  },
  {
    path: '/docs/integrations/profiles/',
    title: 'Connect profile and session data',
    group: 'Integrations',
    icon: 'Languages',
    description:
      'Read the current user’s language on the server and save a preference only after an explicit choice.',
    sections: [
      {
        ...section(
          'reader',
          'Provide a server reader',
          'Choose User profile in Languages. With TypeScript installed, select a named, zero-argument server function such as getUserLocale in server/session.ts. Give it an explicit return type. This example assumes an app-owned getSession function. Read each request separately.',
        ),
        code: 'export async function getUserLocale(): Promise<string | null> {\n  const session = await getSession()\n  return session?.user?.locale ?? null\n}',
      },
      section(
        'choose',
        'Check the generated adapter',
        'The wizard creates getProfileLocale.ts next to the request module. Connect manually later returns null until wired. A supported profile language wins over NEXT_LOCALE, browser preference and the default. Keep Save profile language on Read only unless your app implements persistence.',
      ),
      {
        ...section(
          'write',
          'Connect an explicit settings action',
          'Select a writer with the signature below. Its implementation must check the current session, authorize the update and persist it for that user only. Return false for a guest or denied update. The generated saveProfileLocale helper validates supported codes. Call it from your settings form’s server action. Visits and simulations do not invoke it.',
        ),
        code: "// App-owned writer signature\nexport declare function saveUserLocale(locale: string): Promise<boolean>\n\n// Inside the settings action, after importing the generated helper\nconst saved = await saveProfileLocale(form.get('locale'))\nif (!saved) throw new Error('Could not save your language preference.')",
      },
      section(
        'session',
        'Test account and organization boundaries',
        'Try a guest with a Polish cookie, sign in with a Swedish profile and sign out. Verify Polish returns for the guest. For mixed routes using the SaaS preset, test /app with a forced English organization, then switch organizations. Verify the forced preference wins only where configured. Keep credentials, session tokens and account identifiers out of preview samples and language forms.',
      ),
    ],
    figure: shot(
      'choose',
      'profiles',
      651,
      302,
      'Profile reader and writer selectors pointing to named exports in server/session.ts.',
      'Studio recognizes signatures. Your application controls the session, permission checks and storage.',
    ),
  },
  {
    path: '/docs/integrations/workspaces/',
    title: 'Shared packages',
    group: 'Integrations',
    icon: 'PanelsTopLeft',
    description:
      'Include a navigation component outside the app workspace while keeping translation files in the app.',
    sections: [
      section(
        'select',
        'Choose a package',
        'Run init inside apps/store. Open Project → Shared packages, check @shop/ui and choose Save packages. In an existing installation, open Settings → Shared packages. The app always stays in scope. Sibling packages start unchecked.',
      ),
      {
        ...section(
          'file',
          'Check the saved scope',
          'Studio immediately saves i18n-studio.workspaces.json inside the app. Paths are relative to the monorepo root. Undoing setup leaves these choices intact. Discovery supports npm and Yarn workspace arrays, Yarn workspaces.packages and simple pnpm workspace block lists. Each package needs a name. Linked directories and build output are skipped.',
        ),
        code: '{ "packages": ["packages/ui"] }',
      },
      section(
        'verify',
        'Verify the source path',
        'Scan project text again. Check that “Store home” points to @workspace/packages/ui/src/Nav.tsx. Restart Studio and Next.js after changing a live selection. Inspect requires Next.js to compile eligible package source through the Studio rule. For prebuilt output or dropped markers, inspect the source via Project health.',
      ),
      section(
        'boundaries',
        'Check every consumer',
        'The shared component can change for several apps while only this app’s catalogs receive the new key. Check that the package resolves next-intl and each consumer has its provider and messages. Complete pending reviews and undo operations before unchecking a package and saving again.',
      ),
    ],
    figure: shot(
      'select',
      'workspaces',
      520,
      404,
      'Shared packages picker showing @shop/ui selected before saving the workspace scope.',
      'Choose the package that owns the component. Keep Studio installed in the Next.js application.',
    ),
    additionalFigures: [
      shot(
        'verify',
        'source',
        651,
        455,
        'Store home found at the workspace-relative path packages/ui/src/Nav.tsx in the project scan.',
        'The @workspace prefix distinguishes the shared source from files in apps/store.',
      ),
    ],
  },
  {
    path: '/docs/integrations/ssh/',
    title: 'Studio over SSH',
    group: 'Integrations',
    icon: 'Terminal',
    description:
      'Run the project remotely and open Studio in the local browser through private port forwards.',
    sections: [
      {
        ...section(
          'wizard',
          'Start the wizard remotely',
          'Run the command in the remote app directory. In VS Code Remote SSH open Ports and privately forward 4401 to the same local number. Open http://localhost:4401 on your computer. The wizard also accepts 127.0.0.1 on that port.',
        ),
        code: 'yarn dev-i18n-studio init --port 4401 --no-open',
      },
      {
        ...section(
          'preview',
          'Forward all three services',
          'Choose Studio port 4410 and Next.js port 3010 in this example. Forward those ports too. Check ports tests the remote host only. Check availability locally before applying. Keep the editor and embedded page on the exact configured hostnames.',
        ),
        code: 'Local browser            Remote host\nlocalhost:4401   → SSH → 127.0.0.1:4401   Wizard\nlocalhost:4410   → SSH → localhost:4410   Studio\nlocalhost:3010   → SSH → localhost:3010   Next.js',
      },
      {
        ...section(
          'shell',
          'Use an OpenSSH terminal instead',
          'Run this on the local computer with your own SSH destination. Keep the tunnel open while using the wizard and Studio. Use private loopback forwards. Studio has no sign-in screen.',
        ),
        code: 'ssh -N -o ExitOnForwardFailure=yes -L 4401:127.0.0.1:4401 -L 4410:localhost:4410 -L 3010:localhost:3010 your-host',
      },
      {
        ...section(
          'ports',
          'Identify the failing hop',
          'In a loopback test, forwarding 4401 to 4401 returned HTTP 200. Mapping local 4403 to remote 4401 returned HTTP 403. If a number is busy, choose a free number at both ends and restart with matching settings. If only the embedded app fails, check the Next.js forward. Files and recovery copies stay on the remote machine.',
        ),
        related: '/docs/troubleshooting/connection/',
      },
    ],
  },
]

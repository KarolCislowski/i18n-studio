import type { Article } from './guide'

type Step = [title: string, instruction: string, result: string, code?: string]
function tutorial(
  slug: string,
  title: string,
  guides: string[],
  description: string,
  transcript: string,
  start: string,
  steps: Step[],
  recovery: string,
): Article {
  return {
    path: '/learn/' + slug + '/',
    group: 'Learn',
    icon: 'GraduationCap',
    title,
    description,
    lesson: { slug, transcript, tasks: steps.map((s) => s[2]) },
    sections: [
      { id: 'start', title: 'Before you start', text: start },
      ...steps.map(([name, text, , code], i) => ({
        id: 'step-' + (i + 1),
        title: i + 1 + '. ' + name,
        text,
        ...(code ? { code } : {}),
        related: '/docs/' + guides[i] + '/',
      })),
      { id: 'recovery', title: 'If something goes wrong', text: recovery },
    ],
  }
}
const playground =
  'Use a disposable clone of the i18n Studio repository with Node.js 24 and pnpm 12.18.0. Run pnpm install --frozen-lockfile --ignore-scripts and pnpm dev:i18n from the root. Open Studio and choose Swedish for the preview. '
const checkout =
  playground +
  'Open Checkout under Views. The examples use the catalogs from tests/e2e/fixtures in apps/playground-next/src/shared/i18n. Start each exercise with fresh copies.'
const lamps =
  'Use a fresh copy of tests/cli/shop from the Studio repository. Complete the existing app tutorial through Keep changes. Stay in the wizard before launching Studio. Save a snapshot of the configured shop including its new catalogs.'
const workspace =
  'Use a private workspace with apps/* and packages/* in the root workspaces array. Put the Lamps fixture in apps/store. Run setup there with English, Polish and live preview enabled. '
export const lessons = [
  tutorial(
    'first-preview',
    'Your first five minutes',
    ['workspace/tour', 'workspace/inspect', 'translations/edit', 'translations/history'],
    'Shorten a Swedish button label, see the change on the product page and restore the original.',
    'Inspect highlights the Duna button. The editor shows Lägg i varukorgen. Saving Lägg i korgen shortens the button. Undo save brings the original wording back.',
    playground + 'Choose Product details in Views to open the Duna coffee page.',
    [
      [
        'Find the product',
        'Check that Studio says Connected. Find Lägg i varukorgen under the product details. Leave the basket empty.',
        'Duna is open in Swedish.',
      ],
      [
        'Inspect the button',
        'Turn on Inspect. Click the button once. Read the selected key and confirm that the Translation field contains the same Swedish text.',
        'The inspector shows Lägg i varukorgen.',
      ],
      [
        'Shorten the label',
        'Enter Lägg i korgen and choose Save changes. Watch the button update and check the change in sv.json. This writes to disk.',
        'The shorter wording appears in the preview.',
      ],
      [
        'Restore the original',
        'Choose Undo save before making any more edits. Check the label and compare the Swedish catalog with your starting copy.',
        'The original button and catalog are back.',
      ],
    ],
    'If the button adds a bag, enable Inspect first. If another save changed the file, review File history and the current diff before restoring anything.',
  ),
  tutorial(
    'existing-app',
    'Internationalize an existing Next.js app',
    ['setup/detect', 'setup/dependencies', 'setup/review', 'setup/launch'],
    'Generate the first two catalogs for a lamp shop and open the connected preview.',
    'The wizard expands en.json in the plan. Apply changes opens the integration checks. Keep changes and Forget undo history finish setup and reveal the launch controls.',
    'Copy tests/cli/shop from the Studio repository outside the workspace. Use Node.js 24, Yarn 4.18 and nodeLinker set to node-modules in .yarnrc.yml. Save the original directory before installing dependencies.',
    [
      [
        'Identify the project',
        'From the copied directory install the development tool and runtime, then start setup. Check that the wizard shows lamp-shop and App Router.',
        'The wizard recognizes lamp-shop.',
        'yarn add -D dev-i18n-studio@1.2.0\nyarn add next-intl@4.17.2\nyarn dev-i18n-studio init',
      ],
      [
        'Choose languages',
        'Continue with English as source and default. Enter pl under Additional languages, keep Browser preference and choose Review plan. Check that Runtime dependency keeps next-intl 4.',
        'The plan keeps the installed runtime.',
      ],
      [
        'Read the proposed files',
        'Enable Set up live preview with Next.js on 3014 and Studio on 4414. Add dev:i18n to package.json. Keep Home selected. Expand the two empty catalogs, request module, layout and configuration. Apply changes and inspect the checks and file diff.',
        'The shop has shared/i18n/en.json and pl.json.',
      ],
      [
        'Start both servers',
        'When satisfied choose Keep changes and confirm Forget undo history. This ends setup undo. Choose Launch Studio and leave the terminal open. Check localhost:4414 for Connected and the Lighting heading from localhost:3014.',
        'The connected preview shows Lighting.',
      ],
    ],
    'If checks fail, leave recovery available and inspect the flagged files. Undo changes before further edits or restore your copy after stopping both servers. Restore dependencies separately.',
  ),
  tutorial(
    'first-component',
    'Translate your first component',
    ['migration/detect', 'migration/replace', 'translations/create'],
    'Replace Preorder in JSX and verify the English and Polish catalogs together.',
    'The scan is filtered to Preorder. The form pairs actions.preorder with Zamów w przedsprzedaży. Review replacement shows the proposed edits before Apply replacement writes them.',
    lamps,
    [
      [
        'Locate the button',
        'Choose Scan project text. In Filter by text, file or category enter Preorder. Open the match under Floor lamp in features/catalog.tsx.',
        'The match belongs to the floor lamp button.',
      ],
      [
        'Review the translator',
        'Enter actions.preorder as Translation key and Zamów w przedsprzedaży as Translation (pl). Choose Review replacement. Look for the translator import and binding in the component and the call inside the button.',
        'The preview calls the translator inside the button.',
      ],
      [
        'Check all three files',
        'Choose Apply replacement. Open features/catalog.tsx and follow the key into shared/i18n/en.json and pl.json. Confirm the button still has the same surrounding markup.',
        'Both catalogs and the component agree on actions.preorder.',
        "t('actions.preorder')\nen → Preorder\npl → Zamów w przedsprzedaży",
      ],
    ],
    'If you only see a catalog change, check the selected occurrence and translator scope. Rescan after external edits. Restore the component and both catalogs together to retry.',
  ),
  tutorial(
    'shared-copy',
    'Clean up repeated translations',
    ['migration/repeated', 'migration/usage', 'migration/split'],
    'Give two product buttons one translation while keeping the cart wording independent.',
    'Three Add to cart matches appear. Select Button (2) checks the two product buttons. The review lists two replacements. Applying them links both to actions.add.',
    lamps,
    [
      [
        'Compare the three matches',
        'Scan project text, expand Review repeated text and choose Add to cart with three occurrences. Read each file and UI role. Choose Select Button (2) and leave features/cart.tsx unchecked.',
        'Only the catalog and product buttons are checked.',
      ],
      [
        'Write the shared wording',
        'Enter actions.add under Shared key and Dodaj do koszyka in Translation (pl). Choose Review 2 occurrences. Confirm both calls use the same key before choosing Apply 2 replacements.',
        'Studio reports two linked occurrences.',
      ],
      [
        'Inspect the remaining copy',
        'Compare features/catalog.tsx and features/product.tsx with the snapshot. Both should call the same translator key. Check that features/cart.tsx has no diff. Rescan to find the remaining literal.',
        'The cart file is unchanged.',
      ],
    ],
    'If a button later needs different wording, split its usage into a separate key. To undo the exercise, restore both components and the affected catalogs from the same snapshot.',
  ),
  tutorial(
    'cart',
    'Translate a shopping cart',
    ['messages/variables', 'messages/plurals', 'messages/numbers', 'messages/samples'],
    'Preview a Polish quantity and a Swedish price without saving sample values.',
    'The inspector switches to Polish and renders 22 produkty. Back in Swedish, the amount and currency samples show 13,5 EUR on the page. Reset preview restores 99 SEK.',
    checkout,
    [
      [
        'Pick the quantity',
        'Select views.checkout.itemCount on the left. Set Editing language to Polish and leave the app preview in Swedish.',
        'The editor shows Polish forms beside the Swedish page.',
      ],
      [
        'Check the plural branch',
        'Try counts 1, 5 and 22 in Preview count. Read the active branch for each. The integer 22 picks few and renders 22 produkty.',
        'The few form displays 22 produkty.',
      ],
      [
        'Test the price',
        'Switch Editing language back to Swedish. Choose views.checkout.price. Enter 13.5 for amount and EUR for currency. Choose Show in app. The comma follows Swedish formatting. No exchange rate is applied.',
        'The app displays 13,5 EUR.',
      ],
      [
        'Clear the samples',
        'Choose Reset preview and check the price again. Compare sv.json and pl.json with the starting files. You can leave the editor without saving.',
        'The price is 99 SEK again and both files are unchanged.',
      ],
    ],
    'If the sample stays in the inspector, check that the preview and editing languages match and the key is visible. Reset preview before switching examples.',
  ),
  tutorial(
    'launch',
    'Introduce German in a live store',
    ['languages/add', 'languages/draft', 'workspace/compare', 'languages/activate'],
    'Compare an Austrian German draft with English and decide when to activate it.',
    'Compare shows Startseite beside Store home. Settings opens the activation report with two messages awaiting review. In this disposable shop Apply changes and Keep changes demonstrate activation with outstanding reviews.',
    workspace +
      'Use two keys, nav.home and nav.sale, in the home link and sale heading. Set their English values to Store home and Sale and Polish values to Strona sklepu and Wyprzedaż. Launch Studio.',
    [
      [
        'Create the regional draft',
        'Open Settings → Languages → Add language. Search for de-AT, the German locale for Austria. Choose de for general German if no regional distinction is required. Start from pl for this exercise. Review changes, apply and keep.',
        'The Austrian German draft has two copied messages.',
      ],
      [
        'Edit the draft',
        'Restart Studio and Next.js with yarn dev:i18n. Select de-AT under Preview language. Inspect Strona sklepu, replace it with Startseite and save. Exit Inspect.',
        'The draft home link reads Startseite.',
      ],
      [
        'Compare the storefronts',
        'Choose Compare and set the second preview to English. Check Startseite against Store home. The sale heading still contains Polish copy. Close Compare.',
        'I found the outstanding sale heading.',
      ],
      [
        'Make the release decision',
        'In Settings → Languages choose Activate for de-AT. Expand Needs review (2). The demo deliberately shows 0 / 2 approved. Only in this disposable copy, choose Apply changes and Keep changes to see the activation result. For a live store, translate and review outstanding entries first. Restart to load the new configuration. Deployment is separate.',
        'I reviewed readiness and the activation result.',
      ],
    ],
    'If the draft is missing, verify the project and restart both processes. Resolve blocking checks first. To withdraw a language after activation, review the archive plan and retain its catalog.',
  ),
  tutorial(
    'handoff',
    'Work with a translator',
    ['translations/table', 'transfer/export', 'transfer/import', 'translations/changes'],
    'Send a translator one namespace, accept an addition and protect the current payment label.',
    'The Polish ui export downloads as JSON. The returned file proposes two edits. With Missing only cleared, the replacement stays unchecked and Apply 1 change imports the addition.',
    checkout,
    [
      [
        'Record the source',
        'Open Translation table → Track source changes → Save baseline. Choose namespace ui and Polish as Review language. Verify that ui.checkout.pay reads Zapłać.',
        'The Swedish baseline and Polish scope are set.',
      ],
      [
        'Prepare the return file',
        'Open Import & export. Choose JSON and Download. Keep the original and edit a copy. Inside ui, set checkout.pay to Kup teraz and add new with the value Nowy. Preserve the remaining entries.',
        'The returned file contains only the intended edits.',
      ],
      [
        'Accept one change',
        'Choose the returned JSON under Translation file. Clear Missing only and choose Review import. Select ui.new and leave ui.checkout.pay unchecked. Choose Apply 1 change. Verify Nowy was added and Zapłać survived.',
        'Only the addition was written.',
      ],
      [
        'Review a source change',
        'Close the table. In sv.json change ui.checkout.pay to Betala nu. Reopen the table, choose Polish, filter by Source changed and open Source changed · sv. Look for the added word nu before deciding on a new translation.',
        'The source comparison highlights nu.',
      ],
    ],
    'If the proposed count is wrong, cancel and check language and namespace. Restore your saved catalogs and baseline metadata together before repeating the exercise.',
  ),
  tutorial(
    'production',
    'Prepare for production',
    ['quality/pseudo', 'quality/health', 'quality/diagnostics', 'quality/ci'],
    'Stress a phone layout, fill a missing translation and make a new hardcoded label fail a check.',
    'Mobile preview shows expanded labels and then right-to-left layout. Switching the simulation off restores direction. Project health opens the project report.',
    checkout +
      'Add a top-level notice with value Stängt only to sv.json. Run commands in apps/playground-next. Use a fresh baseline filename.',
    [
      [
        'Stress a small screen',
        'Choose Mobile preview. Under Pseudolocalization try longer text and right-to-left layout. Check clipped buttons, ordering and spacing. Turn simulation off and verify the original direction.',
        'The layout returns to its original direction.',
      ],
      [
        'Find the gap',
        'Open Project health. Look under Polish missing translations for notice. A visible source fallback can hide a missing target. Close the report.',
        'I found notice in the missing Polish entries.',
      ],
      [
        'Supply Polish copy',
        'Open Translation table. Choose Polish under Review language, filter by Missing and edit notice. Enter Zamknięte and choose Create. Confirm pl.json now contains the entry.',
        'The Polish catalog contains Zamknięte.',
      ],
      [
        'Prove the check catches new issues',
        'Run the first command. Then create src/Notice.tsx with the sample below and run the second command. Look for Closed today and exit code 1. Keep the original baseline for comparison.',
        'The check reports the newly introduced text.',
        'pnpm exec dev-i18n-studio check --write-baseline baseline.json\n\n// src/Notice.tsx\nexport function Notice(){return <p>Closed today</p>}\n\npnpm exec dev-i18n-studio check --baseline baseline.json',
      ],
    ],
    'If nothing appears, check the working directory and source paths. Remove the disposable probe and rerun against the same baseline. Restore the demo catalogs and set aside the test baseline.',
  ),
  tutorial(
    'monorepo',
    'Work in a monorepo',
    ['integrations/workspaces', 'migration/replace', 'integrations/catalogs'],
    'Reach a shared navigation component and keep its messages in the consuming app.',
    'Shared packages lists @shop/ui. After saving the selection, the scan finds Store home under @workspace. Reviewing and applying nav.home updates the shared link and the shop catalogs.',
    workspace +
      'Keep the wizard open. Give packages/ui/package.json the name @shop/ui. In packages/ui/src/Nav.tsx render a link with the literal Store home. Save copies of both packages.',
    [
      [
        'Include the package',
        'Open Shared packages. Check @shop/ui, choose Save packages and close settings. Confirm only the intended package was selected.',
        'The workspace selection includes @shop/ui.',
      ],
      [
        'Inspect the shared path',
        'Choose Scan project text and filter by Store home. Follow the @workspace path to Nav.tsx. Select Store home and enter nav.home with the Polish value Strona sklepu.',
        'The result points outside apps/store to the correct link.',
      ],
      [
        'Verify the boundary',
        'Review replacement and apply it. Inspect the translator in Nav.tsx and nav.home in both catalogs under apps/store/shared/i18n. Before shipping, check next-intl resolution and the provider in every consuming app.',
        'The shared source and both app catalogs changed.',
      ],
    ],
    'If the package is absent, check the root workspace patterns and package name. Deselecting a package changes scan scope. Restore the shared component and app catalogs separately to revert edits.',
  ),
  tutorial(
    'remote',
    'Work over SSH',
    ['reference/privacy', 'integrations/ssh', 'troubleshooting/connection'],
    'Reach a private setup wizard over SSH and diagnose a rejected port mapping.',
    'Through the working tunnel the lamp-shop wizard opens Scan project text. Filtering Add to cart returns three matches. Changing the filter to Preorder isolates one button.',
    'Use a disposable SSH host you control with Node.js 24 and a copy of tests/cli/shop. Install dev-i18n-studio@1.2.0 there with yarn add -D. Keep the wizard private. The recording uses OpenSSH on loopback with two addresses on one machine.',
    [
      [
        'Start the remote wizard',
        'From the remote shop directory run the command below. Keep the process running and confirm the printed port. Files and recovery data remain on that host.',
        'The remote wizard listens on port 4401.',
        'yarn dev-i18n-studio init --port 4401 --no-open',
      ],
      [
        'Connect from your computer',
        'Replace your-host with your SSH destination. Run this in a local terminal and open http://localhost:4401. Check for lamp-shop. Scan project text and filter by Add to cart.',
        'The forwarded wizard shows three matches.',
        'ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:4401:127.0.0.1:4401 your-host',
      ],
      [
        'Recognize a mismatched port',
        'In the rehearsal a forward from local 4403 to remote 4401 returned HTTP 403. Restoring local 4401 returned HTTP 200. If a port is busy, choose a free number on both ends and restart the wizard and tunnel. Filter by Preorder to verify the scan works.',
        'The matching ports let me inspect Preorder.',
      ],
    ],
    'For a refused connection verify both processes. To open a live preview, privately forward Studio and Next.js on their respective matching ports too. Stop the tunnel and wizard with Ctrl+C when finished.',
  ),
  tutorial(
    'media',
    'Compare localized brewing guides',
    ['workspace/routes', 'media/library', 'media/library'],
    'Check that Duna shows the right recipe card in Swedish and Polish without changing the product.',
    'The Swedish Duna page shows Kaffe and Bryggtid on the espresso card. The presenter selects Polish in Preview language. The same card now reads Kawa and Czas parzenia. In Media Library, Compare opens both images for shop.brew.espresso. Each column shows Exact.',
    playground +
      'Use the development checkout with media support planned for 1.3. The 1.2 package does not include this exercise.',
    [
      [
        'Find the Swedish card',
        'Choose Coffee shop in Views. With Inspect off, open Duna and scroll to Bryggtips. Read the labels above the text recipe.',
        'The Swedish card shows 18 g of coffee and 36 g of espresso.',
      ],
      [
        'Switch the preview',
        'Select Polish in Preview language. Look under Wskazówki parzenia. Compare the time on the illustration with the sentence below it.',
        'The card says Czas parzenia and the recipe still calls for 25–30 seconds.',
      ],
      [
        'Verify the sources',
        'Open Media Library. In the shop.brew.espresso row, choose Compare. Set Left language to sv and Right language to pl. Check the labels and file paths.',
        'Both columns show Exact and point to different espresso.png files.',
      ],
    ],
    'If you see a filter recipe, return to Duna. If the image is missing, choose Reload media and check Media Health. Verify that public/media/sv and public/media/pl both contain espresso.png. This exercise leaves your files unchanged.',
  ),
]

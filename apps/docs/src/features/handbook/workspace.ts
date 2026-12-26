import { screenshots, section, type Guide } from './guide'

const shot = screenshots('workspace')
const topics: Guide[] = [
  {
    slug: 'tour',
    title: 'Workspace overview',
    icon: 'PanelsTopLeft',
    description:
      'Start with the page your visitors see. These examples use a Swedish coffee shop with Polish translations and a separate checkout demo.',
    sections: [
      section(
        'views',
        'Browse views',
        'Open Coffee shop in Views and wait for Connected. The storefront in the middle runs the app. Follow a product link with Inspect off. The address above the preview changes with the page. Return with the arrow beside the address.',
      ),
      section(
        'help',
        'Try a sample translation',
        'In Studio 1.2, open the question mark in the top bar and select Try Studio. Click Checkout, type a translation and check the sample preview. Finish discards the sample. You can repeat this exercise at any time. A dot marks the first visit or a version change. Open What’s new to review the highlights. Closing Help clears the dot for this version in the current browser when local storage is available.',
      ),
      section(
        'guides',
        'Find a guide from Studio',
        'Type ? first five minutes in the command palette and press Enter to open the tutorial in a new tab. Search runs locally. Only the selected page opens, without your search terms. Set I18N_STUDIO_DOCS_ORIGIN=off before starting Studio to hide external links and guide results. Practice and release highlights still work.',
      ),
      section(
        'commands',
        'Open the command palette',
        'Select the magnifying glass in the top bar or press Ctrl+K (⌘K on Mac). The shortcut works in floating and docked tools when Studio has focus outside a form field or modal dialog. If you are typing or using the embedded app, click the magnifying glass. Type a view name, path, translation key or action. Try /shop, ui.common.pay or Translation table. Use the arrow keys and Enter to choose a result, or Escape to return to the previous control.',
      ),
      section(
        'keys',
        'Find visible keys',
        'Look below Views for Translations. Choose View to list keys detected on the current page. Select a key to highlight its matching element. The Inspector on the right shows the catalog values and the file you would edit.',
      ),
      section(
        'preview',
        'Test the layout',
        'Choose Preview language in the top bar to see another translation. Use the desktop, tablet and phone controls directly above the preview to change its width. Look for navigation labels that wrap or cover a neighboring button.',
      ),
      section(
        'theme',
        'Choose a Studio theme',
        'In Studio 1.2, use the theme selector in the top bar of Studio or the setup wizard. System follows changes to your device settings. Choose Light or Dark to override it. The preview keeps its own appearance. Your browser remembers the choice for the current origin when storage is available. A wizard launched on a different port starts with System.',
      ),
      section(
        'panels',
        'Make room for the app',
        'Use Toggle catalog to hide the left panel and Toggle inspector to hide the right one. Select the same controls to bring them back. Hiding the Inspector preserves unfinished edits in this tab. Inspecting a label opens the Inspector again.',
      ),
      section(
        'tools',
        'Work with several tools',
        'In Studio 1.6, open Project health and choose Dock Project health. Open Key usage and dock it too. Both tools share the right panel with Inspector. Select a tab to switch tools. Scroll the tab strip if you have more tabs than fit. Drag tabs to reorder them or use Ctrl+Shift with a left or right arrow. Switching tabs preserves unfinished work. Reloading Studio clears drafts.',
      ),
      section(
        'floating',
        'Keep an editor beside the preview',
        'Choose Detach Inspector beside the Inspector heading. Move the window by its title and resize it from an edge. Minimize it to reveal the preview, then select Restore Inspector at the bottom of Studio. Dock it again with the title bar button or drag its title to the right edge. Closing the floating Inspector returns it to the panel. Media Library, File history, Find repeated text, Agent Review, Formats, Locale simulator, Translation table, Settings, Favorites and recent activity, and Help also support docking. Tools opened inside another dialog stay with that task.',
      ),
      section(
        'layout',
        'Customize the workspace',
        'In Studio 1.2, drag either divider or open Workspace layout in the top bar and adjust the width sliders. With a divider focused, use Left or Right to move it by 10 pixels. Hold Shift for one pixel. Home and End select the minimum and maximum panel widths. In a catalog without a preview, one divider separates the catalog and Inspector. Narrow windows use automatic sizing.',
      ),
      section(
        'presets',
        'Choose a workspace preset',
        'In Studio 1.6, open Workspace layout. Translation puts Formats below Inspector. Media puts Media Library below Inspector. Review pairs Project health with File history. Focus hides both side panels. Default brings back both panels with Inspector selected. Presets dock your open tools as tabs so you can return to unfinished work. Media and Focus require an app preview.',
      ),
      section(
        'split',
        'Stack two tools',
        'Dock at least two tools. In Workspace layout, choose a Lower panel. Select a different tab to change the upper tool. Selecting the lower tool’s tab swaps the two. Drag the horizontal divider or focus it and press Up or Down to move it by five percentage points. Hold Shift for one point. Home and End set the upper tool to 25% or 75%. Choose No split to return to a single tool. The browser remembers the split for this project when storage is available.',
      ),
      section(
        'pin',
        'Keep the current inspection',
        'Select a translation or a media source. Turn on Pin inspection in Workspace layout. Clicks in Inspect mode leave that selection in place. Choose Unpin inspection in the top bar to resume following clicks. Selecting another catalog key or navigating to another page also releases the pin.',
      ),
      section(
        'peek',
        'See the preview without covering it',
        'Choose Peek preview from Workspace layout, then End peek to restore the panels and floating windows. You can also hold Alt+P while Studio has focus and release either key to return. Escape ends Peek when Studio has focus. The shortcut leaves typing fields and modal dialogs alone.',
      ),
      section(
        'density',
        'Save or reset the layout',
        'Turn on Compact mode to reduce spacing. The browser remembers panel widths, visibility and density for this address and port when storage is available. Reset layout clears the split and pin, then restores both panels, automatic widths and normal spacing. Open tools remain available as tabs. Your Studio theme stays the same.',
      ),
    ],
    additionalFigures: [
      shot(
        'help',
        'practice',
        500,
        502,
        'Practice translation in Help with a Polish checkout label.',
        'Type a translation to update the sample preview. Finish discards the exercise.',
      ),
      shot(
        'commands',
        'commands',
        580,
        176,
        'Command palette with handbook results for plural forms.',
        'Start with ? to show only guides and tutorials. Press Enter to open the selected page.',
      ),
      shot(
        'theme',
        'theme',
        1600,
        1000,
        'Dark Studio controls around the light Checkout preview.',
        'Studio follows the selected theme while the app keeps its own colors.',
      ),
      shot(
        'layout',
        'layout',
        280,
        439,
        'Workspace layout showing five presets, Peek preview, inspection pinning and panel width controls.',
        'Adjust the catalog and Inspector independently. Reset layout returns to the default widths.',
      ),
      shot(
        'split',
        'split',
        384,
        1538,
        'Inspector showing the Swedish checkout title above a filtered Media Library.',
        'Drag the divider between tools to give the editor or the asset list more room.',
      ),
    ],
    figure: shot(
      'views',
      'overview',
      1600,
      1000,
      'Swedish coffee catalog between the Views sidebar and the Inspector.',
      'Selecting Coffee shop opens the storefront. The View filter lists the keys detected on this page.',
    ),
  },
  {
    slug: 'routes',
    title: 'Navigate views and history',
    icon: 'ListTree',
    description:
      'Open a configured view or try an application address without adding a permanent entry.',
    sections: [
      section(
        'filter',
        'Find a saved view',
        'In a large project, expand a group such as /shop in Views. Scroll the route list independently of Translations. Enter coffee in Filter views to match a name, or /shop/duna to find Product details by path. Clear the filter to see the selected route in its group.',
      ),
      section(
        'address',
        'Navigate with the keyboard',
        'Focus Preview address. Recent addresses appear before configured views. Type shop, use the arrow keys to highlight a suggestion and press Enter. Escape cancels the edit. The current tab remembers up to ten distinct previous addresses, including their queries and fragments. Reloading Studio clears recent suggestions.',
      ),
      section(
        'direct',
        'Try an unsaved address',
        'Enter /shop/luna?size=250#notes and press Enter without highlighting a suggestion. You can also paste a URL with the same protocol, host and port as the configured app. Studio opens the path without changing Views. The field is read-only in external mode.',
      ),
      section(
        'favorites',
        'Pin views and keys',
        'In Studio 1.2, select the star beside a configured view or catalog key. Open Favorites and recent activity from the sidebar or command palette. Choose a favorite to open its view or key, or select its star again to unpin it. The recent lists show up to ten configured views, keys saved in the Inspector or created in Add key, and keys opened in the Inspector.',
      ),
      section(
        'resume',
        'Resume your session',
        'Studio remembers the last configured view and your preview language choice in this browser for the current Studio address, port and catalog directory. Only view identifiers, key names and language preferences are saved. A custom address stays in session memory and does not replace your last configured view. Clear recent activity resets the recent lists and preview navigation history while keeping favorites and language preferences. If browser storage is blocked, favorites last until you reload.',
      ),
      section(
        'history',
        'Branch from a previous page',
        'Open Coffee shop, follow a product link and choose Back. Forward returns to the product. Go Back once more and open Shopping cart. This starts a new branch and clears Forward. Revisiting a page can reset unsaved form input.',
      ),
    ],
    additionalFigures: [
      shot(
        'favorites',
        'activity',
        560,
        608,
        'Pinned Checkout view and payment key in Favorites and recent activity.',
        'Return to a pinned view or key even after clearing recent activity.',
      ),
    ],
    figure: shot(
      'address',
      'routes',
      1600,
      1000,
      'Preview address filtered by shop with a highlighted suggestion above the coffee catalog.',
      'Use the arrow keys to choose a matching view before pressing Enter.',
    ),
  },
  {
    slug: 'preview',
    title: 'Change the preview',
    icon: 'PanelsTopLeft',
    description:
      'Test a translation at phone width, then inspect the same page in its own browser tab.',
    sections: [
      section(
        'language',
        'Override the preview language',
        'Open Coffee shop and choose Polish under Preview language. Check that the address stays on /shop. Select Profile to return to the language the app chose. A preview override leaves the saved profile preference intact.',
      ),
      section(
        'width',
        'Check a small screen',
        'Choose Mobile preview to see the shop in a 390-pixel frame when space permits. Check the header, filters and product cards. Compare Tablet preview and Desktop preview. These controls change the available width inside Studio.',
      ),
      section(
        'external',
        'Open the app separately',
        'Choose Open externally and allow the new tab if the browser blocks it. Keep Studio open, turn on Inspect there and select a translated label in the app tab. Return to Studio to read its key. Use the browser’s own navigation controls in the external tab.',
      ),
      section(
        'return',
        'Bring the page back',
        'Choose Return to embedded preview in Studio. Wait for Connected before inspecting again. If the external tab was closed, this control lets you resume in the embedded workspace.',
      ),
    ],
    figure: shot(
      'width',
      'preview',
      1600,
      1000,
      'Coffee shop in the narrow mobile frame with the Studio panels visible.',
      'The same storefront stacks its products vertically at phone width.',
    ),
    additionalFigures: [
      shot(
        'external',
        'external',
        1000,
        780,
        'Swedish coffee shop in the separate browser tab without Studio panels.',
        'The external tab contains the app. Controls and translations stay in Studio.',
      ),
    ],
  },
  {
    slug: 'inspect',
    title: 'Inspector',
    icon: 'MousePointer2',
    description:
      'Identify the key behind a label, even when several buttons have the same wording.',
    sections: [
      section(
        'text',
        'Select text',
        'Open Product details and turn on Inspect. Hover over the Swedish cart button and click the highlighted label. Check the key, Editing language and Editing file before typing. Press Escape to return to normal interaction.',
      ),
      section(
        'duplicates',
        'Tell identical labels apart',
        'With Swedish selected, open Checkout and turn on Inspect. The first Betala button uses ui.checkout.pay in View UI. The second uses ui.common.pay in Shared UI. The server and client components render the same word, but an edit to one key leaves the other alone.',
      ),
      section(
        'attribute',
        'Edit an attribute',
        'Click the Rabattkod input. Label selects views.checkout.discountLabel. Choose Placeholder for views.checkout.discountHint and check that Ange kod appears in Swedish and Wpisz kod in Polish. The input still accepts typing. Make translation changes in the Inspector.',
      ),
      section(
        'source',
        'Find hardcoded text',
        'An amber outline indicates a candidate for extraction. If the text has no key, review the source match before replacing it. Clear Replace text in component to create catalog entries only. Missing translation metadata can also prevent a match, so check the component before adding a duplicate key.',
      ),
    ],
    figure: shot(
      'text',
      'inspector',
      1600,
      1000,
      'The selected Swedish cart button on the Duna product page and its translation in the Inspector.',
      'The highlighted button uses views.shop.product.add. Check the editing language before changing the text.',
    ),
    additionalFigures: [
      shot(
        'attribute',
        'attribute',
        384,
        673,
        'Inspector with Placeholder selected for the Swedish checkout input and both catalog values visible.',
        'Label and Placeholder belong to the same input but use separate keys.',
      ),
    ],
  },
  {
    slug: 'compare',
    title: 'Compare languages',
    icon: 'Columns2',
    description: 'Check two layouts side by side and inspect the same message in both languages.',
    sections: [
      section(
        'pair',
        'Choose a pair',
        'Open Product details in the embedded preview. With a connected comparison-enabled integration and at least two languages, choose Compare above the app. Set Swedish on the left and Polish on the right. Hide both side panels for more space.',
      ),
      section(
        'review',
        'Check both layouts',
        'Scroll down in either pane. The other follows the relative vertical position, so sections can differ when a translation wraps. Turn on Inspect and select the cart button. Look for the matching key across panes. Turn Inspect off and follow a link. Both panes navigate to the new path in their own languages.',
      ),
      section(
        'grid',
        'Expand the comparison',
        'Projects with more than two languages offer Grid layout. Choose it to show up to four previews. Set each language above its pane. Choose Grid layout again to return to the pair. The two-language coffee shop opens in split view.',
      ),
      section(
        'return',
        'Return to one page',
        'Choose Compare again to restore the single preview. If a custom integration lacks Compare, check that each page enables comparison and resolves its own preview language. Restart Studio and Next.js after upgrading.',
      ),
    ],
    figure: shot(
      'pair',
      'compare',
      1600,
      1000,
      'Two previews of Duna coffee, Swedish on the left and Polish on the right.',
      'Compare the cart button and product details at the same width. Collapse both side panels to give the previews more space.',
    ),
  },
  {
    slug: 'regional',
    title: 'Simulate regional settings',
    icon: 'Compass',
    description:
      'Keep Polish messages and test how a visitor in Sweden sees local times, prices and text direction.',
    sections: [
      section(
        'preset',
        'Separate language from region',
        'Open Checkout and select Polish in Preview language. Choose Locale in the embedded toolbar and select Swedish (Sweden) under Regional preset. Check Europe/Stockholm, the 24-hour clock and SEK. Cancel leaves the current page unchanged.',
      ),
      section(
        'apply',
        'Check the clock change',
        'Reopen Locale, select the same preset and choose Apply settings. The route reloads. The heading stays Twój koszyk. The two checkout times show 01:30 and 03:30 because the local clock skips an hour at the spring transition. The sample price reads 99,00 kr.',
      ),
      section(
        'reset',
        'Return to application settings',
        'Try UTC under Time zone to compare the same instants. Use Reset settings to remove the override. Only values wired to the simulator respond. If Locale is absent, check that the embedded route enables localeSimulator. A currency setting changes formatting and does not convert an amount.',
      ),
    ],
    figure: shot(
      'preset',
      'regional',
      475,
      780,
      'Locale simulator with the sv-SE preset, Europe/Stockholm time zone, SEK currency and left-to-right direction.',
      'Review the regional choices before applying them. The preview language remains Polish.',
    ),
  },
  {
    slug: 'formats',
    title: 'Compare number and date formats',
    icon: 'Table2',
    description:
      'Use the Formats playground to compare sample values without changing messages, catalogs or the app preview.',
    sections: [
      section(
        'currency',
        'Compare one price',
        'Open Formats in the top bar. Choose Currency under Format preset. Enter 12345.6 for Amount and USD for Currency code. Type en-US in Additional locale and select Add locale. Compare the separators and the position of the currency symbol.',
      ),
      section(
        'dates',
        'Compare dates and times',
        'Choose a date or time preset. Enter a sample instant in UTC and change the display time zone. Try a time close to midnight to see whether the local date changes. The selected zone controls display.',
      ),
      section(
        'reset',
        'Clear your experiment',
        'Try a percentage using 12.5 for 12.5%. If an invalid currency code hides the results, correct the code or choose Reset sample. Closing Formats discards extra locales and samples. Your unfinished translation remains in the Inspector.',
      ),
    ],
    figure: shot(
      'currency',
      'formats',
      740,
      600,
      'Format playground comparing 12345.6 USD in Swedish, Polish and US English.',
      'The US result is $12,345.60. All three rows use the same amount.',
    ),
  },
]
export const workspace = topics.map(({ slug, ...content }) => ({
  ...content,
  path: '/docs/workspace/' + slug + '/',
  group: 'Studio workspace',
}))

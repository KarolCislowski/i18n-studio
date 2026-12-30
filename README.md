# i18n Studio

i18n Studio is a local developer tool for inspecting and editing translations in a running Next.js or React + Vite app. Open a page, click a piece of text, and see the translation key, its value in the current language, and where that value is stored.

The idea borrows from Storybook. Each entry opens a real application route in a useful state, such as an empty checkout or a product page with sample data. The app renders with its own layouts, session, and data.

## React + Vite in Studio 1.7

Install the same `dev-i18n-studio` package in your app workspace. Run `dev-i18n-studio init` to review the detected framework, languages, routes and file changes. See [React setup](docs/react-vite.md#react-setup-wizard) and the [release checklist](docs/release-1.7.md).

## Arrange your workspace in Studio 1.6

Choose **Workspace layout → Media** to see Inspector above Media Library. Turn on **Inspect** and select an image or video in your app. Use **Pin inspection** to keep that selection, then hold **Alt+P** with Studio focused to see the uncovered page.

Drag a tool by its title, resize from an edge or use the window controls with the keyboard. Dock tools as tabs or choose a **Lower panel** to view two at once. The browser remembers the layout per project. Save edits before reloading. See the [illustrated workspace guide](https://dev-i18n-studio.cislowski-karol.com/docs/workspace/tour/#tools).

## Explore the handbook

Open the [hosted handbook](https://dev-i18n-studio.cislowski-karol.com/docs/) or try the [first tutorial](https://dev-i18n-studio.cislowski-karol.com/learn/first-preview/). The workspace includes an optional practice exercise under **Help** and local guide search via **Ctrl+K** or **⌘K**, then `?`.

After installing workspace dependencies, run `pnpm dev:docs`. Open the [feature gallery](http://localhost:4402/explore/), follow [your first translation](http://localhost:4402/learn/first-preview/) or browse the [guide inventory](docs/documentation-map.md). See [contextual help](CONTRIBUTING.md#contextual-help) to connect the local handbook to Studio.

## Try the React playground

Run `pnpm dev:i18n:react` in this repository and open [Studio on port 4403](http://localhost:4403). The [React and Vite shop](docs/react-vite.md#try-the-react-playground) supports manual views, language preview, inspection and Compare. For the Next.js playground, run `pnpm dev:i18n:next` or `pnpm dev:i18n`.

## Install in another project

Install [i18n Studio](https://www.npmjs.com/package/dev-i18n-studio) in your Next.js application with `yarn add -D dev-i18n-studio@latest`. Start the wizard with `yarn dev-i18n-studio init`. See [installation options](packages/cli/README.md#install-the-stable-release) for npm and pnpm.

For existing projects, see the [upgrade and rollback guide](packages/cli/README.md#upgrade-from-the-public-beta) and [changelog](CHANGELOG.md).

## Plan an i18n setup

After installing workspace dependencies, run `pnpm setup:demo` from the repository root. The wizard analyzes the playground, which already has translations. Choose languages and compare browser preferences, profile preferences, URL prefixes and language domains. [Preview localized addresses](packages/cli/README.md#preview-localized-addresses) with a base path and translated segments. For simple Next.js 16 App Router projects, [review and apply a prefix migration](packages/cli/README.md#apply-a-prefix-migration). Domains and translated segments require manual integration. Download the choices as `i18n-plan.json`. Previewing changes leaves files untouched. Compatible apps with next-intl 4 can apply configuration changes and undo them after restarting the CLI in the same directory.

See [CLI setup](packages/cli/README.md#plan-an-integration) to try it in an application without a Studio configuration.

## Review agent translations in 1.4

Choose **Settings → AI Agents** to preview the optional skill bundle. Open **Agent Review** to export a template, compare proposals and apply selected translations. See the [workflow and recovery guide](docs/agent-skills.md).

## Try localized media in 1.3

Run `pnpm dev:i18n` from this repository. Open **Coffee shop → Duna** and switch between Swedish and Polish. In **Media Library**, compare the two sources for `shop.brew.espresso`. The [media guide](docs/media-localization.md) covers discovery, installation, accessible descriptions and fallback behavior. Media support is optional.

## Inspect and edit a translation

Use Node.js 24 or later and pnpm 12.18.0. From the repository root, run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev:i18n
```

Open [Studio](http://localhost:4400). The center panel loads [Checkout](http://localhost:3000/checkout) automatically. When working over SSH, forward both ports. The playground uses a Swedish profile fixture and includes Polish and Swedish JSON catalogs.

1. In the Studio toolbar, turn on **Inspect** and hover over the title or either **Betala** button.
2. Click a label to open its translation in the right panel. You can also search the key list on the left and select a key to highlight its element. The first button maps to `ui.checkout.pay` (View UI). The second maps to `ui.common.pay` (Shared UI). Both are sample controls with no payment action.
3. In Studio, change **Preview language** from **Profile · Swedish** to **Polish**. Checkout stays at the same address. Both buttons now say **Zapłać**, and the inspector keeps the selected key and shows `pl.json`.
4. Change **Translation** to **Przejdź do płatności** and click **Save changes**. The selected button updates in the playground. Check the change with `git diff -- apps/playground-next/src/shared/i18n/pl.json`.
5. Choose **Profile · Swedish** to remove the override. Press **Esc** in Studio or the playground to stop inspecting.

To work from the keyboard, use **Search keys**, move to a matching key with **Tab** and press **Enter** to open its inspector. In **Add key**, use the arrow keys to browse suggestions. Press **Esc** once to dismiss an open list and again to close the dialog. Focus returns to **Add key**.

Use **Editing language** in the inspector to edit any saved translation, including plain labels, without switching the application preview. The inspector lists languages with unsaved changes for the current key. **Save changes** writes only the selected language. Open **Drafts** to return to an unsaved translation by key and language, even after switching keys or changing **Preview language**.

Drafts stay in memory in the current Studio tab. Save them before reloading or closing Studio. The browser may prompt you when leaving with unsaved edits. Saving another key in the same file from this inspector keeps your draft usable. A conflicting external edit blocks the save and keeps your draft.

The single preview uses a browser session cookie shared by playground tabs on the same host. It survives a page reload and leaves the profile fixture unchanged. The standalone playground and production builds ignore this cookie.

Use the preview toolbar to reload Checkout, collapse either side panel or change the preview width. Desktop fills the available space. Tablet and mobile cap the width at 768 and 390 CSS pixels respectively. Collapsing the inspector preserves the draft.

If the application blocks embedding, choose **Open externally**. Studio connects to the new tab until you choose **Return to embedded preview**. Use `pnpm dev` for the standalone playground without inspection.

If Studio reports that the catalog API is unavailable, restart the development servers with `pnpm dev:i18n` and click **Retry**. Use `http://localhost:4400` for the default configuration. The API checks the exact origin, including the hostname and port.

### Check project health

The local CLI build supports [project checks and CI baselines](packages/cli/README.md#run-project-checks). Run `yarn dev-i18n-studio scan` before setup or `yarn dev-i18n-studio check` in a configured application. Both run without starting a server.

Open [Project health](packages/cli/README.md#check-project-health) in the sidebar. Choose a language’s missing translations, ICU errors or variable and tag differences to open the affected editor. Use the project counts to inspect hardcoded text, repeated phrases, possibly unused keys and excluded occurrences.

### Undo a translation save

Use **File history** to [undo or redo a batch](packages/cli/README.md#undo-or-redo-a-batch) in the current session. If the process stops during a write, reopen the same project to [recover the interrupted batch](packages/cli/README.md#recover-an-interrupted-batch).

After saving an existing translation, choose **Undo save** to write the previous text back to the same key and language. Repeat to step back through earlier saves. If the file changed unexpectedly, Studio keeps the attempted undo as a draft for comparison.

Open **Version history** to review up to 20 previous versions per key and language, including text replaced by an undo. **Restore as draft** loads a version into the editor for review. Choose **Save changes** to write it. Save or revert any pending edits before undoing or restoring.

The newest previous version is compared with **Current version** by default. Choose **Compare** on another entry to move the highlights without changing your draft. Strikethrough marks text removed from the selected version. Underlining marks additions in the current version. Studio compares ICU forms by selector, so moving a form alone leaves its contents unmarked.

History covers successful inspector edits in the current Studio tab. Reloading or closing Studio clears it. Key creation, component replacements and metadata changes are outside this history.

### Resolve a translation conflict

1. Choose **Compare versions** to load the latest value from the file alongside your draft. Both versions show the ICU source. Strikethrough marks removals from the file version and underlining marks additions in your draft.
2. For compatible ICU forms, Studio combines independent changes. For example, it keeps a file edit to `one` and your edit to `few`. Choose **File version** or **Your draft** for each form changed differently on both sides. A removed form is distinct from an empty one.
3. Review **Merged translation**. **Use file version** and **Use draft** replace the entire result. **Resume form merge** returns to your form choices and drops manual edits to the result. **Cancel** leaves the original draft intact.
4. Choose **Apply to editor** to review the result without writing to disk. Applying the unchanged file version clears the draft.
5. Choose **Save changes** to write the merged translation. If the file changed again, compare the new version before saving.

Use **Merged preview** to check the formatted result in the editing language. Try a preset such as **1**, **2**, **5** or **22**, enter a number or choose a select option. The preview shows the matching selector and updates as you resolve conflicts. Unresolved forms use your draft. Samples stay in the dialog and never change the translation or application preview. **All forms** updates as you resolve conflicts or edit the merged ICU source.

Automatic merging supports a single `plural`, `selectordinal` or `select` expression with the same argument, type and offset across all three versions. Other messages use manual comparison.

To abandon your draft immediately, choose **Discard draft and reload**.

## Navigate the preview

Select **Preview address** in the toolbar and enter an application path such as `/shop/luna?size=250#notes`. You can also paste a full URL with the same protocol, host and port as the configured application. Press **Enter** or choose **Go to address** to open the page without adding it to the sidebar. Press **Escape** or move focus outside the address bar to cancel. The field is read-only while the preview is in a separate tab.

Focus **Preview address** to see recently visited pages followed by configured views. Type part of a view name or path to filter the list. Click a suggestion or use **↑** and **↓** followed by **Enter**. With no suggestion highlighted, **Enter** opens the typed address. **Escape** cancels the edit.

Studio remembers up to ten distinct previous addresses in the current tab, including query parameters and fragments. A configured view that also appears in recent history keeps its name and appears only once. Reloading Studio clears the list of recent addresses.

Use **Back** and **Forward** to revisit addresses in the embedded preview. The history includes sidebar views and links opened in the application. In **Compare**, all panes move together. Reloading keeps your place, and visiting a different address after going back clears the forward list. Studio reloads the destination, so temporary page state such as unsaved form input may reset. In a separate tab, use the browser’s own controls.

## Compare languages

The toolbar follows navigation inside connected previews. **Reload preview**, **Open externally** and **Compare** use the current application path, including query parameters and fragments. Studio hides its own language, pseudolocalization and region parameters. When you follow a link in a comparison pane, the other panes open the same path in their own languages.

Click **Compare** in the embedded toolbar to open the current route in two languages. Each pane has a language selector. Changing one reloads only that pane. Projects with three or more languages also offer **Grid** for up to four panes. Narrow screens stack the panes vertically.

Turn on **Inspect** and click a translation in either pane. The inspector opens that language and highlights the same key in the other panes where available. Vertical page scrolling follows the same percentage in each pane. Nested scroll areas remain independent.

View changes, device sizes, pseudolocalization and regional settings apply to all panes. Click **Compare** again to return to the previous single preview language. External preview and **Show in app** are available in single view. Switching layouts can reload the application.

## Inspect labels and attributes

Turn on **Inspect** and click the **Rabattkod** input in Checkout. Choose **Label** or **Placeholder** in the inspector to edit the corresponding translation. You can type in the field and press Tab to reach the next control. Studio never needs the code you enter.

The inspector also supports translated image alternatives, titles and ARIA names and descriptions. See [attribute inspection](packages/cli/README.md#inspect-translated-attributes) for the supported JSX patterns.

## Simulate regional settings

Choose **Polish** in **Preview language**, open **Locale** in the embedded preview toolbar and apply **Swedish (Sweden)**. Checkout still says **Twój koszyk**. The price sample shows **99,00 kr**. The two delivery times are one hour apart in UTC. Stockholm jumps from 01:30 to 03:30 on March 29, 2026.

Choose one of eight presets or adjust the formatting locale, time zone, currency, hour cycle and direction independently. The currency changes how the same amount is displayed. The RTL pseudolocalization mode takes precedence over the direction setting.

**Apply settings** and **Reset settings** reload the embedded preview, clearing unsaved form input in Checkout. Reset restores the regular ICU price and removes the sample times. The preview language stays selected. Escape cancels unapplied changes. Opening externally uses the original URL.

## Compare formats across locales

Open **Formats** in the Studio toolbar. Choose a preset and edit the sample to compare the same value across project languages. Use **Add locale** to try another language or region such as `en-US`. Closing the dialog discards the samples and extra locales. The preview, translation drafts and catalogs stay unchanged.

Try **Currency** with `12345.6` and `USD`. The browser formats the amount using each locale’s separators, symbol placement and currency precision. Changing the code never converts the amount.

You can also compare numbers, percentages, measurements, number and date ranges, dates, times, relative time, durations and lists. Enter percentages as displayed (`12.5` means 12.5%). Date and time presets interpret the input as UTC and display it in the chosen time zone. Duration formatting requires browser support for `Intl.DurationFormat`.

## Test layouts with pseudolocalization

Use the **Original text** menu in the embedded preview toolbar. Switching modes reloads the route and keeps the selected translation draft. Local application state can reset on reload. Choose **Original text** to turn the test off.

| Mode          | Effect                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Accented      | Replace basic Latin letters in translated text with accented characters.                                                        |
| Longer text   | Add about 50% padding to each word to expose clipping and wrapping.                                                             |
| Show keys     | Replace each translated label with its full catalog path.                                                                       |
| Mark missing  | Show paths such as `⟦ui.common.pay⟧` for blank or absent entries in the active language, using keys from all supplied catalogs. |
| Right to left | Set the preview container direction to RTL while retaining the current language.                                                |

The accent and length modes preserve ICU arguments, tags and variant rules. Hardcoded text stays unchanged. The inspector reads original catalogs and saves only explicit edits. These tests are scoped to the embedded route. They do not set a pseudolocalization cookie.

Try **Accented** in Checkout. Both payment buttons change while **99 SEK** and **Free shipping** stay unchanged. Choose **Show keys** to distinguish the two payment keys. The [integration guide](packages/cli/README.md#test-layouts-with-pseudolocalization) explains how to enable these modes for another app.

## Review translation diagnostics

Open **Diagnostics** under **Translations** to review saved catalogs. The count represents affected key and language pairs. Use **Search keys** to narrow the list. Select a result to edit its language without switching the application preview. Missing translations open **Add translation**. Saving or creating a translation updates the list. Use **Refresh translations** after external file changes.

For each key, Studio compares translations with the first nonempty, valid ICU message in the configured language order. The reference language appears beside each mismatch. Review both versions before deciding which one to change. A simple variable missing from a translation can be inserted with the reference variable button in the inspector.

Checks cover missing and empty translations, invalid ICU, variable names and types, select options and rich text tag names. Different plural categories, argument order and repeated uses are allowed. A clean report does not verify translation quality or the arguments supplied by the app.

## Insert variables

Choose **Add key** → **Variables**. Give each variable a name, choose **Text**, **Number**, **Currency**, **Date** or **Time**, then select **Add variable**. Click the insertion buttons below each translation at the desired cursor position. Each nonblank language must use the same names and types. Order and repetition may differ. Plain text and Variables share the same translation fields.

Samples never enter the catalog. For example, enter `amount` as a number and `currency` as text. Insert them with a space between them to produce `{amount, number} {currency}`. The component supplies both values, as in `t('price', { amount: 99, currency: 'SEK' })`. The currency is a label. Studio does not convert prices.

In Checkout, inspect **99 SEK** or select `views.checkout.price`. Try 13.5 and EUR, then choose **Show in app**. The embedded price changes to **13,5 EUR** in Swedish. **Reset preview** restores **99 SEK**.

For a fixed currency, choose **Currency** and its code. Studio inserts a token such as `{total, number, ::currency/JPY}`. Supply a numeric amount in that currency. Formatting uses the currency’s precision and the translation locale. Keep the same code across languages.

**Date** and **Time** insert `{day, date}` and `{clock, time, short}`. Enter the sample as a UTC date and time. Choose **Preview time zone** for each translation to see the local date and clock. For example, on March 29, 2026 in Europe/Warsaw, 00:30 and 01:30 UTC display as 01:30 and 03:30. This setting affects the formatted draft only. The application controls its runtime time zone.

The inspector recognizes these variables and the standard short, medium, long and full date and time styles. Nested variants and custom formats stay in the source editor. When extracting a literal, clear **Replace text in component** to create a key with variables. Supply the actual arguments in the component before using it.

## Show samples in the embedded app

Choose **Show in app** below a formatted variable or plural preview. The embedded view follows edits to the sample and translation draft. Use **Reset preview** to restore the application text while keeping the draft. Starting a save, switching keys or languages, or closing the inspector also ends the preview.

Use the same editing and preview language. The control appears for marked elements with a single text node in the embedded view. Every eligible occurrence of the key shows the same sample. External tabs, application state, server requests and component arguments remain unchanged. This visual check can reveal layout issues but cannot simulate business logic.

## Render samples on the server

Try **Render on server** in the embedded Checkout price editor with 13.5 and EUR. This reloads the frame using the saved translation and submitted arguments. Choose **Reset server preview** before trying different values. The control requires a supported key, the current language, a single embedded preview, original text and no regional simulation.

Use fictional samples only. The frame URL contains the values and may appear in browser history, request logs and referrers. Studio strips the parameter from its route history. A copied URL can replay the same preview during development. See [server integration](packages/cli/README.md#render-samples-on-the-server) for opt-in instructions.

## Select options and ordinal forms

Choose **Add key** → **Select options** when the text depends on a named value. Enter the default translation, type a value such as `paid` in **Option name**, and choose **Add option**. Use the same option names in each language. Translate the descriptions independently. **Preview option** lets you try each value and the default for unlisted values. New keys expect a string named `status`, for example `t('paymentStatus', { status: 'paid' })`.

For positions such as 1st, 2nd and 3rd, choose **Ordinal forms**. Enter the default, then use **Add form** for locale-specific categories or exact numbers. **Insert number** inserts the formatted position. New keys expect a number named `position`, for example `t('deliveryDay', { position: 2 })`. Each mode keeps separate drafts until you submit or cancel.

In Checkout, select `views.checkout.paymentStatus` and try **paid** and **Default**. Select `views.checkout.deliveryDay` in Swedish and compare 12 and 22 in **Preview position**. **Show in app** displays the result in the embedded checkout.

## Create and edit plural forms

Choose **Add key** → **Plural forms**. Enter the default text for each language you want to include. **Insert number** places the count at the cursor. Pick a category or **Exact number**, then choose **Add form** and edit the copied default. **Remove** deletes an exception from the draft. The default is required. Blank languages are skipped. Switching to **Plain text** keeps both drafts until you submit or cancel.

New plural keys use the `count` argument. Pass a number from your component, for example `t('cart.books', { count: books.length })`. When extracting a literal, clear **Replace text in component** to create a plural key and wire the argument manually.

Select `views.checkout.itemCount` or inspect **1 vara** in Checkout. Switch **Preview language** to Polish. Try 0, 1, 2, 5, 12, 22 and 1.5 in **Preview count** to see how the active form and formatted output change. The sample stays in the inspector until you choose **Show in app**.

Choose **Editing language** in the inspector to work on another translation while the application stays in its current language. Each language keeps its own draft and sample count while you switch between editors.

Edit a branch under **Plural forms** or switch to **ICU source** to edit the same draft. Use `#` for the formatted count. Missing locale categories can be added from the fallback text. **Save changes** writes only the selected editing language. Messages with surrounding text, nested arguments, tags or offsets use the source editor.

Use **All forms** in the inspector to review the current draft in the editing language. Each declared plural, ordinal or select option gets a row. For example, Polish examples can include `1 książka`, `2 książki`, `5 książek` and `1,5 książki` at the same time. Changing the preview count leaves these examples in place. **No example found** means none of the sample inputs selected that form, which can happen when an exact match like `=1` takes precedence. **Preview unavailable** means the example could not be formatted, for instance because it needs another variable.

**Uses other** marks a plural or ordinal category supported by the editing language but missing from the message. Check the example to see how the fallback reads. Choose **+ Add form** to copy the current `other` text into a new branch, then adjust the wording before saving. For example, a Polish `few` branch copied from `# produktu` may need to become `# produkty`. In **Merged preview**, resolve outstanding choices first. Adding a form there edits the merged text manually.

## Explore translations

The sidebar groups nested JSON messages by namespace. Search by full key or a fragment and use the filters to narrow the results.

- **All** includes keys from both catalogs and the current view.
- **View** is selected by default. It lists only keys reported by the embedded or external preview and updates when the view changes.
- **Missing** lists catalog keys absent from at least one language. The badge identifies the missing locale. An empty string counts as an existing translation.

Choose **Add key** to create a message such as `views.cart.empty.title` in one or more languages. Each configured language has its own field, with the current preview language first. Fill in at least one field. Leave a field blank to add that translation later under **Missing**. Studio creates intermediate objects and rejects duplicate keys or paths that would replace an existing message or namespace. A new key appears on the page once a component renders it.

In the **Key** field, start with an empty input to see the top-level namespaces. Type a dot to see the next level, or select a folder to append the dot automatically. For example, `views.checkout.` suggests `empty`, `product` and `title`. Type to filter the current level or enter a new name. Use the arrow keys and **Enter** to choose, **Esc** to dismiss the list or **Tab** to move on.

Use **Refresh translations** to rescan the catalogs after external changes. The editor writes to the playground's Polish and Swedish JSON files. Invalid ICU syntax and changes made to the file since loading block the save.

## Edit rich text

List the renderer names supplied by your application's `t.rich()` call in `i18n-studio.config.ts`. Use the full message key, including its namespace.

```ts
richTextTags: { 'views.checkout.offer': ['link', 'strong'] },
```

In the playground, open **Checkout**, enable **Inspect translations** and click **Rabattkod** in the offer. Use the arrows to move text, tags and variables within the same level. Moving a tag moves its contents. Enter a sample for `shop` to preview the result. Switch **Editing language** to work on another translation without changing the app language.

The preview shows formatted text. The application supplies the React components and link destinations. Studio supports nested tags, text arguments and unstyled numbers. Use **ICU source** for other formats. Keys without a tag list use the regular editor. For configured keys, Studio rejects unknown tags and invalid ICU and checks edits against the saved tags and arguments.

## Add context and review translations

Select a saved translation in the inspector and open **Context & glossary**. The dialog shows the key and the saved message. Use **Save metadata** to keep your notes independently of **Save changes** in the translation editor.

- **Description**, **Usage**, **Tone** and **Character limit** apply to every language for that key. For example, explain whether “Pay” confirms an order or opens a payment screen. Usage is a manual note.
- **Review status** applies to the saved text in one language. Save translation edits before approving them. An approved message shows **Needs review** when its text differs from the approved version.
- **Add term** pairs wording to avoid with a preferred term for all keys in the editing language. The editor flags whole terms in ICU literal text as you type. Character counts include ICU source syntax. Both checks are advisory.

Studio creates `i18n-studio.metadata.json` beside `i18n-studio.config.ts` on the first metadata save. You can version this file with your team. The application does not need it. A conflicting save keeps the draft open. Copy any notes you want to keep before choosing **Discard draft and reload**.

## Use translation memory

When you add a key, fill a missing language or extract text from a component, Studio compares the message with saved translations in the same language. **Translation memory** shows up to three compatible suggestions with their keys, translations and matching language. Similarity measures spelling and phrasing. Check that the meaning fits your context.

Try **Add key** with `views.checkout.payNow`. Enter `Betala nu` in Swedish and leave Polish blank. Review the matches for `Betala`, then copy one and adjust the Polish wording before saving.

- **Copy translations** fills blank fields and keeps your key and typed drafts. Edit the values and confirm creation to save an independent entry.
- **Reuse key** is available when replacing a literal in a component with a compatible plain message. It selects the existing key and shows the saved translations as read-only. Choose **Use existing key** to confirm or **Preview changes** to review the JSX first.

Neither action alone writes files. Studio searches the loaded catalogs locally. It skips malformed ICU messages and incompatible variables, tags or select options. Different plural categories are allowed across languages.

## Find hardcoded text

Open **Checkout** and turn on **Inspect**. A dashed amber outline marks **Free shipping**. Click it or choose its source location under **Hardcoded text**. The dialog shows the component path and line number.

1. Enter `views.checkout.shipping`. Enter `Fri frakt` for Swedish and `Darmowa dostawa` for Polish.
2. Choose **Create & replace** to save directly, or choose **Preview changes** first. Review the proposed `<small>{t('views.checkout.shipping')}</small>` and the entries for `sv.json` and `pl.json`. **Back** lets you revise the draft. **Cancel** leaves the files unchanged.
3. In the preview, choose **Apply changes** to update the component and both catalogs. Switch the preview language to check each translation and review the Git diff.

To save only the catalog entries, clear **Replace text in component** and choose **Create**. To connect a previously created entry, select the literal again, enter the existing key. Saved translations are read-only. **Use existing key** updates the component while preserving the saved translation.

## Explore the coffee shop

Choose **Coffee shop** in Studio or open [the storefront](http://localhost:3000/shop). Filter the six coffees by category, search for a name or country, and sort by price. The **View** list follows the rendered cards. Select **Espresso** and check that the tasting notes for Sol disappear from the list.

Open **Product details** for [Duna](http://localhost:3000/shop/duna) or choose a product card. Inspect the roast level or brewing instructions to try ICU select messages. Press **Esc** to stop inspecting before using the store controls.

Add a bag and open **Shopping cart**. Switch to Polish and change the quantity to see the plural forms in `views.shop.cart.count`. Compare pickup with home delivery. Home delivery costs 39 SEK and is free from 250 SEK. The regional simulator changes price formatting and currency labels without converting amounts.

The basket uses browser session storage for this tab. The test order clears it and shows a local confirmation. No payment, personal data or order is sent to a service. The original **Checkout** example remains independent.

## Use Studio in another app

The [Next.js integration guide](packages/cli/README.md) shows how to build a local package, configure views and languages, and connect a route. The playground uses the same package. See its [configuration](apps/playground-next/i18n-studio.config.ts) and [inspection wrapper](apps/playground-next/src/features/inspection/index.tsx).

The playground uses [automatic next-intl inspection](packages/cli/README.md#enable-automatic-inspection-for-next-intl). The two payment buttons use ordinary translation calls. Studio identifies their keys from the code during development.

Choose **Empty cart** in the sidebar to preview `/checkout?cart=empty`. With the default **View** filter, the key list updates automatically. Choose **Checkout** to return to the original page.

## Development

See [Contributing](CONTRIBUTING.md) for the development workflow, [Architecture](docs/architecture.md) for the runtime design and [Roadmap](docs/roadmap.md) for the first milestones. See the [1.0 delivery order](docs/release-1.0.md) for planned work.

## License

i18n Studio is available under the [MIT License](LICENSE). The npm archive includes separate notices for bundled dependencies.

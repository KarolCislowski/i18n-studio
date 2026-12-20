import { screenshots, section, type Guide } from './guide'
const shot = screenshots('messages')

const topics: Guide[] = [
  {
    slug: 'variables',
    title: 'Insert typed variables',
    icon: 'Languages',
    description: 'Greet a customer by name without saving a real name in your translations.',
    sections: [
      section(
        'add',
        'Define the argument',
        'Choose Add key, enter views.checkout.welcome and open Variables. Enter name under Variable name, choose Text and select Add variable. Enter Ada as a fictional sample.',
      ),
      section(
        'insert',
        'Place the name in each greeting',
        'Type “Hej ” in Swedish and click + name at the cursor. Repeat after “Cześć ” in Polish. The previews should say “Hej Ada” and “Cześć Ada”. Each filled translation needs matching variable names and types. Their order can differ.',
      ),
      {
        ...section(
          'review',
          'Supply the value from the component',
          'Choose Preview changes. Check for “Hej {name}” and “Cześć {name}” in the catalogs. A catalog entry alone cannot supply the customer’s name. Pass it when calling the translator.',
        ),
        code: "t('views.checkout.welcome', { name: customer.firstName })",
      },
    ],
    figure: shot(
      'insert',
      'variables',
      560,
      688,
      'Swedish and Polish greeting fields with matching name tokens and previews for Ada.',
      'The fields contain {name}. Only the previews substitute the sample Ada.',
    ),
  },
  {
    slug: 'numbers',
    title: 'Format dates, times and money',
    icon: 'Languages',
    description:
      'Preview delivery across a clock change and format a price in the customer’s language.',
    sections: [
      {
        ...section(
          'fields',
          'Build the delivery line',
          'In Add key → Variables create day as Date, clock as Time and total as Currency with USD selected. Insert them into the Swedish field separated by middle dots. Set total to 12.5.',
        ),
        code: '{day, date} · {clock, time, short} · {total, number, ::currency/USD}',
      },
      section(
        'zone',
        'Cross midnight and the spring clock change',
        'Enter March 28, 2026 at 23:30 UTC for day. Choose Europe/Warsaw under Preview time zone. The date advances to March 29. For clock try March 29 at 00:30 UTC, then 01:30 UTC. Local time jumps from 01:30 to 03:30. Your app controls the production time zone.',
      ),
      section(
        'currency',
        'Choose a fixed or variable currency',
        'Keep USD in every language for a dollar price. The locale changes the separators and currency display. Studio does no currency conversion. If the component supplies the currency code, insert amount as Number and currency as Text to produce {amount, number} {currency}.',
      ),
    ],
    figure: shot(
      'zone',
      'numbers',
      560,
      898,
      'UTC inputs for day and clock alongside a USD price and a Swedish preview in Europe/Warsaw.',
      'The date and clock use separate UTC samples. The Swedish preview shows March 29 and 03:30 in Warsaw.',
    ),
  },
  {
    slug: 'samples',
    title: 'Preview sample values',
    icon: 'PanelsTopLeft',
    description:
      'Test a different price in the inspector, in the embedded page or in a development server render.',
    sections: [
      section(
        'local',
        'Start in the inspector',
        'In Swedish Checkout select views.checkout.price. Enter 13.5 for amount and EUR for currency. Check the inspector first. The cart still displays 99 SEK. Use fictional samples throughout.',
      ),
      section(
        'embedded',
        'Check the layout',
        'Choose Show in app. Eligible marked single-text occurrences now display 13,5 EUR. Keep the editing language aligned with the embedded preview. The sample follows draft edits but leaves app state and external tabs alone. Reset preview restores 99 SEK and keeps your draft.',
      ),
      {
        ...section(
          'server',
          'Test the saved translation on the server',
          'For an opted-in key use one embedded view with original text and no regional simulation. Render on server reloads the frame with the saved translation and submitted arguments. Values travel in the URL and can reach logs and browser history. Choose Reset server preview before another run. In your server page, allow only the expected keys and arguments inside a development guard.',
        ),
        code: "const defaults = { 'views.checkout.price': { amount: 99, currency: 'SEK' } }\nlet labels = defaults\nif (process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN) {\n  const { requestSamples } = await import('dev-i18n-studio/next')\n  labels = requestSamples((await searchParams).__i18nSample, locale, defaults)\n}",
      },
    ],
    figure: shot(
      'embedded',
      'samples',
      1600,
      1000,
      'Checkout price shown as 13,5 EUR in the embedded app next to its sample inputs.',
      'Use the embedded preview to check spacing. Reset preview returns the cart to 99 SEK.',
    ),
  },
  {
    slug: 'plurals',
    title: 'Plural forms',
    icon: 'ListTree',
    description:
      'Write natural quantities in Polish while keeping the application preview in Swedish.',
    sections: [
      section(
        'forms',
        'Add a form',
        'Open views.checkout.itemCount in Checkout. Change Editing language to Polish and open Plural forms. For a new message choose a category and Add form. Keep the default other branch. Use Insert number wherever the count should appear.',
      ),
      section(
        'sample',
        'Test the count',
        'Enter 1 for “1 produkt”, 2 for “2 produkty” and 5 for “5 produktów”. Try 12 and 22. Both end in 2, but 12 uses many and 22 uses few. Enter 1.5 to see “1,5 produktu” from other. Preview counts stay out of the catalog.',
      ),
      section(
        'zero',
        'Write a separate empty state',
        'Choose Exact number, enter 0 and add the form if absent. Write “Brak produktów” without a number token. Test zero, then 5 again. The exact match takes precedence only at zero. Save changes after checking each branch.',
      ),
    ],
    figure: shot(
      'sample',
      'plurals',
      343,
      720,
      'Polish quantity editor showing 22 produkty in the few form and examples for zero, one, many and other.',
      'For 22, Polish uses the few form. Compare it with 5 in the many row and 1.5 in the other row.',
    ),
  },
  {
    slug: 'choices',
    title: 'Select options and ordinals',
    icon: 'ListTree',
    description: 'Choose wording by payment status or by a delivery day’s position.',
    sections: [
      section(
        'status',
        'Match a payment status',
        'Open views.checkout.paymentStatus in Swedish Checkout. In Select options choose paid under Preview option. The result is “Betald”. Keep the app’s status identifiers unchanged across languages. Translate the words inside each option.',
      ),
      section(
        'fallback',
        'Give unknown values a fallback',
        'Test pending and failed, then read the default other row. An unlisted status shows “Okänd betalningsstatus”. Use Add option when the application introduces another known status.',
      ),
      section(
        'ordinal',
        'Check the delivery position',
        'Open views.checkout.deliveryDay and try 12 and 22 in Preview position. Swedish uses “12:e” from other and “22:a” from one. Use Insert number to keep the position dynamic. Recheck the examples in every language because ordinal rules vary.',
      ),
    ],
    figure: shot(
      'status',
      'choices',
      343,
      706,
      'Payment status editor with paid selected and the Swedish result Betald.',
      'The app supplies paid. Customers see Betald. Unlisted values fall back to other.',
    ),
    additionalFigures: [
      shot(
        'ordinal',
        'ordinal',
        343,
        553,
        'Ordinal editor showing the Swedish delivery phrase for day 22 using the one form.',
        'Day 22 uses one in Swedish. The same rule covers several positions.',
      ),
    ],
  },
  {
    slug: 'rich-text',
    title: 'Edit rich text',
    icon: 'Languages',
    description: 'Move a link and an emphasized offer without changing their React renderers.',
    sections: [
      {
        ...section(
          'tags',
          'Declare the supported tags',
          'In i18n-studio.config.ts list the renderer names supplied by t.rich() for the full key. The app supplies the actual React components and the link destination.',
        ),
        code: "richTextTags: { 'views.checkout.offer': ['link', 'strong'] },",
      },
      section(
        'move',
        'Move the linked words together',
        'Inspect Rabattkod in Swedish Checkout and open Rich text. Enter Fika as the shop sample. Change Text in link to “Din kod”. Use the arrows to move the link and its contents together within the same level. Check the punctuation and spacing around the strong text.',
      ),
      section(
        'unknown',
        'Resolve an unknown tag',
        'Switch to ICU source. An undeclared tag such as <unknown> blocks saving. Restore the supported tag and its closing partner, then check {shop} and the preview. If a new renderer is needed, implement it in the app and update the configuration first.',
      ),
    ],
    figure: shot(
      'move',
      'rich-text',
      384,
      1188,
      'Rich text editor with Din kod in the link, an emphasized discount and Fika as the shop sample.',
      'The linked words, discount and shop placeholder have separate controls. Move each piece with the arrows beside it.',
    ),
  },
  {
    slug: 'icu',
    title: 'Read ICU messages',
    icon: 'Terminal',
    description: 'Read the source behind a plural editor and diagnose a broken translation.',
    sections: [
      {
        ...section(
          'source',
          'Match the rows to the source',
          'Open views.checkout.itemCount, choose Polish under Editing language and switch to ICU source. The first token names the count argument. The next selects plural rules. Each selector owns a pair of braces. The # token inserts the formatted quantity.',
        ),
        code: '{count, plural, =0 {Brak produktów} one {# produkt} few {# produkty} many {# produktów} other {# produktu}}',
      },
      section(
        'syntax',
        'Repair a broken message',
        'A missing final brace leaves the plural open. Check the branch around the reported error, then the outer pair. Restore other if it is missing. Return to the form editor for supported messages and verify zero, one and a fraction. Nested variants can require the source editor.',
      ),
      section(
        'contract',
        'Compare names and tags',
        'Open Project health and choose ICU errors for the affected language. After fixing syntax, check Variables & tags. A renamed count or a missing link tag can still break the agreement with the component. Compare the source language, restore matching argument names and renderer tags, save and scan again.',
      ),
    ],
    figure: shot(
      'source',
      'icu',
      384,
      858,
      'Polish ICU source for itemCount above the five rendered examples in All forms.',
      'Read few {# produkty} in the source and find “2 produkty” in All forms below.',
    ),
  },
]
export const messages = topics.map(({ slug, ...content }) => ({
  ...content,
  path: '/docs/messages/' + slug + '/',
  group: 'Advanced translations',
}))

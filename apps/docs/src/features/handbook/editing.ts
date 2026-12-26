import { screenshots, section, type Guide } from './guide'
const shot = screenshots('translations')
const topics: Guide[] = [
  {
    slug: 'explorer',
    title: 'Find keys in a view',
    icon: 'ListTree',
    description: 'Narrow a large catalog to the labels on the page you are testing.',
    sections: [
      section(
        'scope',
        'Start with View',
        'Open Checkout and choose View under Translations. Enter pay in Search keys. Select ui.checkout.pay to highlight its button. Clear the search before changing pages so the previous filter does not hide other keys.',
      ),
      section(
        'empty',
        'Compare two checkout states',
        'Open Empty cart. The address changes to /checkout?cart=empty. The heading uses views.checkout.empty and the payment buttons disappear from the list. Return to Checkout to bring them back.',
      ),
      section(
        'missing',
        'Check the whole catalog',
        'All includes catalog keys outside the active view. Missing helps you find incomplete translations. Select a key and choose Add followed by the missing language to complete it. A translation key that no component uses can appear in All and be absent from View.',
      ),
      section(
        'literal',
        'Explain an empty list',
        'Check the connection and clear Search keys first. A newly integrated app can still display hundreds of hardcoded labels with zero catalog keys. Turn on Inspect or open Project health and choose Hardcoded text to investigate those labels.',
      ),
    ],
    figure: shot(
      'empty',
      'explorer',
      1600,
      1000,
      'Empty cart preview with the Swedish heading and views.checkout.empty in the filtered list.',
      'The list follows the current state of the page, including its query parameters.',
    ),
  },
  {
    slug: 'create',
    title: 'Create or complete a key',
    icon: 'Languages',
    description:
      'Add delivery text to two catalogs and learn when a component also needs to change.',
    sections: [
      section(
        'segments',
        'Complete a path one segment at a time',
        'Choose Add key. An empty Key field offers roots such as ui and views. Type views followed by a period to list the next level. Enter ch to narrow the choices, press the down arrow and Enter to select checkout, then type delivery. The complete key is views.checkout.delivery. Escape closes an open suggestion list.',
      ),
      section(
        'suggestions',
        'Check suggested names',
        'When starting from a hardcoded label, Suggested keys can propose a new name based on its location. Selecting a name fills the editable field. Review any exact matches and choose Show usage before sharing an existing key. Suggestions in the Key field follow the catalog tree.',
      ),
      section(
        'review',
        'Preview the catalog entries',
        'Enter Frakt in Swedish and Dostawa in Polish. Leave any additional languages blank for later. Choose Preview changes and check both entries. If the preview only lists catalogs, the component will still need to reference this key. Choose Back to revise the values or Apply changes to write them.',
      ),
      section(
        'complete',
        'Fill another language later',
        'If the key already exists, find it under Missing and choose Add for the absent language. Keep the existing path and fill the blank field. Choose Create and verify the result under All. Use the Inspector to change an existing value.',
      ),
    ],
    figure: shot(
      'segments',
      'create',
      560,
      406,
      'Add key dialog offering checkout and shop under views.',
      'A dot opens the next level. You can combine existing segments with a new final name.',
    ),
    additionalFigures: [
      shot(
        'review',
        'confirm',
        410,
        450,
        'Catalog preview for views.checkout.delivery with Frakt and Dostawa.',
        'Check both proposed entries before applying the change.',
      ),
    ],
  },
  {
    slug: 'edit',
    title: 'Edit and save translations',
    icon: 'Languages',
    description:
      'Keep the preview in Swedish while editing a Polish payment button. Each key and language has its own draft.',
    sections: [
      section(
        'language',
        'Choose the editing language',
        'Open Checkout with Swedish in Preview language. Select ui.checkout.pay and change Betala to Betala nu. Set Editing language in the Inspector to Polish. Check that the editing file changes to pl.json, then enter Zapłać teraz.',
      ),
      section(
        'drafts',
        'Return to an unfinished edit',
        'Select views.checkout.title and return to the payment key. Open Drafts to see unfinished work. Switching keys, editing languages or hiding the Inspector preserves your text in the current tab. Save important work before reloading or closing Studio.',
      ),
      section(
        'save',
        'Save only Polish',
        'With Polish active, choose Review catalog file to inspect the proposed change. Choose Save changes and wait for Saved. Verify that only the Polish value changed. Switch the app preview to Polish to see the new button. Return to Swedish in the editor to finish the other draft.',
      ),
      section(
        'retry',
        'Recover from a failed save',
        'If ICU validation rejects an unmatched opening brace, the editor keeps your input. Correct the expression and choose Save changes again. If loading failed, choose Retry. A file change requires Compare versions. Discard draft and reload replaces your unfinished text with the saved value.',
      ),
    ],
    figure: shot(
      'language',
      'edit',
      384,
      748,
      'Polish editor for ui.checkout.pay with two unsaved changes and the text Zapłać teraz.',
      'The Drafts count includes both languages. Save changes applies to the active editor.',
    ),
  },
  {
    slug: 'memory',
    title: 'Reuse saved translations',
    icon: 'BookOpen',
    description:
      'Copy useful wording into an independent key, or deliberately share one key between components.',
    sections: [
      section(
        'find',
        'Find a similar message',
        'Choose Add key, enter views.checkout.newPay and type Betala nu in Swedish. Translation memory compares the text with saved messages in the same language. Review up to three compatible suggestions. A high similarity score can still describe a different action.',
      ),
      section(
        'copy',
        'Keep the new key independent',
        'Choose Copy translations under ui.common.pay. The Polish field fills with Zapłać. Your Swedish wording and new key stay intact. Edit Polish to Zapłać teraz if the timing matters. Confirm creation only after reviewing both values. Future changes to the original key will not update this copy.',
      ),
      section(
        'reuse',
        'Share future edits',
        'When extracting a component label, check Suggested keys for an exact plain-text match compatible with every filled language. Choose Reuse key, inspect the read-only translations and preview the JSX. Use existing key confirms the link. A similar phrase alone is insufficient.',
      ),
      section(
        'missing',
        'Complete an existing translation',
        'Open Missing and choose Add for a missing language. Compare suggestions against the saved source and copy a suitable translation into the blank field. Incompatible variables, tags or select options can prevent a suggestion.',
      ),
    ],
    figure: shot(
      'find',
      'memory',
      560,
      786,
      'Translation memory showing two Swedish matches for Betala nu with the Polish translation Zapłać.',
      'The matches share wording. Check which button each key represents before copying.',
    ),
  },
  {
    slug: 'context',
    title: 'Record context and terminology',
    icon: 'BookOpen',
    description:
      'Explain what a label does and agree on wording without putting editorial notes into translation files.',
    sections: [
      section(
        'notes',
        'Describe the action',
        'Select ui.checkout.pay, choose Swedish and open Context & glossary. Enter Confirm the order under Description and Checkout footer under Usage. Set Tone to Formal and Character limit to 12. These notes apply across languages for this key.',
      ),
      section(
        'terms',
        'Set a preferred term',
        'Choose Add term. Enter Köp under Avoid and Betala under Preferred term. Choose Save metadata. Try typing Köp in a Swedish translation to see the warning. Terminology applies across keys in the editing language. Both terminology and length checks are advisory. Character counts include ICU syntax.',
      ),
      section(
        'review',
        'Approve the saved wording',
        'Save translation edits first. Reopen Context & glossary and check the saved message. Set Review status to Approved and choose Save metadata. Approval applies to this language. A later change to the approved wording marks it Needs review.',
      ),
      section(
        'share',
        'Share the notes',
        'Studio stores notes, terminology and review data in i18n-studio.metadata.json in the app root. Review and version that file with your team. Changing the metadata does not save unfinished translation edits.',
      ),
    ],
    figure: shot(
      'notes',
      'context',
      510,
      774,
      'Context and glossary dialog with checkout instructions, a 12-character limit and a Swedish term pair.',
      'The upper fields describe the key. The review and glossary below apply to Swedish.',
    ),
  },
  {
    slug: 'conflicts',
    title: 'Resolve concurrent edits',
    icon: 'Columns2',
    description: 'Compare a local edit with newer text on disk before deciding what to keep.',
    sections: [
      section(
        'compare',
        'Read both versions',
        'Suppose you changed Din varukorg to Min varukorg while a teammate saved Din nya varukorg. If Save changes reports that the file changed, choose Compare versions. File version shows the latest saved message. Your draft shows your edit.',
      ),
      section(
        'merge',
        'Choose the wording',
        'Type the intended text in Merged translation. Use file version or Use draft replaces the entire result. Cancel keeps your original edit. Apply to editor loads the result without writing. Applying the unchanged file value clears your pending edit.',
      ),
      section(
        'forms',
        'Resolve overlapping forms',
        'For one compatible plural, ordinal or select expression, Studio combines independent edits such as one in the file and few in your draft. Pick File version or Your draft for each overlapping form. Check Merged preview with 1, 2 and 5. Resume form merge discards manual changes to the merged result.',
      ),
      section(
        'save',
        'Check the file again',
        'After Apply to editor, verify the editing language and choose Save changes. If someone saved again during review, compare the latest version before retrying. To abandon your edit, choose Discard draft and reload.',
      ),
    ],
    figure: shot(
      'compare',
      'conflicts',
      680,
      500,
      'Compare versions showing Din nya varukorg from the file and Min varukorg in the local draft.',
      'Read the highlighted differences before applying the merged wording to the editor.',
    ),
  },
  {
    slug: 'history',
    title: 'Recover a saved translation',
    icon: 'BookOpen',
    description: 'Recover a previous value for one language without reverting unrelated work.',
    sections: [
      section(
        'undo',
        'Undo the latest save',
        'On Checkout, select views.checkout.title in Swedish. Change Din varukorg to Min varukorg and save. Choose Undo save to write Din varukorg back immediately. If there are unsaved changes, save or revert them before undoing.',
      ),
      section(
        'compare',
        'Compare previous wording',
        'Open Version history. Current version appears above earlier values. Choose Compare on an older entry. Strikethrough marks removed text and underlining shows additions. Comparing leaves the editor unchanged.',
      ),
      section(
        'restore',
        'Restore as a draft',
        'Choose Restore as draft on the version you want. Review the value in the editor and choose Save changes only when ready. If the catalog changed externally, a blocked undo can leave the attempted restoration as a draft. Compare it with the file before saving.',
      ),
      section(
        'scope',
        'Know what the tab remembers',
        'Studio keeps up to 20 previous versions per key and language from successful Inspector edits in this tab, including values replaced by undo. Reloading or closing the tab clears these versions. For key creation or changes across several files, open File history.',
      ),
    ],
    figure: shot(
      'compare',
      'history',
      520,
      424,
      'Version history comparing Min varukorg with the earlier Din varukorg in Swedish.',
      'Restore as draft lets you review an older value first. Undo save writes the previous value immediately.',
    ),
  },
  {
    slug: 'files',
    title: 'Review files and recover batches',
    icon: 'ListTree',
    description:
      'Review all files affected by one operation and recover them together when necessary.',
    sections: [
      section(
        'review',
        'Read the file changes',
        'When creating views.checkout.delivery in two languages, choose Preview changes and Review files. Select each Changed file. Minus and plus signs mark removed and added lines. Check TypeScript tests the proposal in memory. Inspect reported errors and run your normal project checks before committing.',
      ),
      section(
        'undo',
        'Undo or redo a batch',
        'After applying, open File history. Select the most recent Applied change and review both catalogs. Undo batch restores all affected files together. Redo batch reapplies the latest undone change. Work in reverse order. A new successful batch clears the redo list.',
      ),
      section(
        'stale',
        'Protect later edits',
        'Even an unrelated edit in a touched file can block undo. Save a separate copy of the newer work and compare the reported file with the reviewed version. Reconcile differences manually. If another tab changed history, reopen File history and review the current list.',
      ),
      section(
        'restart',
        'Handle an interruption',
        'Reopen Studio in the same project on the same host and account. Choose File history · Recovery needed. Restore original files returns the batch to its starting state if all files match a known version. Keep current files followed by Discard recovery copy leaves partial changes in place for manual repair.',
      ),
      section(
        'scope',
        'Understand retention',
        'Reloading a tab keeps the server’s batch history. A server restart clears it. The session holds up to 20 batches and large operations may evict older ones. Interrupted writes use a separate private recovery copy on the host. Setup installation and standalone metadata changes have separate handling.',
      ),
    ],
    figure: shot(
      'review',
      'files',
      770,
      547,
      'Swedish catalog diff showing the addition of delivery with the value Frakt.',
      'The comma changes the previous line too. Review the Polish file separately before undoing the batch.',
    ),
  },
]
export const editing = topics.map(({ slug, ...content }) => ({
  ...content,
  path: '/docs/translations/' + slug + '/',
  group: 'Translations',
}))

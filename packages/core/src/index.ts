export { resolveGroup, type NamespaceGroups } from './features/translation-groups/index.js'
export {
  readVariant,
  validOption,
  type VariantMessage,
  readPlural,
  type PluralMessage,
} from './features/messages/index.js'
export {
  readInterpolation,
  sampleValues,
  type Variable,
  type Samples,
} from './features/messages/interpolation.js'
export { diagnose, type Diagnostic } from './features/diagnostics/index.js'
export { pseudoCatalog } from './features/pseudolocalization/index.js'
export { translationMemory } from './features/translation-memory/index.js'
export { messageLiterals } from './features/messages/signature.js'
export {
  readRichText,
  serializeRichText,
  richTextIssue,
  type RichPart,
} from './features/messages/richText.js'
export { diffMessage, type DiffPart } from './features/messages/diff.js'
export { mergeForms, type FormChoice, type FormConflict } from './features/messages/mergeForms.js'
export { formExamples } from './features/messages/formExamples.js'
export { previewForms } from './features/messages/previewForms.js'

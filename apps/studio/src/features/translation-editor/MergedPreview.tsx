import { useState } from 'react'
import { previewForms, type Samples } from '@i18n-studio/core'
import { FormExamples, VariantSample } from '../../shared/variant-editor'

type Props = {
  source: string
  locale: string
  pending: boolean
  onChange: (source: string) => void
}

export function MergedPreview({ source, locale, pending, onChange }: Props) {
  const [samples, setSamples] = useState<Samples>({})
  const preview = previewForms(source, locale, samples)
  if (!preview) return null
  const { controls, text } = preview
  return (
    <div className="merged-preview" role="group" aria-label="Merged preview">
      <strong>Merged preview</strong>
      {pending && <div className="preview-notice">Unresolved forms use your draft.</div>}
      <div className="preview-controls">
        {controls.map(({ argument, kind, value, options }) => (
          <div className="variant" key={argument} role="group" aria-label={argument}>
            <VariantSample
              kind={kind}
              options={options}
              sample={value}
              onChange={(next) => setSamples((previous) => ({ ...previous, [argument]: next }))}
            />
          </div>
        ))}
      </div>
      <div className="preview-result" aria-live="polite">
        <small>
          {controls
            .map(({ argument, selector }) => argument + ' → ' + (selector ?? '—'))
            .join(' · ')}
        </small>
        {text === null ? (
          <div>
            {controls.some((item) => item.selector === null)
              ? 'Enter a number.'
              : 'Preview unavailable for this form.'}
          </div>
        ) : (
          <div role="group" aria-label="Formatted message" lang={locale} dir="auto">
            {text}
          </div>
        )}
      </div>
      <FormExamples disabled={pending} onChange={onChange} source={source} locale={locale} />
    </div>
  )
}

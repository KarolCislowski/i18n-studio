import { useMemo } from 'react'
import { formExamples } from '@i18n-studio/core'
import './form-examples.css'

type Props = {
  source: string
  locale: string
  onChange: (source: string) => void
  disabled?: boolean
}

export function FormExamples({ source, locale, onChange, disabled }: Props) {
  const rows = useMemo(() => formExamples(source, locale), [source, locale])
  if (!rows.length) return null
  return (
    <details className="form-examples" open>
      <summary>All forms</summary>
      <div>
        <table aria-label="All forms">
          <tbody>
            {rows.map(({ selector, sample, text, addForm }) => (
              <tr key={selector}>
                <th scope="row">
                  {selector}
                  {addForm && <small>Uses other</small>}
                </th>
                <td>
                  {text ? (
                    <span lang={locale} dir="auto">
                      {text}
                    </span>
                  ) : (
                    <em>
                      {sample === null
                        ? 'No example found'
                        : text === null
                          ? 'Preview unavailable'
                          : 'Empty translation'}
                    </em>
                  )}
                  {addForm && (
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={'Add ' + selector + ' form'}
                      onClick={() => onChange(addForm())}
                    >
                      + Add form
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

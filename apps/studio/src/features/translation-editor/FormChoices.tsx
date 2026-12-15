import type { FormChoice, FormConflict } from '@i18n-studio/core'

type Props = {
  locale: string
  conflicts: FormConflict[]
  choices: ReadonlyMap<string, FormChoice>
  onChoose: (id: string, side: FormChoice) => void
}

export function FormChoices({ locale, conflicts, choices, onChoose }: Props) {
  return (
    <div className="form-choices">
      {conflicts.length === 0 ? (
        <strong>Independent form changes merged</strong>
      ) : (
        <>
          <strong>Choose a version for each conflicting form</strong>
          <div>Other forms are merged automatically.</div>
          {conflicts.map((conflict) => (
            <fieldset key={conflict.id}>
              <legend>{conflict.id}</legend>
              <div className="form-options">
                {(['file', 'draft'] as const).map((side) => {
                  const name = side === 'file' ? 'File version' : 'Your draft'
                  const value = conflict[side]
                  return (
                    <label key={side}>
                      <input
                        type="radio"
                        name={conflict.id}
                        checked={choices.get(conflict.id) === side}
                        aria-label={name + ' for ' + conflict.id}
                        onChange={() => onChoose(conflict.id, side)}
                      />
                      <span>{name}</span>
                      {value === undefined ? (
                        <em>Form removed</em>
                      ) : value === '' ? (
                        <em>Empty form</em>
                      ) : (
                        <span dir="auto" lang={locale}>
                          {value}
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </>
      )}
    </div>
  )
}

import type { SourceLocation } from '../../shared/candidate'
type Binding = NonNullable<SourceLocation['binding']>
export function SourceArguments({
  binding,
  values,
  onChange,
}: {
  binding: Binding
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
}) {
  return (
    <div className="source-arguments">
      <strong>Component arguments</strong>
      {binding.args.map(({ name, choices }) => (
        <label key={name}>
          <span>Source expression for {name}</span>
          <select
            value={values[name]}
            onChange={(event) => onChange({ ...values, [name]: event.target.value })}
          >
            {choices.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </label>
      ))}
      <small>
        Check the source expressions before applying. Preview samples never change the component.
      </small>
    </div>
  )
}

export function previewCount(text: string) {
  const digits = text.match(/^\s*(\d[\d\s,.'’]*)\s*\p{L}/u)?.[1]?.replace(/[\s,.'’]/gu, '')
  return digits && Number.isSafeInteger(Number(digits)) ? digits : '1'
}

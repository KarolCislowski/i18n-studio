import { parse, TYPE } from '@formatjs/icu-messageformat-parser'
import type { SourceLocation } from '../../shared/candidate'
type Binding = NonNullable<SourceLocation['binding']>
export function initialArguments(binding?: Binding): Record<string, string> {
  if (!binding) return {}
  const { origin } = binding
  return {
    ...Object.fromEntries(binding.args.map((arg) => [arg.name, arg.expression])),
    ...(origin ? { $target: origin.uses > 1 ? 'usage' : 'definition' } : {}),
    ...(origin?.formatter ? { $format: 'keep' } : {}),
    ...(origin?.unverified ? { $numeric: 'no' } : {}),
  }
}

// Keep quoted pound signs literal and replace only ICU number tokens.
export function preserveCount(value: string) {
  const [plural] = parse(value, { captureLocation: true })
  if (plural?.type !== TYPE.plural) return value
  const tokens = Object.values(plural.options)
    .flatMap((option) => option.value)
    .filter((part) => part.type === TYPE.pound)
  for (const token of tokens.sort((a, b) => b.location!.start.offset - a.location!.start.offset)) {
    const { start, end } = token.location!
    value = value.slice(0, start.offset) + '{formattedCount}' + value.slice(end.offset)
  }
  return value
}
export function SourceArguments({
  binding,
  values,
  onChange,
}: {
  binding: Binding
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
}) {
  const { origin } = binding
  return (
    <div className="source-arguments">
      <strong>Component arguments</strong>
      {origin && (
        <>
          <span>
            <code>{origin.name}</code> · Line {origin.line} · {origin.uses}{' '}
            {origin.uses === 1 ? 'reference' : 'references'}
          </span>
          {origin.uses > 1 ? (
            <label>
              Change scope
              <select
                value={values.$target}
                onChange={(event) => onChange({ ...values, $target: event.target.value })}
              >
                <option value="usage">Only this JSX usage</option>
                <option value="definition">Definition and all {origin.uses} references</option>
              </select>
            </label>
          ) : (
            <small>
              {origin.branch !== undefined
                ? 'Updates only the selected branch and keeps the condition unchanged.'
                : 'Updates the definition and keeps the JSX reference.'}
            </small>
          )}
        </>
      )}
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
      {origin?.formatter && (
        <>
          {origin.unverified && (
            <label className="numeric-check">
              <input
                type="checkbox"
                checked={values.$numeric === 'yes'}
                onChange={(event) =>
                  onChange({ ...values, $numeric: event.target.checked ? 'yes' : 'no' })
                }
              />
              I confirm this expression returns a number
            </label>
          )}
          <label>
            Number formatting
            <select
              value={values.$format}
              onChange={(event) => onChange({ ...values, $format: event.target.value })}
            >
              <option value="keep">Keep {origin.formatter}</option>
              <option value="locale">Use locale formatting</option>
            </select>
          </label>
          {values.$format === 'keep' && (
            <small>
              Use # in each form that displays the number. The preview uses a sample. Your app uses{' '}
              {origin.formatter}.
            </small>
          )}
        </>
      )}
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

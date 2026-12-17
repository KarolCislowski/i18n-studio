type Widen<V> = V extends number ? number : string
type Labels = Record<string, Record<string, number | string>>
type RenderValues<T extends Labels> = {
  [K in keyof T]: { [A in keyof T[K]]: Widen<T[K][A]> }
}

export function requestSamples<T extends Labels>(
  input: unknown,
  locale: string,
  defaults: T,
): RenderValues<T>
export function requestSamples(input: unknown, locale: string, defaults: Labels): Labels {
  if (
    process.env.NODE_ENV !== 'development' ||
    !process.env.I18N_STUDIO_ORIGIN ||
    typeof input !== 'string' ||
    input.length > 2048
  )
    return defaults
  try {
    const { key, locale: requested, values } = JSON.parse(input)
    if (
      requested !== locale ||
      typeof key !== 'string' ||
      !Object.hasOwn(defaults, key) ||
      !values ||
      typeof values !== 'object' ||
      Array.isArray(values)
    )
      return defaults
    const expected = defaults[key]!
    if (Object.keys(expected).length !== Object.keys(values).length) return defaults
    for (const [name, value] of Object.entries(expected)) {
      if (
        !Object.hasOwn(values, name) ||
        typeof values[name] !== typeof value ||
        (typeof value === 'number' && !Number.isFinite(values[name]))
      )
        return defaults
    }
    return { ...defaults, [key]: values }
  } catch {
    return defaults
  }
}

import { parse, TYPE } from '@formatjs/icu-messageformat-parser'

export function plainMediaText(values: readonly (string | undefined)[]) {
  try {
    return (
      values.some((value) => value?.trim()) &&
      values.every((value) => !value || parse(value).every((part) => part.type === TYPE.literal))
    )
  } catch {
    return false
  }
}

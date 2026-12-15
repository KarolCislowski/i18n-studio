import { flushSync } from 'react-dom'

export function insertAtSelection(
  input: HTMLTextAreaElement | null,
  token: string,
  change: (value: string) => void,
) {
  if (!input) return
  const { value, selectionStart: start, selectionEnd: end } = input
  const caret = start + token.length
  // Commit the controlled value before restoring the caret so typing cannot race a later frame.
  flushSync(() => change(value.slice(0, start) + token + value.slice(end)))
  input.focus()
  input.setSelectionRange(caret, caret)
}

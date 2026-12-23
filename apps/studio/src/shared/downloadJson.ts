export function downloadJson(filename: string, value: unknown) {
  const data = JSON.stringify(value, null, 2) + '\n'
  const href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

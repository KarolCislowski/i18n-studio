export function isLocalViewPath(path: string, origin = 'http://localhost') {
  return (
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.includes('\\') &&
    new URL(path, origin).origin === origin
  )
}

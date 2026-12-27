export function readSession(key: string) {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function saveSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // When storage is blocked, the current page can still use React state.
  }
}

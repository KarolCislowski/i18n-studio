export function studioWindow(): Window | null {
  return window.parent === window ? window.opener : window.parent
}

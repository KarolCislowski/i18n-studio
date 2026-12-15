export function scrollSync(host: Window, origin: string) {
  let applied: number | undefined
  function report() {
    const top = window.scrollY
    if (top === applied) return
    applied = undefined
    const range = document.documentElement.scrollHeight - window.innerHeight
    if (range > 0)
      host.postMessage(
        { type: 'i18n:scroll', ratio: Math.max(0, Math.min(1, top / range)) },
        origin,
      )
  }
  window.addEventListener('scroll', report, { passive: true })
  return {
    apply(ratio: unknown) {
      if (typeof ratio !== 'number' || !(ratio >= 0 && ratio <= 1)) return
      const range = document.documentElement.scrollHeight - window.innerHeight
      if (range <= 0) return
      window.scrollTo({ top: ratio * range, behavior: 'instant' })
      applied = window.scrollY
    },
    dispose() {
      window.removeEventListener('scroll', report)
    },
  }
}

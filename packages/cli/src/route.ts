export function watchRoute(host: Pick<Window, 'postMessage'>, origin: string) {
  let previous = ''
  function publish(event?: Event) {
    const path = location.pathname + location.search + location.hash
    if (path === previous) return
    previous = path
    const kind =
      event && 'navigationType' in event
        ? event.navigationType
        : event?.type === 'popstate'
          ? 'traverse'
          : null
    const message = { type: 'i18n:route', path }
    host.postMessage(
      kind === 'replace' || kind === 'traverse' ? { ...message, kind } : message,
      origin,
    )
  }
  function restore(event: PageTransitionEvent) {
    if (event.persisted) previous = ''
    publish()
  }
  window.navigation?.addEventListener('currententrychange', publish)
  window.addEventListener('popstate', publish)
  window.addEventListener('hashchange', publish)
  window.addEventListener('pageshow', restore)
  publish()
  return {
    publish,
    dispose() {
      window.navigation?.removeEventListener('currententrychange', publish)
      window.removeEventListener('popstate', publish)
      window.removeEventListener('hashchange', publish)
      window.removeEventListener('pageshow', restore)
    },
  }
}

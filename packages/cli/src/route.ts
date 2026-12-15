export function watchRoute(host: Pick<Window, 'postMessage'>, origin: string) {
  let previous = ''
  function publish() {
    const path = location.pathname + location.search + location.hash
    if (path === previous) return
    previous = path
    host.postMessage({ type: 'i18n:route', path }, origin)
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

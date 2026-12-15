import { afterEach, expect, it, vi } from 'vitest'
import { watchRoute } from './route.js'

afterEach(() => vi.unstubAllGlobals())

it('announces the current path again when the browser restores a cached document', () => {
  const browser = new EventTarget()
  vi.stubGlobal('window', browser)
  vi.stubGlobal('location', new URL('https://shop.test/shop?q=sol#list'))
  const postMessage = vi.fn()
  const watcher = watchRoute({ postMessage }, 'https://studio.test')
  watcher.publish()
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
    { type: 'i18n:route', path: '/shop?q=sol#list' },
    'https://studio.test',
  )
  const restore = Object.assign(new Event('pageshow'), { persisted: true })
  browser.dispatchEvent(restore)
  expect(postMessage).toHaveBeenCalledTimes(2)
  watcher.dispose()
  browser.dispatchEvent(restore)
  expect(postMessage).toHaveBeenCalledTimes(2)
})

it('reports when an application replaces or traverses a history entry', () => {
  const navigation = new EventTarget()
  const browser = Object.assign(new EventTarget(), { navigation })
  vi.stubGlobal('window', browser)
  const location = new URL('https://shop.test/shop')
  vi.stubGlobal('location', location)
  const postMessage = vi.fn()
  const watcher = watchRoute({ postMessage }, 'https://studio.test')
  location.search = 'q=tea'
  navigation.dispatchEvent(
    Object.assign(new Event('currententrychange'), { navigationType: 'replace' }),
  )
  expect(postMessage).toHaveBeenLastCalledWith(
    { type: 'i18n:route', path: '/shop?q=tea', kind: 'replace' },
    'https://studio.test',
  )
  location.search = ''
  browser.dispatchEvent(new Event('popstate'))
  expect(postMessage).toHaveBeenLastCalledWith(
    { type: 'i18n:route', path: '/shop', kind: 'traverse' },
    'https://studio.test',
  )
  watcher.dispose()
})

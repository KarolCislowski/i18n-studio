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

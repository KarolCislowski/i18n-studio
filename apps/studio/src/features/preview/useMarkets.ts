import { useEffect, useState } from 'react'
import { mediaRequest } from '../../shared/catalog'
import { catalogOnly } from '../../shared/project'
import { parseMarkets, type MediaMarket } from '../media'

export function useMarkets(version: number) {
  const [markets, setMarkets] = useState<MediaMarket[]>([])
  const [market, selectMarket] = useState('')
  useEffect(() => {
    if (catalogOnly) return
    let active = true
    let request = 0
    function load() {
      const current = ++request
      mediaRequest('marketOptions', {})
        .then(parseMarkets)
        .then((options) => {
          if (!active || current !== request) return
          setMarkets(options)
          selectMarket((id) => (options.some((item) => item.id === id) ? id : ''))
        })
        .catch(() => {
          /* Settings reports unavailable registries. */
        })
    }
    load()
    window.addEventListener('studio:markets', load)
    return () => {
      active = false
      window.removeEventListener('studio:markets', load)
    }
  }, [version])
  return { market, markets, selectMarket }
}
export function marketUrl(url: string, market: string) {
  if (!market) return url
  const target = new URL(url)
  target.searchParams.set('__i18nMarket', market)
  return target.href
}

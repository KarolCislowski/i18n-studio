import { useEffect, useState } from 'react'
import type { RouteInventory } from '../../../server/integrations/contracts'

export function useRouteInventory(
  token: string,
  revision: string,
  enabled: boolean,
  framework = 'next',
) {
  const [inventory, setInventory] = useState<RouteInventory>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    async function scan() {
      setInventory(undefined)
      setError('')
      try {
        const response = await fetch('/api/setup/routes', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'X-Studio-Session': token,
            'X-Studio-Revision': revision,
          },
          body: JSON.stringify({ framework }),
        })
        if (!response.ok) throw Error()
        const result = await response.json()
        if (!controller.signal.aborted) setInventory(result)
      } catch {
        if (!controller.signal.aborted)
          setError('Could not scan routes. Check the CLI and reload the wizard.')
      }
    }
    void scan()
    return () => controller.abort()
  }, [token, revision, attempt, enabled, framework])
  return { inventory, error, rescan: () => setAttempt((value) => value + 1) }
}
export type RouteScan = ReturnType<typeof useRouteInventory>

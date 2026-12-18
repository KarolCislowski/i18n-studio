import { useEffect, useMemo, useState } from 'react'
import { studioWindow } from './studioWindow.js'

type Messages = Record<string, unknown>
type Pending = { id: string; key: string; value: string; locale: string; origin: string }

export function withMessage(base: Messages, key: string, value: string): Messages {
  const parts = key.split('.')
  if (
    parts.length > 64 ||
    parts.some((part) => !part || Object.hasOwn(Object.prototype, part) || part === 'prototype')
  )
    return base
  function insert(node: Messages, index: number): Messages {
    const part = parts[index]!
    const current = node[part]
    if (index === parts.length - 1) return current === undefined ? { ...node, [part]: value } : node
    if (
      current !== undefined &&
      (!current || typeof current !== 'object' || Array.isArray(current))
    )
      return node
    const child = (current ?? {}) as Messages
    const next = insert(child, index + 1)
    return next === child ? node : { ...node, [part]: next }
  }
  return insert(base, 0)
}

// Fast Refresh can publish client code before the matching server payload arrives.
export function useRefreshMessages<T extends Messages>(
  origin: string | undefined,
  locale: string,
  base: T,
): T {
  const [pending, setPending] = useState<Pending[]>([])
  useEffect(() => {
    const studio = studioWindow()
    if (!origin || !studio) return
    const timers = new Map<string, number>()
    function remove(id: string) {
      window.clearTimeout(timers.get(id))
      timers.delete(id)
      setPending((items) => items.filter((item) => item.id !== id))
    }
    function receive(event: MessageEvent) {
      if (event.source !== studio || event.origin !== origin) return
      const data = event.data
      if (typeof data?.id !== 'string') return
      if (data.type === 'i18n:cancel-message') return remove(data.id)
      if (
        data.type !== 'i18n:prepare-message' ||
        typeof data.key !== 'string' ||
        timers.has(data.id)
      )
        return
      const value = data.values?.[locale]
      if (typeof value !== 'string' || !value.trim()) return
      const item = { id: data.id, key: data.key, value, locale, origin: event.origin }
      setPending((items) => [...items, item])
      timers.set(
        item.id,
        window.setTimeout(() => remove(item.id), 10000),
      )
    }
    window.addEventListener('message', receive)
    return () => {
      window.removeEventListener('message', receive)
      timers.forEach((timer) => window.clearTimeout(timer))
      setPending([])
    }
  }, [origin, locale])
  return useMemo(
    () =>
      pending.reduce<Messages>(
        (messages, item) =>
          item.locale === locale && item.origin === origin
            ? withMessage(messages, item.key, item.value)
            : messages,
        base,
      ) as T,
    [base, pending, origin, locale],
  )
}

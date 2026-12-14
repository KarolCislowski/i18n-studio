'use client'

import { createTranslator } from 'next-intl'

export default function ClientPayment({
  locale,
  common,
}: {
  locale: string
  common: { pay: string }
}) {
  const t = createTranslator({ locale, messages: { ui: { common } }, namespace: 'ui.common' })
  return <button type="button">{t('pay')}</button>
}

import { getLanguage } from '../../shared/i18n/request'
import Checkout from '../../features/checkout'
import { profile } from '../../shared/i18n/profile'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cart?: string; __i18nStudio?: string | string[] }>
}) {
  const { origin, mode, locale } = await getLanguage()
  if (process.env.NODE_ENV !== 'development' || !origin) return <Checkout locale={locale} />
  const { cart, __i18nStudio: pseudo } = await searchParams
  const { previewMessages } = await import('../../shared/i18n/previewMessages')
  const { default: Inspection } = await import('../../features/inspection')
  return (
    <>
      <Checkout
        locale={locale}
        empty={cart === 'empty'}
        messages={previewMessages(locale, pseudo)}
        rtl={pseudo === 'rtl'}
      />
      <Inspection mode={mode} profileLocale={profile.locale} origin={origin} locale={locale} />
    </>
  )
}

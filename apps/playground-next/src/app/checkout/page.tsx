import { getLanguage } from '../../shared/i18n/request'
import Checkout from '../../features/checkout'
import { profile } from '../../shared/i18n/profile'

export default async function Page({ searchParams }: { searchParams: Promise<{ cart?: string }> }) {
  const { origin, mode, locale } = await getLanguage()
  if (process.env.NODE_ENV !== 'development' || !origin) return <Checkout locale={locale} />
  const empty = (await searchParams).cart === 'empty'
  const { default: Inspection } = await import('../../features/inspection')
  return (
    <>
      <Checkout locale={locale} inspect empty={empty} />
      <Inspection mode={mode} profileLocale={profile.locale} origin={origin} locale={locale} />
    </>
  )
}

import { getLanguage } from '../../shared/i18n/request'
import Checkout, { checkoutLabels } from '../../features/checkout'
import { profile } from '../../shared/i18n/profile'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    cart?: string
    __i18nLanguage?: string | string[]
    __i18nStudio?: string | string[]
    __i18nSample?: string | string[]
    __i18nRegion?: string | string[]
  }>
}) {
  const params =
    process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
      ? await searchParams
      : {}
  const { origin, mode, locale } = await getLanguage(params.__i18nLanguage)
  if (process.env.NODE_ENV !== 'development' || !origin) return <Checkout locale={locale} />
  const { cart, __i18nStudio: pseudo, __i18nRegion } = params
  const { requestSamples } = await import('dev-i18n-studio/next')
  const { regionalSample } = await import('../../features/checkout/regionalSample')
  const { previewMessages } = await import('../../shared/i18n/previewMessages')
  const { default: Inspection } = await import('../../features/inspection')
  return (
    <>
      <Checkout
        locale={locale}
        labels={requestSamples(params.__i18nSample, locale, checkoutLabels)}
        empty={cart === 'empty'}
        messages={previewMessages(locale, pseudo)}
        sample={regionalSample(__i18nRegion)}
        rtl={pseudo === 'rtl'}
      />
      <Inspection
        requestSampleKeys={Object.keys(checkoutLabels)}
        mode={mode}
        profileLocale={profile.locale}
        origin={origin}
        locale={locale}
      />
    </>
  )
}

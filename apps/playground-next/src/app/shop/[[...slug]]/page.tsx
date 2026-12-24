import { notFound } from 'next/navigation'
import Shop, { shopPage } from '../../../features/shop'
import { getLanguage } from '../../../shared/i18n/request'
import { profile } from '../../../shared/i18n/profile'
import sv from '../../../shared/i18n/sv.json'
import pl from '../../../shared/i18n/pl.json'

type Props = {
  params: Promise<{ slug?: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}
export default async function Page({ params, searchParams }: Props) {
  const page = shopPage((await params).slug)
  if (!page) notFound()
  const query =
    process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
      ? await searchParams
      : {}
  const { locale, mode, origin } = await getLanguage(query.__i18nLanguage)
  if (process.env.NODE_ENV !== 'development' || !origin)
    return <Shop page={page} locale={locale} messages={{ sv, pl }[locale]} />
  const { previewMessages } = await import('../../../shared/i18n/previewMessages')
  const { regionalPreview } = await import('dev-i18n-studio/next')
  const { default: Inspection } = await import('../../../features/inspection')
  const region = regionalPreview(query.__i18nRegion)
  const options = new URLSearchParams()
  for (const key of ['__i18nMarket', '__i18nLanguage', '__i18nStudio', '__i18nRegion']) {
    const value = query[key]
    if (typeof value === 'string') options.set(key, value)
  }
  return (
    <>
      <Shop
        market={typeof query.__i18nMarket === 'string' ? query.__i18nMarket : undefined}
        page={page}
        locale={locale}
        messages={previewMessages(locale, query.__i18nStudio)}
        suffix={options.size ? '?' + options.toString() : ''}
        direction={query.__i18nStudio === 'rtl' ? 'rtl' : (region?.direction ?? 'ltr')}
        region={region?.region ?? locale}
        currency={region?.currency ?? 'SEK'}
      />
      <Inspection origin={origin} mode={mode} profileLocale={profile.locale} locale={locale} />
    </>
  )
}

import Checkout from '../../features/checkout'
import { profile } from '../../shared/i18n/profile'

export default async function Page() {
  const origin = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
  if (!origin) return <Checkout locale={profile.locale} />
  const { default: Inspection } = await import('../../features/inspection')
  return (
    <>
      <Checkout locale={profile.locale} inspect />
      <Inspection origin={origin} locale={profile.locale} />
    </>
  )
}

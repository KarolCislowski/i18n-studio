import Checkout from '../../features/checkout'
import { profile } from '../../shared/i18n/profile'
export default function Page() {
  return <Checkout locale={profile.locale} />
}

import { cookies } from 'next/headers'
import { profile } from './profile'
import { previewCookie, resolvePreview } from './preview'

export async function getLanguage() {
  const origin = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
  const override = origin ? (await cookies()).get(previewCookie)?.value : undefined
  const mode = resolvePreview(override, Boolean(origin))
  return { origin, mode, locale: mode === 'profile' ? profile.locale : mode }
}

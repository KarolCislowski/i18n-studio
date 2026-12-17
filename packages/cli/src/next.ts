import { cookies } from 'next/headers'
import { previewCookie, resolvePreview } from './preview.js'

export async function getStudioLanguage<L extends string>(
  profileLocale: L,
  locales: readonly L[],
  frameLocale?: unknown,
) {
  const origin = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
  const override =
    origin && frameLocale === undefined ? (await cookies()).get(previewCookie)?.value : undefined
  const mode = resolvePreview(override, Boolean(origin), locales, frameLocale)
  return { origin, mode, locale: mode === 'profile' ? profileLocale : mode }
}
export { regionalPreview } from './regional.js'
export { requestSamples } from './requestSamples.js'

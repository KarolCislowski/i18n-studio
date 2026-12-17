import { Inspection } from 'dev-i18n-studio/client'
import 'dev-i18n-studio/inspection.css'
import pl from '../../shared/i18n/pl.json'
import sv from '../../shared/i18n/sv.json'

export default function PlaygroundInspection(props: {
  origin: string
  locale: string
  requestSampleKeys?: string[]
  mode: string
  profileLocale: string
}) {
  return (
    <Inspection comparison localeSimulator pseudolocalization {...props} catalogs={{ pl, sv }} />
  )
}

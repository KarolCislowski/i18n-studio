import {
  BookOpen,
  Download,
  Zap,
  PanelsTopLeft,
  MousePointer2,
  Columns2,
  Languages,
  Table2,
  ListTree,
  Activity,
  Terminal,
  Compass,
  GraduationCap,
} from 'lucide-react'
const symbols = {
  BookOpen,
  Download,
  Zap,
  PanelsTopLeft,
  MousePointer2,
  Columns2,
  Languages,
  Table2,
  ListTree,
  Activity,
  Terminal,
  Compass,
  GraduationCap,
}
export type IconName = keyof typeof symbols
export function Icon({ name, size = 17 }: { name: IconName; size?: number }) {
  const Symbol = symbols[name]
  return <Symbol size={size} aria-hidden="true" />
}

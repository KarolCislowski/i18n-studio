import { BookOpen, ArrowUpRight } from 'lucide-react'
import './help.css'

export function handbookOrigin() {
  return document.querySelector<HTMLMetaElement>('meta[name="studio-handbook"]')?.content
}

const articles = {
  handbook: ['Browse the handbook', '/docs/'],
  react: ['Connect React and Vite', 'integrations/react/'],
  workspace: ['Arrange workspace tools', 'workspace/tour/#tools'],
  tutorial: ['Your first five minutes', '/learn/first-preview/'],
  project: ['Check project detection', 'setup/detect/'],
  selection: ['Choose a language strategy', 'setup/selection/'],
  review: ['Review setup changes', 'setup/review/'],
  recovery: ['Understand setup recovery', 'setup/recovery/'],
  setupError: ['Troubleshoot setup', 'troubleshooting/setup/'],
  connection: ['Troubleshoot catalog access', 'troubleshooting/connection/#retry'],
  conflicts: ['Resolve conflicting edits', 'translations/conflicts/'],
  translator: ['Check translator scope', 'troubleshooting/translator/'],
  plurals: ['How plural forms work', 'messages/plurals/'],
  fallbacks: ['How fallback chains work', 'languages/fallbacks/'],
  activation: ['Review activation checks', 'languages/activate/'],
  importReview: ['Choose which translations to replace', 'transfer/import/#review'],
  importError: ['Resolve import issues', 'transfer/import/#fix'],
} as const

export function HelpLink({ topic }: { topic: keyof typeof articles }) {
  const origin = handbookOrigin()
  if (!origin) return null
  const [title, path] = articles[topic]
  return (
    <a
      className="studio-help"
      href={origin + (path.startsWith('/') ? path : '/docs/' + path)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={title + ' (opens in a new tab)'}
    >
      <BookOpen size={15} aria-hidden="true" />
      {title}
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  )
}

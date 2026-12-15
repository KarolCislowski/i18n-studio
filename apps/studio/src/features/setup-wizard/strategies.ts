import { Globe, UserRound, Link2 } from 'lucide-react'

export const examplePath = '/projects/13324'

export const strategies = [
  {
    id: 'browser',
    icon: Globe,
    title: 'Browser preference',
    detail: 'Remember a choice in a cookie. Use the browser language for first visits.',
  },
  {
    id: 'profile',
    icon: UserRound,
    title: 'User profile',
    detail: 'Use the signed-in user’s preference. Use the browser strategy for guests.',
  },
  {
    id: 'url',
    icon: Link2,
    title: 'URL prefix or domain',
    detail: 'Give each language a shareable address. Review existing links and redirects.',
  },
] as const
export type { Strategy } from './resolveLanguage'

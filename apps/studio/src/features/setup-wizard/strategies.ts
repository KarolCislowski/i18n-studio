import { Globe, UserRound, Link2 } from 'lucide-react'

export const strategies = [
  {
    id: 'browser',
    icon: Globe,
    title: 'Browser preference',
    detail: 'Remember a choice in a cookie. Use the browser language for first visits.',
    example: '/projects/13324',
  },
  {
    id: 'profile',
    icon: UserRound,
    title: 'User profile',
    detail: 'Use the signed-in user’s preference. Use the browser strategy for guests.',
    example: '/projects/13324',
  },
  {
    id: 'url',
    icon: Link2,
    title: 'URL prefix',
    detail: 'Give each language a shareable address. Review existing links and redirects.',
    example: '/{locale}/projects/13324',
  },
] as const
export type Strategy = (typeof strategies)[number]['id']

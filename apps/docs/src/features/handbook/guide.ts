import type { IconName } from './Icon'
export type Section = { id: string; title: string; text: string; code?: string; related?: string }
export type Article = {
  path: string
  group: string
  title: string
  description: string
  icon: IconName
  sections: Section[]
  keywords?: string
  lesson?: { slug: string; transcript: string; tasks: string[] }
  figure?: Figure
  additionalFigures?: Figure[]
}
export type Figure = {
  section: string
  file: string
  width: number
  height: number
  alt: string
  caption: string
}
export function section(id: string, title: string, text: string) {
  return { id, title, text }
}
export type Guide = Pick<
  Article,
  'title' | 'description' | 'sections' | 'icon' | 'additionalFigures'
> & {
  slug: string
  figure: Figure
}
export function screenshots(folder: string) {
  return function shot(
    section: string,
    name: string,
    width: number,
    height: number,
    alt: string,
    caption: string,
  ) {
    return { section, file: folder + '/' + name + '.png', width, height, alt, caption }
  }
}

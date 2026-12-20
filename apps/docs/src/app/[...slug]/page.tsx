import { notFound } from 'next/navigation'
import { Handbook, pages } from '../../features/handbook'
export function generateStaticParams() {
  return pages
    .filter((a) => a.path !== '/')
    .map((a) => ({ slug: a.path.split('/').filter(Boolean) }))
}
type Route = { params: Promise<{ slug: string[] }> }
async function resolvePage({ params }: Route) {
  const { slug } = await params
  return pages.find((a) => a.path === '/' + slug.join('/') + '/') ?? notFound()
}
export async function generateMetadata(route: Route) {
  return { title: (await resolvePage(route)).title }
}
export default async function Page(route: Route) {
  return <Handbook page={await resolvePage(route)} />
}

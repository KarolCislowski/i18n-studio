export const coffees = [
  {
    id: 'sol',
    name: 'Sol',
    country: 'BR',
    method: 'filter',
    roast: 'light',
    price: 119,
    color: '#ffd073',
    ink: '#9d421e',
    bg: '#f6e5c7',
  },
  {
    id: 'duna',
    name: 'Duna',
    country: 'CO',
    method: 'espresso',
    roast: 'medium',
    price: 149,
    color: '#fa936e',
    ink: '#802b35',
    bg: '#f6dcd2',
  },
  {
    id: 'luna',
    name: 'Luna',
    country: 'ET',
    method: 'filter',
    roast: 'light',
    price: 169,
    color: '#bfb4f6',
    ink: '#443a82',
    bg: '#eae4fa',
  },
  {
    id: 'rio',
    name: 'Rio',
    country: 'PE',
    method: 'decaf',
    roast: 'medium',
    price: 159,
    color: '#86c8bc',
    ink: '#174e47',
    bg: '#d8eae1',
  },
  {
    id: 'nora',
    name: 'Nora',
    country: 'GT',
    method: 'espresso',
    roast: 'dark',
    price: 139,
    color: '#eaa2bc',
    ink: '#73274a',
    bg: '#f6e1ea',
  },
  {
    id: 'alto',
    name: 'Alto',
    country: 'KE',
    method: 'filter',
    roast: 'medium',
    price: 179,
    color: '#bdce75',
    ink: '#405223',
    bg: '#e8edce',
  },
] as const
export type Coffee = (typeof coffees)[number]
export type ProductId = Coffee['id']

export function shopPage(slug: string[] = []) {
  if (!slug.length) return 'catalog'
  if (slug.length !== 1) return
  if (slug[0] === 'cart') return 'cart'
  return coffees.find((product) => product.id === slug[0])
}

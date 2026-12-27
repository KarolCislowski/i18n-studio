export const coffees = [
  { id: 'sol', name: 'Sol', origin: 'BR', method: 'filter', price: 119, tint: '#ffcc61' },
  { id: 'duna', name: 'Duna', origin: 'CO', method: 'espresso', price: 149, tint: '#ff8967' },
  { id: 'luna', name: 'Luna', origin: 'ET', method: 'filter', price: 169, tint: '#bca8ee' },
  { id: 'rio', name: 'Rio', origin: 'PE', method: 'decaf', price: 159, tint: '#76cbbb' },
  { id: 'nora', name: 'Nora', origin: 'GT', method: 'espresso', price: 139, tint: '#ed9db1' },
  { id: 'alto', name: 'Alto', origin: 'KE', method: 'filter', price: 179, tint: '#b8d674' },
] as const
export type Coffee = (typeof coffees)[number]

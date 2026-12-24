import type { MediaMarket } from './resolveMedia'
type Props = { label: string; markets: MediaMarket[]; value: string; change: (id: string) => void }
export function MarketSelect({ label, markets, value, change }: Props) {
  if (!markets.length) return null
  return (
    <select
      className="market-select"
      title={label}
      aria-label={label}
      value={value}
      onChange={(event) => change(event.target.value)}
    >
      <option value="">Global</option>
      {markets.map(({ id, name }) => (
        <option key={id} value={id}>
          {name} ({id})
        </option>
      ))}
    </select>
  )
}

import type { Coffee } from './products'

export function Bag({ coffee }: { coffee: Coffee }) {
  return (
    <div
      className="art"
      style={{ backgroundColor: coffee.tint + '52' }}
      aria-hidden="true"
      translate="no"
    >
      <div className="bag" style={{ backgroundColor: coffee.tint }}>
        <div className="label">
          <b>fika.</b>
          <svg viewBox="0 0 100 48">
            <circle cx="59" cy="21" r="20" fill={coffee.tint} />
            <path d="M0 24Q17 8 44 29T100 14V48H0Z" fill="currentColor" />
            <path d="M0 39Q13 24 48 36T100 25" stroke={coffee.tint} strokeWidth="4" fill="none" />
          </svg>
          <strong>{coffee.name}</strong>
          <small>250 g</small>
        </div>
      </div>
    </div>
  )
}

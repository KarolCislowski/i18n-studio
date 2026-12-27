import { useState } from 'react'
import type { Labels } from '../../shared/i18n'
import { coffees, type Coffee } from './products'
import { Bag } from './Bag'

export function Catalog({ copy, price, country }: Labels) {
  const text = copy.catalog
  const [method, choose] = useState<Coffee['method'] | 'all'>('all')
  const [query, search] = useState('')
  const [sort, order] = useState('featured')
  const visible = coffees.filter(
    (coffee) =>
      (method === 'all' || coffee.method === method) &&
      (coffee.name + ' ' + country(coffee.origin))
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  if (sort === 'low' || sort === 'high')
    visible.sort((a, b) => (a.price - b.price) * (sort === 'low' ? 1 : -1))
  return (
    <>
      <section className="hero">
        <div>
          <h1>{text.title}</h1>
          <p>{text.intro}</p>
        </div>
        <svg aria-hidden="true" viewBox="0 0 300 180" fill="none">
          <circle cx="150" cy="96" r="104" fill="#ffb394" />
          <g transform="rotate(-25 150 90)">
            <ellipse cx="145" cy="105" rx="83" ry="76" fill="#a74b32" />
            <circle cx="150" cy="90" r="80" fill="#ffdbad" />
            <rect x="194" y="77" width="48" height="26" rx="13" fill="#fff9ee" />
            <circle cx="150" cy="90" r="59" fill="#fff9ee" />
            <circle cx="150" cy="90" r="50" fill="#532f26" />
            <circle cx="150" cy="90" r="46" stroke="#b86940" strokeWidth="4" />
            <path d="M150 123C91 87 134 54 150 81C166 54 209 87 150 123" fill="#ffdbad" />
          </g>
        </svg>
      </section>
      <div className="tools">
        <div className="filters">
          {(['all', 'filter', 'espresso', 'decaf'] as const).map((item) => (
            <button key={item} aria-pressed={method === item} onClick={() => choose(item)}>
              {text[item]}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label={text.search}
          placeholder={text.search}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select value={sort} aria-label={text.sort} onChange={(e) => order(e.target.value)}>
          {(['featured', 'low', 'high'] as const).map((key) => (
            <option key={key} value={key}>
              {text[key]}
            </option>
          ))}
        </select>
      </div>
      <section className="grid">
        {visible.map((coffee) => (
          <article key={coffee.id}>
            <a href={'/shop/' + coffee.id}>
              <Bag coffee={coffee} />
              <div className="row">
                <h2 translate="no">{coffee.name}</h2>
                <strong>{price(coffee.price)}</strong>
              </div>
              <span>
                {country(coffee.origin)} · {text[coffee.method]}
              </span>
              <p>{copy.notes[coffee.id]}</p>
            </a>
          </article>
        ))}
      </section>
      {!visible.length && (
        <section>
          <h2>{text.empty}</h2>
          <button
            onClick={() => {
              choose('all')
              search('')
            }}
          >
            {text.clear}
          </button>
        </section>
      )}
    </>
  )
}

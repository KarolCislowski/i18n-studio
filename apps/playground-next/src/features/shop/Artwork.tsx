import { useId } from 'react'
import type { Coffee } from './products'

export function Pack({ product }: { product: Coffee }) {
  const id = useId()
  const { name, color, bg, ink } = product
  return (
    <div className="pack" translate="no" style={{ background: bg }} aria-hidden="true">
      <svg viewBox="0 0 300 260" role="presentation">
        <defs>
          <linearGradient id={id}>
            <stop stopColor="#27180a" stopOpacity=".32" />
            <stop offset=".08" stopColor="#fff" stopOpacity=".12" />
            <stop offset=".25" stopColor="#fff" stopOpacity=".32" />
            <stop offset=".64" stopColor="#fff" stopOpacity="0" />
            <stop offset=".92" stopColor="#35190f" stopOpacity=".14" />
            <stop offset="1" stopColor="#140904" stopOpacity=".38" />
          </linearGradient>
        </defs>
        <ellipse
          cx="153"
          cy="228"
          rx="78"
          ry="7"
          fill={ink}
          opacity=".2"
          style={{ filter: 'blur(5px)' }}
        />
        <g style={{ filter: 'drop-shadow(6px 11px 6px #4e291222)' }}>
          <path
            fill={color}
            d="M88 28Q150 31 212 28L211 48Q227 114 222 208L218 223Q150 231 82 223L78 208Q73 114 89 48Z"
          />
          <path fill={ink} opacity=".21" d="M89 48 78 208 95 219ZM211 48 222 208 205 219Z" />
          <path
            d="M89 34Q150 37 211 34M89 43Q150 46 211 43"
            stroke={ink}
            strokeOpacity=".35"
            strokeWidth="2"
          />
          <path d="M89 45Q150 48 211 45" stroke="#fff" strokeOpacity=".5" />
          <rect x="95" y="63" width="110" height="133" rx="3" fill="#fff9eb" />
          <g fill={ink} textAnchor="middle" fontFamily="Georgia,serif">
            <text x="150" y="86" fontSize="22" fontWeight="bold" letterSpacing="-1">
              fika.
            </text>
            <circle cx="150" cy="119" r="22" fill={color} />
            <path d="M95 133Q119 100 149 127T205 112V152H95Z" opacity=".6" />
            <path d="M95 117Q117 140 151 132T205 128V152H95Z" />
            <path d="M95 143 Q118 122 149 140T205 137V152H95Z" fill={color} />
            <text x="150" y="174" fontSize="19">
              {name}
            </text>
            <text x="150" y="187" fontSize="7" letterSpacing="2">
              250 G
            </text>
          </g>
          <path
            fill={'url(#' + id + ')'}
            d="M88 28Q150 31 212 28L211 48Q227 114 222 208L218 223Q150 231 82 223L78 208Q73 114 89 48Z"
          />
        </g>
      </svg>
    </div>
  )
}

export function CoffeeArt() {
  return (
    <svg className="coffee-art" viewBox="0 0 350 220" aria-hidden="true">
      <circle cx="191" cy="114" r="101" fill="#f3ad7d" />
      <g transform="rotate(-24 192 115)">
        <ellipse cx="184" cy="132" rx="85" ry="79" fill="#993f2e" opacity=".4" />
        <circle cx="191" cy="113" r="82" fill="#ffe5c0" />
        <circle cx="191" cy="113" r="69" fill="#edc59a" />
        <rect x="231" y="104" width="46" height="19" rx="9" fill="#fffae9" />
        <circle cx="191" cy="113" r="58" fill="#fffae9" />
        <circle cx="191" cy="113" r="51" fill="#864029" />
        <circle cx="193" cy="116" r="46" fill="#b86439" />
        <path
          fill="#fff1d2"
          d="M191 151C182 140 146 125 156 103Q160 129 186 130C163 119 156 97 170 94Q169 107 186 114C161 88 191 80 192 96C202 79 223 97 198 114Q215 107 214 94C228 97 221 119 198 130Q224 129 228 103C238 125 202 140 191 151Z"
        />
      </g>
      <g fill="#89ad7d">
        <path d="M12 222Q94 161 105 27Q52 32 68 133Q16 85 1 98Q-5 138 54 164Z" />
        <path d="M65 135Q96 74 148 79Q139 122 65 135M35 185Q87 139 121 162Q91 198 35 185M253 221Q267 150 348 137Q314 191 253 221M280 195Q303 106 348 72Q357 142 280 195" />
      </g>
      <g fill="#e86243">
        <circle cx="91" cy="142" r="11" />
        <circle cx="67" cy="153" r="9" />
        <circle cx="288" cy="194" r="13" />
        <circle cx="310" cy="182" r="10" />
      </g>
    </svg>
  )
}

'use client'

export default function ClientPayment({
  label,
  marker,
}: {
  label: string
  marker: { 'data-i18n-key'?: string }
}) {
  return (
    <button type="button" {...marker}>
      {label}
    </button>
  )
}

import type { RegionalSettings } from 'dev-i18n-studio'
import { useEffect, useRef, useState } from 'react'
import { Earth, X } from 'lucide-react'
import { currencies, initial, presets, regions, zones } from './presets'
import './simulator.css'

type Props = {
  current: RegionalSettings | undefined
  onChange: (settings: RegionalSettings | undefined) => void
}
export default function LocaleSimulator({ current, onChange }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="region-trigger"
        aria-haspopup="dialog"
        aria-label="Locale simulator"
        title="Locale simulator"
        aria-pressed={!!current}
        onClick={() => setOpen(true)}
      >
        <Earth />
        {current?.region ?? 'Locale'}
      </button>
      {open && (
        <RegionalDialog current={current} onChange={onChange} onClose={() => setOpen(false)} />
      )}
    </>
  )
}
function RegionalDialog({ current, onChange, onClose }: Props & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const [draft, setDraft] = useState(current ?? initial)
  const preset = presets.find(
    (item) =>
      item.region === draft.region &&
      item.currency === draft.currency &&
      item.timeZone === draft.timeZone &&
      item.direction === draft.direction &&
      item.hourCycle === draft.hourCycle,
  )
  function apply(value: RegionalSettings | undefined) {
    ref.current?.close()
    onChange(value)
  }
  return (
    <dialog className="simulator" ref={ref} onClose={onClose} aria-labelledby="region-title">
      <div className="region-heading">
        <h2 id="region-title">Locale simulator</h2>
        <button aria-label="Close" onClick={() => ref.current?.close()}>
          <X />
        </button>
      </div>
      <p>Apply regional settings to the embedded preview. The preview language stays the same.</p>
      <label>
        Regional preset
        <select
          value={preset?.region ?? ''}
          onChange={(event) =>
            setDraft(presets.find((item) => item.region === event.target.value) ?? draft)
          }
        >
          <option disabled value="">
            Custom
          </option>
          {regions.map(({ region, name }) => (
            <option key={region} value={region}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="region-controls">
        <label>
          Formatting locale
          <select
            value={draft.region}
            onChange={(event) => setDraft({ ...draft, region: event.target.value })}
          >
            {regions.map(({ region }) => (
              <option key={region}>{region}</option>
            ))}
          </select>
        </label>
        <label>
          Currency
          <select
            value={draft.currency}
            onChange={(event) => setDraft({ ...draft, currency: event.target.value })}
          >
            {currencies.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </label>
        <label className="region-zone">
          Time zone
          <select
            value={draft.timeZone}
            onChange={(event) => setDraft({ ...draft, timeZone: event.target.value })}
          >
            {zones.map((zone) => (
              <option key={zone}>{zone}</option>
            ))}
          </select>
        </label>
        <label>
          Hour cycle
          <select
            value={draft.hourCycle}
            onChange={(event) =>
              setDraft({ ...draft, hourCycle: event.target.value === 'h12' ? 'h12' : 'h23' })
            }
          >
            <option value="h12">12-hour</option>
            <option value="h23">24-hour</option>
          </select>
        </label>
        <label>
          Direction
          <select
            value={draft.direction}
            onChange={(event) =>
              setDraft({ ...draft, direction: event.target.value === 'rtl' ? 'rtl' : 'ltr' })
            }
          >
            <option value="ltr">Left to right</option>
            <option value="rtl">Right to left</option>
          </select>
        </label>
      </div>
      <p>Applying or resetting reloads the preview. Currency changes do not convert amounts.</p>
      <footer>
        <button disabled={!current} onClick={() => apply(undefined)}>
          Reset settings
        </button>
        <button type="submit" onClick={() => apply(draft)}>
          Apply settings
        </button>
      </footer>
    </dialog>
  )
}

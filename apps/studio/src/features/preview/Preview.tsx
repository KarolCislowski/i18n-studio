import LocaleSimulator from '../locale-simulator'
import { pseudoModes } from './pseudolocalization'
import './preview.css'
import {
  Monitor,
  Smartphone,
  Tablet,
  RotateCw,
  ExternalLink,
  PanelLeft,
  PanelRight,
  Globe,
} from 'lucide-react'
import { useState } from 'react'
import type { usePreview } from './usePreview'

const devices = [
  ['Desktop', Monitor],
  ['Tablet', Tablet],
  ['Mobile', Smartphone],
] as const

type Props = {
  preview: ReturnType<typeof usePreview>
  left: boolean
  right: boolean
  toggleLeft: () => void
  toggleRight: () => void
}
export default function Preview({ preview, left, right, toggleLeft, toggleRight }: Props) {
  const [device, setDevice] = useState('Desktop')
  return (
    <main>
      <div className="toolbar">
        <button
          aria-label="Toggle catalog"
          title="Toggle catalog"
          aria-pressed={left}
          onClick={toggleLeft}
        >
          <PanelLeft />
        </button>
        <button aria-label="Reload preview" title="Reload preview" onClick={() => preview.open()}>
          <RotateCw />
        </button>
        <code>
          <Globe />
          {preview.route}
        </code>
        {!preview.detached &&
          (preview.language?.pseudolocalization || preview.pseudo !== 'off') && (
            <select
              className="pseudo-mode"
              aria-label="Pseudolocalization"
              title="Pseudolocalization"
              value={preview.pseudo}
              onChange={(event) => preview.changePseudo(event.target.value)}
            >
              {pseudoModes.map(([mode, label]) => (
                <option key={mode} value={mode}>
                  {label}
                </option>
              ))}
            </select>
          )}
        {!preview.detached && (preview.language?.localeSimulator || preview.regional) && (
          <LocaleSimulator current={preview.regional} onChange={preview.changeRegional} />
        )}
        <div className="devices">
          {devices.map(([name, Icon]) => (
            <button
              key={name}
              title={name + ' preview'}
              aria-label={name + ' preview'}
              aria-pressed={device === name}
              disabled={preview.detached}
              onClick={() => setDevice(name)}
            >
              <Icon />
            </button>
          ))}
        </div>
        <button
          title="Open externally"
          aria-label="Open externally"
          onClick={() => preview.open(true)}
        >
          <ExternalLink />
        </button>
        <button
          aria-label="Toggle inspector"
          title="Toggle inspector"
          aria-pressed={right}
          onClick={toggleRight}
        >
          <PanelRight />
        </button>
      </div>
      {preview.error && <p role="alert">{preview.error}</p>}
      <div className="canvas">
        {preview.detached ? (
          <button onClick={() => preview.open()}>Return to embedded preview</button>
        ) : (
          <iframe
            ref={preview.frame}
            key={preview.version}
            title="Application preview"
            src={preview.url}
            data-device={device}
          />
        )}
      </div>
    </main>
  )
}

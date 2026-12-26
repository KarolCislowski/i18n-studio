import { marketUrl } from './useMarkets'
import { MarketSelect } from '../media'
import { PreviewAddress } from './PreviewAddress'
import { comparisonUrl } from './comparison'
import { locales, languageName } from '../../shared/languages'
import LocaleSimulator from '../locale-simulator'
import { pseudoModes } from './pseudolocalization'
import './preview.css'
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  LayoutGrid,
  Monitor,
  Smartphone,
  Tablet,
  RotateCw,
  ExternalLink,
  PanelLeft,
  PanelRight,
} from 'lucide-react'
import { useState, type ComponentPropsWithRef } from 'react'
import type { usePreview } from './usePreview'

// Only a new frame should load the requested URL. Writing src again after
// in-app navigation would reload the document and discard its local state.
function PreviewFrame({ src, ...props }: ComponentPropsWithRef<'iframe'>) {
  const [initialUrl] = useState(src)
  return <iframe {...props} src={initialUrl} />
}

const devices = [
  ['Desktop', Monitor],
  ['Tablet', Tablet],
  ['Mobile', Smartphone],
] as const

type Props = {
  preview: ReturnType<typeof usePreview>
  left: boolean
  right: boolean
  openLocale: () => void
  toggleLeft: () => void
  toggleRight: () => void
}
export default function Preview({
  preview,
  left,
  right,
  openLocale,
  toggleLeft,
  toggleRight,
}: Props) {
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
        <button aria-label="Back" title="Back" disabled={!preview.back} onClick={preview.back}>
          <ArrowLeft />
        </button>
        <button
          aria-label="Forward"
          title="Forward"
          disabled={!preview.forward}
          onClick={preview.forward}
        >
          <ArrowRight />
        </button>
        <button aria-label="Reload preview" title="Reload preview" onClick={() => preview.open()}>
          <RotateCw />
        </button>
        <PreviewAddress
          key={preview.version + ':' + preview.route}
          route={preview.route}
          recent={preview.recent}
          detached={preview.detached}
          onNavigate={(path) => preview.open(false, path)}
        />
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
          <LocaleSimulator current={preview.regional} open={openLocale} />
        )}
        {!preview.detached && !preview.comparing && !!preview.markets.length && (
          <label className="preview-market">
            Market
            <MarketSelect
              label="Preview market"
              markets={preview.markets}
              value={preview.market}
              change={preview.changeMarket}
            />
          </label>
        )}
        {preview.canCompare && (
          <button
            className="compare"
            aria-label="Compare languages"
            aria-pressed={preview.comparing}
            onClick={preview.toggleComparison}
          >
            <Columns2 />
            Compare
          </button>
        )}
        {preview.comparing && locales.length > 2 && (
          <button
            className="compare"
            title="Grid layout"
            aria-label="Grid layout"
            aria-pressed={preview.comparison.languages.length > 2}
            onClick={preview.comparison.toggleGrid}
          >
            <LayoutGrid />
            Grid
          </button>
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
          disabled={preview.comparing}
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
      <div className={preview.comparing ? 'canvas comparison' : 'canvas'}>
        {preview.detached ? (
          <button onClick={() => preview.open()}>Return to embedded preview</button>
        ) : preview.comparing ? (
          preview.comparison.languages.map((locale, index) => (
            <div className="comparison-pane" key={index}>
              <div className="pane-options">
                <label>
                  {index + 1}
                  <select
                    aria-label={'Language for preview ' + (index + 1)}
                    value={locale}
                    onChange={(event) => preview.comparison.change(index, event.target.value)}
                  >
                    {locales.map((code) => (
                      <option key={code} value={code}>
                        {languageName(code)}
                      </option>
                    ))}
                  </select>
                </label>
                <MarketSelect
                  label={'Market for preview ' + (index + 1)}
                  markets={preview.markets}
                  value={preview.comparison.markets[index] ?? ''}
                  change={(id) => preview.comparison.changeMarket(index, id)}
                />
              </div>
              {preview.comparison.unavailable.includes(index) && (
                <span role="alert">Language unavailable on this route.</span>
              )}
              <PreviewFrame
                key={[
                  preview.version,
                  locale,
                  preview.comparison.markets[index],
                  preview.comparison.revisions[index] ?? 0,
                ].join(':')}
                ref={(frame) => preview.comparison.register(index, frame)}
                title={'Preview ' + (index + 1)}
                src={marketUrl(
                  comparisonUrl(preview.url, locale),
                  preview.comparison.markets[index] ?? '',
                )}
                data-device={device}
              />
            </div>
          ))
        ) : (
          <PreviewFrame
            ref={preview.frame}
            key={preview.version + ':' + preview.market + ':' + preview.renderingSample}
            title="Application preview"
            src={marketUrl(preview.url, preview.market)}
            data-device={device}
          />
        )}
      </div>
    </main>
  )
}

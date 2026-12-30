import { useState } from 'react'
import { CircleHelp, GraduationCap, Sparkles } from 'lucide-react'
import { handbookOrigin, HelpLink } from '../../shared/HelpLink'
import { ToolDialog } from '../workspace-windows'
import './help.css'

declare const __STUDIO_VERSION__: string
const storageKey = 'studio.help.version'
function notice() {
  try {
    const seen = localStorage.getItem(storageKey)
    if (!seen) return 'Try Studio'
    if (seen !== __STUDIO_VERSION__) return "What's new"
  } catch {
    // Keep Help available without persistent notices.
  }
  return ''
}

export function useHelp() {
  const [badge, setBadge] = useState(notice)
  const label = badge ? 'Help · ' + badge : 'Help'
  function acknowledge() {
    setBadge('')
    try {
      localStorage.setItem(storageKey, __STUDIO_VERSION__)
    } catch {
      // The badge stays dismissed for this session.
    }
  }
  return { badge, label, acknowledge }
}

export function HelpButton({ help, open }: { help: ReturnType<typeof useHelp>; open: () => void }) {
  return (
    <button
      className="help-trigger"
      data-notice={Boolean(help.badge)}
      aria-label={help.label}
      title={help.label}
      onClick={open}
    >
      <CircleHelp />
    </button>
  )
}

export function HelpDialog({ close, acknowledge }: { close: () => void; acknowledge: () => void }) {
  const [screen, show] = useState<'menu' | 'practice' | 'news'>('menu')
  return (
    <ToolDialog className="help-dialog" title="Help" close={close} width={500} height={470}>
      {screen === 'menu' ? (
        <>
          <p>Practice with a sample translation. Your project stays unchanged.</p>
          <button autoFocus className="help-primary" onClick={() => show('practice')}>
            <GraduationCap />
            Try Studio
          </button>
          <button
            onClick={() => {
              acknowledge()
              show('news')
            }}
          >
            <Sparkles />
            What's new
          </button>
          {handbookOrigin() && (
            <>
              <p>
                Open the command palette and type <kbd>?</kbd> followed by a topic to search the
                handbook.
              </p>
              <HelpLink topic="tutorial" />
              <HelpLink topic="handbook" />
            </>
          )}
        </>
      ) : (
        <>
          {screen === 'practice' ? <Practice finish={close} /> : <Highlights />}
          <button autoFocus={screen === 'news'} onClick={() => show('menu')}>
            Back to help
          </button>
        </>
      )}
    </ToolDialog>
  )
}

function Practice({ finish }: { finish: () => void }) {
  const [selected, select] = useState(false)
  const [draft, edit] = useState('')
  return (
    <>
      <h2>Try Studio</h2>
      {!selected ? (
        <>
          <p>
            1 of 2 · With Inspect on, click a label in the preview to find its key. Try it on this
            sample button.
          </p>
          <button autoFocus className="help-primary" onClick={() => select(true)}>
            Checkout
          </button>
        </>
      ) : (
        <>
          <p>
            2 of 2 · The Inspector shows the key <code>cart.checkout</code>. Translate “Checkout”
            and watch the preview change.
          </p>
          <label>
            Practice translation
            <input autoFocus value={draft} onChange={(event) => edit(event.target.value)} />
          </label>
          <div className="practice-preview">
            Preview <output>{draft.trim() || 'Checkout'}</output>
          </div>
          <p>In your project, review the result before saving. Finish discards this sample.</p>
          <button className="help-primary" onClick={finish}>
            Finish
          </button>
        </>
      )}
    </>
  )
}

function Highlights() {
  return (
    <>
      <h2>Studio {__STUDIO_VERSION__}</h2>
      <p>
        Set up React + Vite with the same Studio package. Run dev-i18n-studio init in your app and
        review the proposed views and use-intl integration.
      </p>
      <p>
        Run dev-i18n-studio skills context to check which framework and translation runtime Studio
        detects before handing a task to a coding agent.
      </p>
      <HelpLink topic="react" />
    </>
  )
}

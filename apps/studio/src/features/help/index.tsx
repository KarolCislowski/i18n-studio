import { useState } from 'react'
import { CircleHelp, X, GraduationCap, Sparkles } from 'lucide-react'
import { handbookOrigin, HelpLink } from '../../shared/HelpLink'
import { useModalDialog } from '../../shared/useModalDialog'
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

export default function Help() {
  const [badge, setBadge] = useState(notice)
  const [open, setOpen] = useState(false)
  const label = badge ? 'Help · ' + badge : 'Help'
  function acknowledge() {
    setBadge('')
    try {
      localStorage.setItem(storageKey, __STUDIO_VERSION__)
    } catch {
      // The badge stays dismissed for this session.
    }
  }
  return (
    <>
      <button
        className="help-trigger"
        data-notice={Boolean(badge)}
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
      >
        <CircleHelp />
      </button>
      {open && (
        <HelpDialog
          close={() => {
            acknowledge()
            setOpen(false)
          }}
          acknowledge={acknowledge}
        />
      )}
    </>
  )
}

function HelpDialog({ close, acknowledge }: { close: () => void; acknowledge: () => void }) {
  const [screen, show] = useState<'menu' | 'practice' | 'news'>('menu')
  const dialog = useModalDialog()
  return (
    <dialog className="help-dialog" aria-label="Help" ref={dialog} onCancel={close}>
      <button className="help-close" aria-label="Close help" onClick={close}>
        <X />
      </button>
      {screen === 'menu' ? (
        <>
          <h2>Help</h2>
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
    </dialog>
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
      {__STUDIO_VERSION__.startsWith('1.1.') ? (
        <>
          <p>Add a language in Settings and review coverage before activation.</p>
          <p>Compare translations in the table and transfer messages using JSON, CSV or XLSX.</p>
        </>
      ) : (
        <>
          <p>Choose a theme, resize the panels and pin your favorite views and keys.</p>
          <p>
            Press Ctrl+K or ⌘K to find commands. Inspect hardcoded text to see why a replacement
            needs review.
          </p>
        </>
      )}
    </>
  )
}

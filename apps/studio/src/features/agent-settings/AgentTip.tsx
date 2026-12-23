import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { agentRequest } from '../../shared/catalog'

export default function AgentTip({ open, scope }: { open: () => void; scope: string }) {
  const key = 'i18n-studio.agent-tip.' + scope
  const [show, setShow] = useState(false)
  useEffect(() => {
    let active = true
    try {
      if (localStorage.getItem(key)) return
    } catch {
      /* Storage may be disabled. */
    }
    agentRequest('status')
      .then((state) => {
        if (active && !state.installed && !state.recover) setShow(true)
      })
      .catch(() => {
        /* The AI Agents section reports status errors. */
      })
    return () => {
      active = false
    }
  }, [key])
  function dismiss() {
    setShow(false)
    try {
      localStorage.setItem(key, 'dismissed')
    } catch {
      /* The tip stays hidden for this visit. */
    }
  }
  if (!show) return null
  return (
    <aside className="agent-tip">
      <button type="button" aria-label="Dismiss agent tip" onClick={dismiss}>
        <X size={16} />
      </button>
      <strong>Work with a coding agent?</strong>
      <p>Add a read-only skill to audit translations with Codex, Claude Code or GitHub Copilot.</p>
      <button type="button" onClick={open}>
        Explore AI Agents
      </button>
    </aside>
  )
}

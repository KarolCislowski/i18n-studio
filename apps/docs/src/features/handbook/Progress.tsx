'use client'
import { useEffect, useState } from 'react'
export function Progress({ slug, tasks }: { slug: string; tasks: string[] }) {
  const key = 'docs:learn:' + slug
  const [checked, setChecked] = useState<number[]>([])
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '[]')
      if (Array.isArray(saved)) setChecked(tasks.map((_, i) => i).filter((i) => saved.includes(i)))
    } catch {
      /* Continue in memory if storage is unavailable. */
    }
  }, [key, tasks])
  function update(next: number[]) {
    setChecked(next)
    try {
      if (next.length) localStorage.setItem(key, JSON.stringify(next))
      else localStorage.removeItem(key)
    } catch {
      /* Private browsing may disable storage. */
    }
  }
  return (
    <section className="progress">
      <h2>Check your work</h2>
      {tasks.map((task, i) => (
        <label key={task}>
          <input
            type="checkbox"
            checked={checked.includes(i)}
            onChange={(event) =>
              update(
                event.target.checked ? [...checked, i] : checked.filter((value) => value !== i),
              )
            }
          />
          {task}
        </label>
      ))}
      <div>
        <span role="status">
          {checked.length} of {tasks.length} complete
        </span>
        <button disabled={!checked.length} onClick={() => update([])}>
          Reset progress
        </button>
      </div>
      <small>
        Progress stays in this browser when storage is available. Reset clears only this checklist.
      </small>
    </section>
  )
}

import { randomUUID } from 'node:crypto'
import { lstatSync } from 'node:fs'
import { join } from 'node:path'
import { loadBundle } from '../skills/bundle'
import { skillManager } from '../skills/manager'
import { targets } from '../skills/ownership'

export function setupAgents(root: string, bundleRoot: string) {
  const reviews = new Map<string, { id: string; selection: string[]; revision: string }>()
  function preview(selection: string[]) {
    return skillManager(root, loadBundle(bundleRoot)).preview({
      action: 'init',
      targets: selection,
    })
  }
  function reset() {
    reviews.clear()
  }
  function inspect(input: unknown) {
    if (!Array.isArray(input) || input.length > 3 || input.some((item) => typeof item !== 'string'))
      throw Error('Invalid agent selection')
    const selection = targets(input)
    const directory = (name: string) =>
      lstatSync(join(root, name), { throwIfNoEntry: false })?.isDirectory()
    const suggested = [
      ...(directory('.codex') || directory('.agents') ? ['codex'] : []),
      ...(directory('.claude') ? ['claude'] : []),
      ...(directory('.github') && directory('.github/skills') ? ['copilot'] : []),
    ]
    if (!selection.length) return { suggested, files: [], id: undefined }
    const plan = preview(selection)
    const key = selection.join(',')
    const previous = reviews.get(key)
    const review =
      previous?.revision === plan.revision
        ? previous
        : { id: randomUUID(), selection, revision: plan.revision }
    reviews.set(key, review)
    return { suggested, id: review.id, files: plan.changes }
  }
  function confirmed(id: unknown) {
    const review = [...reviews.values()].find((item) => item.id === id)
    if (!review) throw Error('Review agent files first.')
    const plan = preview(review.selection)
    if (plan.revision !== review.revision) throw Error('Agent files changed.')
    return plan.changes
  }
  return { inspect, confirmed, reset }
}

import { createServer } from 'node:net'
import { once } from 'node:events'
import { validLaunch } from '../src/features/setup-wizard/launch'

export async function portIssue(label: string, port: number, host = 'localhost') {
  const probe = createServer((socket) => socket.destroy())
  try {
    probe.listen({ port, host, exclusive: true })
    await once(probe, 'listening')
    await new Promise<void>((resolve) => probe.close(() => resolve()))
    return ''
  } catch (error) {
    const reason =
      error instanceof Error && 'code' in error && error.code === 'EADDRINUSE'
        ? 'is in use'
        : 'is unavailable'
    return (
      label +
      ' port ' +
      port +
      ' ' +
      reason +
      '. Choose another port or free it before starting the preview.'
    )
  }
}

export async function checkPorts(input: unknown) {
  if (!validLaunch(input)) throw Error('Invalid ports')
  const issues = await Promise.all([
    portIssue('Next.js', input.appPort),
    portIssue('Studio', input.studioPort),
  ])
  return { issues: issues.filter(Boolean) }
}

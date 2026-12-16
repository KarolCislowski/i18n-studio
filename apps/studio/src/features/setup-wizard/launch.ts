export type Launch = { appPort: number; studioPort: number; script?: true }
export const defaultLaunch: Launch = { appPort: 3000, studioPort: 4400 }

export function validPort(port: number) {
  return Number.isInteger(port) && port >= 1 && port <= 65535 && port !== 80
}

export function portError(appPort: number, studioPort: number) {
  if (!validPort(appPort) || !validPort(studioPort))
    return 'Choose ports from 1 to 65535. Port 80 cannot be used with an explicit HTTP port.'
  if (appPort === studioPort) return 'Use different ports for Next.js and Studio.'
  return ''
}

export function validLaunch(value: unknown): value is Launch {
  return (
    !!value &&
    typeof value === 'object' &&
    'appPort' in value &&
    'studioPort' in value &&
    typeof value.appPort === 'number' &&
    typeof value.studioPort === 'number' &&
    !portError(value.appPort, value.studioPort) &&
    (!('script' in value) || value.script === true) &&
    Object.keys(value).every((key) => ['appPort', 'studioPort', 'script'].includes(key))
  )
}

export function appOrigin(launch = defaultLaunch) {
  return 'http://localhost:' + launch.appPort
}

export function devCommand(port: number) {
  return 'dev-i18n-studio dev -- next dev --hostname localhost --port ' + port
}

export function launchCommand(manager: string, launch: Launch) {
  if (launch.script) {
    if (manager === 'Yarn') return 'yarn dev:i18n'
    if (manager === 'pnpm') return 'pnpm dev:i18n'
    if (manager === 'Bun') return 'bun run dev:i18n'
    return 'npm run dev:i18n'
  }
  const runner =
    manager === 'Yarn'
      ? 'yarn'
      : manager === 'pnpm'
        ? 'pnpm exec'
        : manager === 'Bun'
          ? 'bun run'
          : 'npx --no-install'
  return runner + ' ' + devCommand(launch.appPort)
}

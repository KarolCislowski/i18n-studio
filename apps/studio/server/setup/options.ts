export function setupOptions(args: string[]) {
  let port = 0
  let open = true
  const usage = 'Usage: dev-i18n-studio init [--port <1-65535>] [--no-open]'
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--no-open' && open) open = false
    else if (args[i] === '--port' && !port) {
      const value = args[++i]
      if (!value || !/^[1-9]\d{0,4}$/.test(value) || Number(value) > 65535) throw new Error(usage)
      port = Number(value)
    } else throw new Error(usage)
  }
  return { port, open }
}

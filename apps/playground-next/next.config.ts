import type { NextConfig } from 'next'

// Use the TypeScript 6 API so type checks also work when child process output is restricted.
export default { experimental: { useTypeScriptCli: false } } satisfies NextConfig

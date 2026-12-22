import { cpSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function createShop(cwd: string, live = false) {
  mkdirSync(join(cwd, 'node_modules'))
  if (live) {
    for (const entry of ['package.json', 'dist'])
      cpSync(resolve('packages/cli', entry), join(cwd, 'node_modules/dev-i18n-studio', entry), {
        recursive: true,
      })
  }
  for (const name of ['next', 'next-intl', 'react', 'react-dom', 'typescript', '@types']) {
    const root = ['typescript', '@types'].includes(name) ? '.' : 'apps/playground-next'
    symlinkSync(resolve(root, 'node_modules', name), join(cwd, 'node_modules', name), 'junction')
  }
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({
      name: 'shop',
      ...(live ? { devDependencies: { 'dev-i18n-studio': '^0.1.0-beta.1' } } : {}),
      dependencies: { next: '^16', 'next-intl': '^4', react: '^19', 'react-dom': '^19' },
    }),
  )
  writeFileSync(
    join(cwd, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        moduleResolution: 'bundler',
        module: 'esnext',
        jsx: 'react-jsx',
        target: 'ES2023',
        skipLibCheck: true,
        resolveJsonModule: true,
      },
    }),
  )
  mkdirSync(join(cwd, 'src/app/products/[id]'), { recursive: true })
  mkdirSync(join(cwd, 'src/app/api'))
  writeFileSync(
    join(cwd, 'src/app/api/route.ts'),
    'export function GET(){return new Response("OK")}',
  )
  writeFileSync(
    join(cwd, 'src/app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}) {return <html><body>{children}</body></html>}',
  )
  if (live) {
    writeFileSync(
      join(cwd, 'next.config.ts'),
      `import type { NextConfig } from 'next'
const nextConfig: NextConfig = { poweredByHeader: false, reactStrictMode: true }
export default nextConfig
`,
    )
    writeFileSync(join(cwd, 'src/app/theme.css'), '.store { --brand: indigo; }')
    writeFileSync(
      join(cwd, 'src/providers.tsx'),
      `'use client'
import {useLocale} from 'next-intl'
export function Providers({children}:{children:React.ReactNode}){
 return <div data-provider={useLocale()}>{children}</div>
}`,
    )
    writeFileSync(
      join(cwd, 'src/app/layout.tsx'),
      `import './theme.css'
import {Providers} from '../providers'
export const metadata={title:'Custom shop title'}
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
 return <html lang="en" suppressHydrationWarning><body className="store"><Providers>{children}</Providers></body></html>
}`,
    )
  }
  for (const path of ['page.tsx', 'products/[id]/page.tsx'])
    writeFileSync(
      join(cwd, 'src/app', path),
      'export default function Page(){return <h1>Shop</h1>}',
    )
}

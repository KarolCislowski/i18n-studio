import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function prepareComplexShop(cwd, yarn) {
  yarn('add', '-D', '@next/bundle-analyzer@16.5.1')
  mkdirSync(join(cwd, 'app/@modal'))
  writeFileSync(join(cwd, 'app/@modal/default.tsx'), 'export default function Modal(){return null}')
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    `
import type {Metadata} from 'next'
import {Suspense} from 'react'
import Script from 'next/script'
export function generateMetadata(): Metadata {return {title:'Shop'}}
export default async function RootLayout({children,modal}:{children:React.ReactNode;modal:React.ReactNode}){
 const analytics=process.env.SHOP_ANALYTICS
 return <html lang="en" translate="no">{analytics && <Script src={analytics}/>}<body>
 <Suspense fallback={null}><div>{children}{modal}</div></Suspense>
 </body></html>
}`,
  )
  writeFileSync(
    join(cwd, 'next.config.ts'),
    `
import type { NextConfig } from 'next'
import {join} from 'node:path'
function tracingRoot(){return join(__dirname, '.')}
const nextConfig: NextConfig = {
  distDir: process.env.SHOP_TEST ? '.shop' : '.next',
  outputFileTracingRoot: tracingRoot(),
  allowedDevOrigins: (process.env.SHOP_HOSTS ?? '').split(',').filter(Boolean),
  headers: async () => [{source:'/',headers:[{key:'X-Shop',value:'active'}]}],
  rewrites: async () => [],
  generateBuildId: async () => 'shop'
}
const withBundleAnalyzer = require('@next/bundle-analyzer')({enabled:false})
module.exports = withBundleAnalyzer(nextConfig)
`,
  )
}

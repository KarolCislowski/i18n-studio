import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function prepareComplexShop(cwd, yarn) {
  yarn('add', '-D', '@next/bundle-analyzer@16.5.1')
  writeFileSync(
    join(cwd, 'features/ui.tsx'),
    `
import type {ComponentProps} from 'react'
export function Opportunities(){
 const jobsCount = 25000
 return <h3>{jobsCount} jobs</h3>
}
export function BrandHero({children}: {children: string}) {return <p>{children}</p>}
export function H1({sx, ...props}: ComponentProps<'h1'> & {sx: {mb:number}}) {return <h1 style={{marginBottom:sx.mb}} {...props}/>}
export function Typography(props: ComponentProps<'h2'>) {return <h2 {...props}/>}
export function Button({children,...props}: ComponentProps<'button'>) {return <button {...props}>{children}<span aria-hidden="true"/></button>}
`,
  )
  mkdirSync(join(cwd, 'app/@modal'))
  writeFileSync(join(cwd, 'app/@modal/default.tsx'), 'export default function Modal(){return null}')
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    `
import type {Metadata} from 'next'
import {Suspense} from 'react'
import Script from 'next/script'
import {Opportunities, BrandHero, H1, Typography, Button} from '../features/ui'
export function generateMetadata(): Metadata {return {title:'Shop'}}
export default async function RootLayout({children,modal}:{children:React.ReactNode;modal:React.ReactNode}){
 const styles = {heroHeader:'hero'}
 const analytics=process.env.SHOP_ANALYTICS
 return <html lang="en" translate="no">{analytics && <Script src={analytics}/>}<body>
 <Suspense fallback={null}><div><Opportunities/><BrandHero>Build your future</BrandHero><H1 className={styles.heroHeader} sx={{ mb: 2 }}>
            Get Hired Faster
          </H1><Typography>Explore the collection</Typography><Button>Start shopping</Button>{children}{modal}</div></Suspense>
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

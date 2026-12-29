import { metadataStore } from './metadata'
import { it, expect, afterEach, afterAll } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareSource, inspectSource } from './source'
const root = mkdtempSync(join(tmpdir(), 'studio-source-'))
const text =
  "import {useTranslations} from 'next-intl'\nconst t=useTranslations();const el=<b>Pay</b>"
const location = {
  path: 'Card.tsx',
  line: 2,
  offset: text.indexOf('Pay'),
  revision: createHash('sha256').update(text).digest('hex'),
}
const file = join(root, location.path)
writeFileSync(file, text)
symlinkSync(file, join(root, 'link.tsx'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
afterEach(() => writeFileSync(file, text))

it.each(['../Card.tsx', 'node_modules/Card.tsx', 'link.tsx', 'Card.js', '/tmp/Card.tsx'])(
  'refuses unsafe source path %s',
  (path) => {
    expect(() => prepareSource(root, { ...location, path }, 'pay')).toThrow(/source path/i)
  },
)
it('rolls back the source if the catalog commit fails', () => {
  const plan = prepareSource(root, location, 'pay')
  expect(plan.after).toBe("<b>{t('pay')}</b>")
  expect(() =>
    plan.apply(() => {
      throw new Error('conflict')
    }),
  ).toThrow('conflict')
  expect(readFileSync(file, 'utf8')).toBe(text)
})
it('rechecks the source immediately before writing', () => {
  const plan = prepareSource(root, location, 'pay')
  writeFileSync(file, text + ' ')
  expect(() => plan.apply(() => {})).toThrow(/source changed/i)
  expect(readFileSync(file, 'utf8')).toBe(text + ' ')
})

it('rejects source replacement when a reviewed occurrence is excluded in another session', () => {
  const occurrence = 'a'.repeat(64)
  const target = { ...location, occurrence }
  const plan = prepareSource(root, target, 'pay')
  metadataStore(root).setExcluded(occurrence, true)
  expect(() => plan.apply(() => {})).toThrow(/excluded/i)
  expect(() => prepareSource(root, target, 'pay')).toThrow(/excluded/i)
  expect(readFileSync(file, 'utf8')).toBe(text)
})

it.each([
  [
    'export async function Card(){return <b>Pay</b>}',
    'await getTranslations()',
    'next-intl/server',
  ],
  ["'use client'\nexport function Card(){return <b>Pay</b>}", 'useTranslations()', 'next-intl'],
])(
  'previews the first translator for %s without writing before apply',
  (source, call, moduleName) => {
    writeFileSync(file, source)
    const target = {
      ...location,
      revision: createHash('sha256').update(source).digest('hex'),
      offset: source.indexOf('Pay'),
      line: source.split('\n').length,
    }
    expect(() => prepareSource(root, target, 'cart.pay')).toThrow()
    const plan = prepareSource(root, target, 'cart.pay', true)
    expect(plan.addsTranslator).toBe(true)
    expect(plan.after).toContain("from '" + moduleName + "'")
    expect(plan.after).toContain(call)
    expect(plan.after).toContain("{t('cart.pay')}")
    expect(readFileSync(file, 'utf8')).toBe(source)
    plan.apply(() => {})
    const updated = readFileSync(file, 'utf8')
    expect(updated).toContain('const t = ' + call)
    if (source.startsWith("'use client'")) expect(updated.startsWith("'use client'\n")).toBe(true)
  },
)
it.each([
  'export const Card = (t) => <b>Pay</b>',
  'export const Card = () => items.map(() => <b>Pay</b>)',
  'export const Card = (label = <b>Pay</b>) => <span>{label}</span>',
  'export let Card = () => <b>Pay</b>',
  'const Card = () => <b>Pay</b>',
  'export function Card(t){return <b>Pay</b>}',
  'export function Card(){return items.map(()=> <b>Pay</b>)}',
  "export function Card(){'use server'; return <b>Pay</b>}",
  'export function helper(){return <b>Pay</b>}',
  "import {useTranslations} from 'next-intl'; export function Card(){const copy=useTranslations('other');return <b>Pay</b>}",
  "'use client'; export async function Card(){return <b>Pay</b>}",
])('declines unsafe first translator insertion in %s', (source) => {
  writeFileSync(file, source)
  const target = {
    ...location,
    revision: createHash('sha256').update(source).digest('hex'),
    offset: source.indexOf('Pay'),
    line: 1,
  }
  expect(() => prepareSource(root, target, 'cart.pay', true)).toThrow(/translator/)
})

it('matches double quotes, tabs, semicolons and CRLF for a first binding', () => {
  const source = '"use client";\r\nexport function Card(){\r\n\treturn <b>Pay</b>;\r\n}'
  writeFileSync(file, source)
  const plan = prepareSource(
    root,
    {
      ...location,
      revision: createHash('sha256').update(source).digest('hex'),
      offset: source.indexOf('Pay'),
      line: 3,
    },
    'cart.pay',
    true,
  )
  expect(plan.file.to).toBe(
    '"use client";\r\nimport { useTranslations } from "next-intl";\r\nexport function Card(){\r\n\tconst t = useTranslations();\r\n\treturn <b>{t("cart.pay")}</b>;\r\n}',
  )
})

it.each([
  'function ColumnCenter(){return <a>Home</a>}\nexport default ColumnCenter',
  'export const ColumnCenter: React.FC = () => {return <a>Home</a>}',
  'const ColumnCenter = () => (<a>Home</a>)\nexport { ColumnCenter }',
  'const ColumnCenter = () => <a>Home</a>\nexport default ColumnCenter',
])('previews and applies a first translation for %s', (source) => {
  writeFileSync(file, source)
  const target = {
    ...location,
    line: 1,
    offset: source.indexOf('Home'),
    revision: createHash('sha256').update(source).digest('hex'),
  }
  const plan = prepareSource(root, target, 'ui.nav.home', true)
  expect(plan.addsTranslator).toBe(true)
  expect(plan.file.to).toContain('const t = useTranslations()')
  expect(plan.file.to).toContain("<a>{t('ui.nav.home')}</a>")
  expect(readFileSync(file, 'utf8')).toBe(source)
  plan.apply(() => {})
  expect(readFileSync(file, 'utf8')).toBe(plan.file.to)
})

it('inserts one unconditional hook for successive links in a shared client navigation', () => {
  const source = `"use client"
import React, { useMemo } from "react"
import { useHeader } from "../HeaderProvider"
import { OnlyDesktop } from "@demo/components"
import { Link } from "../../index"

export const ColumnCenter = () => {
  const { isLoggedIn } = useHeader()
  const showLoggedOutContent = useMemo(() => !isLoggedIn, [isLoggedIn])
  return (
    <div>{showLoggedOutContent && (
      <OnlyDesktop>
        <Link href={"/"} sx={{ fontSize: 14 }}>
          Home
        </Link>
        <Link href={"/jobs"}>Jobs</Link>
      </OnlyDesktop>
    )}</div>
  )
}`
  writeFileSync(file, source)
  for (const label of ['Home', 'Jobs']) {
    const current = readFileSync(file, 'utf8')
    const offset = current.indexOf(label)
    const plan = prepareSource(
      root,
      {
        ...location,
        offset,
        line: current.slice(0, offset).split('\n').length,
        revision: createHash('sha256').update(current).digest('hex'),
      },
      'ui.nav.' + label.toLowerCase(),
      true,
    )
    expect(plan.addsTranslator).toBe(label === 'Home')
    plan.apply(() => {})
  }
  expect(readFileSync(file, 'utf8')).toBe(
    source
      .replace('"use client"', '"use client"\nimport { useTranslations } from "next-intl"')
      .replace('  const { isLoggedIn }', '  const t = useTranslations()\n  const { isLoggedIn }')
      .replace('Home', '{t("ui.nav.home")}')
      .replace('Jobs', '{t("ui.nav.jobs")}'),
  )
})

it.each([
  [
    "'use client'\nimport {useTranslations as useCopy} from 'next-intl'\nexport function Header(){ const t=useCopy('nav');return <a>{t('home')}</a> }",
    'export const Card = () => <b>Pay</b>',
    'const t = useCopy()',
  ],
  [
    "import {getTranslations as getCopy} from 'next-intl/server'\nexport async function generateMetadata(){const t=await getCopy('meta');return {title:t('title')}}",
    'export default async function Page(){return <b>Pay</b>}',
    'const t = await getCopy()',
  ],
  [
    "import {useTranslations} from 'next-intl'",
    'export function Card(){return <b>Pay</b>}',
    'const t = useTranslations()',
  ],
])(
  'recovers the missing translator without a duplicate import in %s',
  (imports, component, binding) => {
    const source = imports + '\n' + component
    writeFileSync(file, source)
    const target = {
      ...location,
      line: source.split('\n').length,
      offset: source.indexOf('Pay'),
      revision: createHash('sha256').update(source).digest('hex'),
    }
    const plan = prepareSource(root, target, 'cart.pay', true)
    expect(plan.addsTranslator).toBe(true)
    expect(plan.after).toContain(binding)
    expect(plan.after).not.toContain('import ')
    expect(readFileSync(file, 'utf8')).toBe(source)
    plan.apply(() => {})
    const updated = readFileSync(file, 'utf8')
    expect(updated.startsWith(imports + '\n')).toBe(true)
    expect(updated.match(/\bimport\b/g)).toHaveLength(1)
    expect(updated).toContain("<b>{t('cart.pay')}</b>")
  },
)
it('adds the server factory when only a different next-intl helper is imported', () => {
  const source =
    "import {getLocale} from 'next-intl/server'\nexport async function Page(){const locale=await getLocale();return <b>Pay</b>}"
  writeFileSync(file, source)
  const plan = prepareSource(
    root,
    {
      ...location,
      offset: source.indexOf('Pay'),
      revision: createHash('sha256').update(source).digest('hex'),
    },
    'cart.pay',
    true,
  )
  expect(plan.file.to).toContain("import { getTranslations } from 'next-intl/server'")
  expect(plan.file.to).toContain('const t = await getTranslations()')
})
it('scans and batches sibling components with a shared import and scoped local translators', async () => {
  const { prepareBatch } = await import('./setup/copyBatch')
  const { candidates } = await import('./setup/candidates')
  const source =
    "import {useTranslations as useCopy} from 'next-intl'\nexport function Header(){const nav=useCopy('nav');return <a>Pay</a>}\nexport function Card(){return <><b>Pay</b><i>Pay</i></>}"
  writeFileSync(file, source)
  const [header, ...items] = candidates('Card.tsx', source)
  expect(header?.namespaces).toEqual(['nav'])
  expect(header?.canIntroduce).toBeFalsy()
  expect(items.map((item) => item.canIntroduce)).toEqual([true, true])
  const revision = createHash('sha256').update(source).digest('hex')
  const batch = prepareBatch(
    root,
    items.map((item, i) => ({ ...item, id: String(i), path: 'Card.tsx', revision })),
    'cart.pay',
  )
  const updated = batch.files[0]!.to
  expect(updated.match(/const t = useCopy\(\)/g)).toHaveLength(1)
  expect(updated.match(/\bimport\b/g)).toHaveLength(1)
  expect(updated.match(/t\('cart.pay'\)/g)).toHaveLength(2)
  expect(updated).toContain('<a>Pay</a>')
})

function reviewPay(source: string) {
  writeFileSync(file, source)
  return prepareSource(
    root,
    {
      ...location,
      offset: source.indexOf('Pay'),
      line: source.split('\n').length,
      revision: createHash('sha256').update(source).digest('hex'),
    },
    'cart.pay',
    true,
  )
}

it('keeps callback parameters and property names intact in single and batch replacements', async () => {
  const source =
    'export function Card(){const translate = rows.map(t=>t.value);return <><b>Pay</b><i>Pay</i></>}'
  const plan = reviewPay(source)
  expect(plan.file.to).toContain('const translate2 = useTranslations()')
  expect(plan.file.to).toContain("rows.map(t=>t.value);return <><b>{translate2('cart.pay')}</b>")
  const { prepareBatch } = await import('./setup/copyBatch')
  const { candidates } = await import('./setup/candidates')
  const items = candidates(location.path, source)
  expect(items.map((i) => i.canIntroduce)).toEqual([true, true])
  const revision = createHash('sha256').update(source).digest('hex')
  const batch = prepareBatch(
    root,
    items.map((item, i) => ({ ...item, id: String(i), path: location.path, revision })),
    'cart.pay',
  )
  expect(batch.files[0]!.to.match(/translate2\('cart.pay'\)/g)).toHaveLength(2)
  expect(batch.files[0]!.to.match(/const translate2/g)).toHaveLength(1)
  expect(readFileSync(file, 'utf8')).toBe(source)
})
it('avoids collisions with a property named t', () => {
  expect(
    reviewPay('export async function Card(){const stamp=data.t;return <b>Pay</b>}').file.to,
  ).toContain('const translate = await getTranslations()')
})
it.each([
  ["import React from 'react'", 'React.memo(() => <b>Pay</b>)'],
  ["import {memo as cache} from 'react'", 'cache(function Card(){return <b>Pay</b>})'],
  ["import * as R from 'react'", 'R.memo(() => <b>Pay</b>)'],
])('recovers the translator inside a memo component using %s', (imports, expression) => {
  const updated = reviewPay(imports + '\nexport const Card = ' + expression).file.to
  expect(updated).toContain('const t = useTranslations()')
  expect(updated).toContain("<b>{t('cart.pay')}</b>")
  expect(updated.indexOf('const t =')).toBeGreaterThan(updated.indexOf('export const Card'))
})
it.each([
  [
    "import {useTranslations} from 'next-intl'\nexport function Card(){const t=useTranslations('billing');return <b>Pay</b>}",
    /translator.*billing\.pay/,
  ],
  [
    "import {useTranslations} from 'next-intl'\nexport function Card(){const a=useTranslations('cart');const b=useTranslations();return <b>Pay</b>}",
    /Multiple translators.*a, b|Multiple translators.*b, a/,
  ],
  ["import {memo} from 'other'\nexport const Card=memo(()=> <b>Pay</b>)", /exported component/],
  [
    "import {memo} from 'react'\nexport const Card=memo(async ()=> <b>Pay</b>)",
    /exported component/,
  ],
  ['export function Card(){return items.map(()=> <b>Pay</b>)}', /callback/],
  [
    "import {useTranslations} from 'next-intl'\nexport function Card(){const t=useTranslations(scope);return <b>Pay</b>}",
    /dynamic namespace/,
  ],
])('explains why a replacement cannot be prepared in %s', (source, message) => {
  expect(() => reviewPay(source)).toThrow(message)
  expect(readFileSync(file, 'utf8')).toBe(source)
})
it.each([
  ['t', 'true', 'translate'],
  ['translate', 'data.t', 'translate2'],
])('never shadows the factory alias %s', (alias, value, name) => {
  const plan = reviewPay(
    'import {useTranslations as ' +
      alias +
      "} from 'next-intl'\nexport function Card(){const value=" +
      value +
      ';return <b>Pay</b>}',
  )
  expect(plan.file.to).toContain('const ' + name + ' = ' + alias + '()')
})
it('identifies a possible translator prop without shadowing it', () => {
  expect(() => reviewPay('export function Card({t}){return <b>Pay</b>}')).toThrow(
    /already uses .*t.*manually/,
  )
})

it('retains overlapping translator scopes for key suggestions on scanned labels', async () => {
  const { candidates } = await import('./setup/candidates')
  const source =
    "import {useTranslations} from 'next-intl';export function Nav(){const a=useTranslations();const b=useTranslations('ui');return <a>Home</a>}"
  const [item] = candidates('Nav.tsx', source)
  expect(item?.namespaces).toEqual([''])
  expect(item?.translatorScopes?.sort()).toEqual(['', 'ui'])
})

it('previews only a verified label and offers a local editor location without writing', () => {
  const result = inspectSource(root, location)
  expect(result.component).toBe('b')
  expect(result.lines).toContainEqual({ line: 2, text: text.split('\n')[1] })
  expect(result.editor).toMatch(/^vscode:\/\/file\/.*Card\.tsx:2:\d+$/)
  expect(readFileSync(file, 'utf8')).toBe(text)
})
it('refuses stale, forged, excluded or untrusted inspection targets', () => {
  for (const patch of [
    { path: '../Card.tsx' },
    { path: 'link.tsx' },
    { path: '@workspace/missing/Card.tsx' },
    { line: 1 },
    { offset: 0 },
    { revision: 'a'.repeat(64) },
    { occurrence: 'a'.repeat(64) },
  ]) {
    expect(() => inspectSource(root, { ...location, ...patch })).toThrow()
  }
})

it('checks the actual source occurrence even if the request omits the identifier', async () => {
  const { candidates } = await import('./setup/candidates')
  const id = candidates(location.path, text)[0]!.occurrence
  metadataStore(root).setExcluded(id, true)
  try {
    expect(() => inspectSource(root, location)).toThrow(/verified label/)
  } finally {
    metadataStore(root).setExcluded(id, false)
  }
})

it('inspects React labels, inserts one use-intl hook per component and honors exclusions', async () => {
  const pkg = join(root, 'package.json')
  writeFileSync(
    pkg,
    JSON.stringify({
      dependencies: { react: '19', 'use-intl': '4' },
      devDependencies: { vite: '8' },
    }),
  )
  try {
    const source = 'export function Card(){return <><b>Pay</b><i>Pay</i></>}'
    const revision = createHash('sha256').update(source).digest('hex')
    const plan = reviewPay(source)
    expect(plan.file.to).toContain("from 'use-intl'")
    expect(plan.file.to).not.toContain('next-intl')
    const { scanProject } = await import('./setup/scan')
    const { prepareBatch } = await import('./setup/copyBatch')
    const scan = await scanProject(root, new Map(), new AbortController().signal)
    const targets = [...scan.locations].map(([id, item]) => ({ ...item, id }))
    expect(targets).toHaveLength(2)
    expect(inspectSource(root, targets[0])).toMatchObject({ component: 'b' })
    const batch = prepareBatch(root, targets, 'cart.pay')
    const updated = batch.files[0]!.to
    expect(updated.match(/useTranslations\(\)/g)).toHaveLength(1)
    expect(updated.match(/t\('cart.pay'\)/g)).toHaveLength(2)
    expect(updated).toContain("from 'use-intl'")
    const occurrence = scan.report.items[0]!.occurrence
    metadataStore(root).setExcluded(occurrence, true)
    try {
      expect(() =>
        prepareSource(root, { ...targets[0], revision, occurrence }, 'cart.pay', true),
      ).toThrow(/excluded/)
    } finally {
      metadataStore(root).setExcluded(occurrence, false)
    }
    writeFileSync(pkg, JSON.stringify({ dependencies: { 'next-intl': '4' } }))
    expect(() => batch.apply()).toThrow(/runtime/i)
    expect(() => plan.apply()).toThrow(/runtime/i)
    expect(readFileSync(file, 'utf8')).toBe(source)
  } finally {
    rmSync(pkg)
  }
})
it('reuses use-intl aliases, respects namespaces and refuses async or ambiguous React edits', async () => {
  const pkg = join(root, 'package.json')
  writeFileSync(
    pkg,
    JSON.stringify({ dependencies: { 'use-intl': '4' }, devDependencies: { vite: '8' } }),
  )
  try {
    const alias = "import {useTranslations as useCopy} from 'use-intl'\n"
    expect(reviewPay(alias + 'export const Card=()=> <b>Pay</b>').file.to).toContain(
      'const t = useCopy()',
    )
    const namespaced = alias + "export function Card(){const t=useCopy('cart');return <b>Pay</b>}"
    const { scanProject } = await import('./setup/scan')
    expect(reviewPay(namespaced).file.to).toContain("t('pay')")
    expect(
      (await scanProject(root, new Map(), new AbortController().signal)).report.items[0]
        ?.namespaces,
    ).toEqual(['cart'])
    expect(() => reviewPay(namespaced.replace("'cart'", "'shop'"))).toThrow(/namespace/i)
    expect(() => reviewPay('export async function Card(){return <b>Pay</b>}')).toThrow()
    expect((await scanProject(root, new Map(), new AbortController().signal)).locations.size).toBe(
      0,
    )
    writeFileSync(pkg, JSON.stringify({ dependencies: { 'use-intl': '4', 'next-intl': '4' } }))
    expect(() => reviewPay('export function Card(){return <b>Pay</b>}')).toThrow(/runtime/i)
  } finally {
    rmSync(pkg)
  }
})

it('reuses cloned scan entries only while the translation runtime is unchanged', async () => {
  const pkg = join(root, 'package.json')
  const { scanProject } = await import('./setup/scan')
  const index = new Map()
  const signal = new AbortController().signal
  writeFileSync(file, 'export async function Card(){return <b>Pay</b>}')
  try {
    writeFileSync(pkg, JSON.stringify({ dependencies: { 'next-intl': '4' } }))
    expect((await scanProject(root, index, signal)).locations.size).toBe(1)
    expect((await scanProject(root, new Map(index), signal)).report.reused).toBe(1)
    writeFileSync(pkg, JSON.stringify({ dependencies: { 'use-intl': '4' } }))
    expect((await scanProject(root, new Map(index), signal)).locations.size).toBe(0)
  } finally {
    rmSync(pkg)
  }
})

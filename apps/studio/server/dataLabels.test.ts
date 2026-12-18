import { expect, it } from 'vitest'
import { candidates } from './setup/candidates'
import { firstTranslator } from './firstTranslator'
import { replacement } from '../../../packages/cli/src/jsx'

const scan = (source: string) =>
  candidates('Page.tsx', source).filter((item) => item.binding?.origin)
const selection = { $target: 'definition' }
const page = (body: string, jsx: string) =>
  'export function Page(){' + body + ';return <section>' + jsx + '</section>}'
it('edits one mapped label at its definition and leaves links, siblings and the callback intact', () => {
  const source = page(
    "const nav=[{label:'Home',href:'/'},{label:'Jobs',href:'/jobs'}]",
    '{nav.map(item=><a href={item.href}>{item.label}</a>)}',
  )
  const rows = scan(source)
  expect(rows.map((row) => row.text)).toEqual(['Home', 'Jobs'])
  expect(rows[1]).toMatchObject({
    canIntroduce: true,
    binding: { origin: { name: 'nav[1].label' } },
  })
  const plan = firstTranslator(source, rows[1]!.offset, 'nav.jobs', selection)
  expect(plan?.updated).toContain(
    "const nav=[{label:'Home',href:'/'},{label:t('nav.jobs'),href:'/jobs'}]",
  )
  expect(plan?.updated).toContain('{nav.map(item=><a href={item.href}>{item.label}</a>)}')
  expect(plan?.updated.indexOf('const t =')).toBeLessThan(plan!.updated.indexOf('const nav'))
  expect(scan(plan!.updated).map((row) => row.text)).toEqual(['Home'])
})
it.each([
  ["const config={submit:{label:'Save'},id:'other'}", 'config.submit.label'],
  ["const labels=['Back','Save']", 'labels[1]'],
  ["const fields=[{label:'Save'}]", 'fields[0].label'],
  ["const label=busy?'Saving':'Save'", 'label'],
  ['', "busy?'Saving':'Save'"],
  ['', "ready && 'Save'"],
  ['', "custom ?? 'Save'"],
])('replaces only the selected literal in %s / %s', (body, expr) => {
  const source =
    "import {useTranslations} from 'next-intl'\n" +
    page("const copy=useTranslations('actions');" + body, '<button>{' + expr + '}</button>')
  const rows = scan(source)
  expect(rows.map((row) => row.text)).toEqual(
    (expr + body).includes('Saving') ? ['Saving', 'Save'] : ['Save'],
  )
  const row = rows.at(-1)!
  expect(row.namespaces).toEqual(['actions'])
  const plan = replacement(source, row.offset, 'actions.save', selection)
  expect(plan?.updated).toBe(source.replace("'Save'", "copy('save')"))
  expect(replacement(source, row.offset, 'actions.save', { $target: 'usage' })).toBeUndefined()
})
it.each([
  page("let data={label:'Save'}", '<b>{data.label}</b>'),
  page("const data={label:'Save',...props}", '<b>{data.label}</b>'),
  page("const data={label:'Save'};send(data)", '<b>{data.label}</b>'),
  page("const data={label:'Save'};data.label=value", '<b>{data.label}</b>'),
  page("const nav=[{label:'Save'}]", '{nav.map(x=><b key={x.label}>{x.label}</b>)}'),
  page("const nav=[{label:'Save'}]", '{nav.map(x=><b translate="no">{x.label}</b>)}'),
  "const menu={label:'Save'};" + page('', '<b>{menu.label}</b>'),
])('does not edit unsafe or excluded data in %s', (source) => {
  expect(scan(source)).toEqual([])
})
it('recognizes independent UI fields on the same local configuration', () => {
  const source = page(
    "const config={title:'Home',label:'Save'}",
    '<h1>{config.title}</h1><b>{config.label}</b>',
  )
  expect(scan(source).map((item) => item.text)).toEqual(['Home', 'Save'])
})
it('skips array callbacks that can access the entire collection', () => {
  const source = page(
    "const nav=[{label:'Home'}]",
    '{nav.map((item,index,all)=><b key={all[index].label}>{item.label}</b>)}',
  )
  expect(scan(source)).toEqual([])
})
it('recognizes strings in a local mapped array without changing the map argument', () => {
  const source = page("const names=['Home','Jobs']", '{names.map(name=><b>{name}</b>)}')
  const rows = scan(source)
  expect(rows.map((item) => item.text)).toEqual(['Home', 'Jobs'])
  expect(firstTranslator(source, rows[0]!.offset, 'nav.home', selection)?.updated).toContain(
    "const names=[t('nav.home'),'Jobs']",
  )
})

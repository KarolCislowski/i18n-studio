import { afterEach, beforeEach, it, expect } from 'vitest'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  symlinkSync,
  linkSync,
  existsSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { setupChanges } from './changes'

let repo: string, root: string
function write(file: string, data = '{"label":"private {{name}}"}') {
  const path = join(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data)
  return path
}
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'i18next-resources-'))
  root = join(repo, 'apps/shop')
  write('../../package.json', '{"workspaces":["apps/*"]}')
  write(
    'package.json',
    JSON.stringify({
      name: 'shop',
      dependencies: {
        react: '19',
        'react-dom': '19',
        vite: '8',
        i18next: '25',
        'react-i18next': '15',
      },
    }),
  )
})
afterEach(() => rmSync(repo, { recursive: true, force: true }))
function inspect() {
  const result = setupChanges(root, join(repo, 'state')).existing()
  expect(result.catalogs).toEqual([])
  expect(result.i18next).toBeDefined()
  return result.i18next!
}

it('maps imported resources and literal options without evaluating the app or exposing messages', () => {
  write(
    'src/i18n.ts',
    `import instance from 'i18next'
 import common from './copy/English.json'
 import cart from './copy/basket.json'
 throw Error("Never run")
 const resources = {en:{common, checkout:cart}}
 instance.use(plugin).init({resources,defaultNS:'common',ns:['common','checkout'],keySeparator:false,nsSeparator:'/',fallbackLng:{'en-US':['en'],default:['sv']}})`,
  )
  write('src/copy/English.json')
  write('src/copy/basket.json')
  const report = inspect()
  expect(report.options).toEqual({
    defaultNS: 'common',
    ns: ['common', 'checkout'],
    keySeparator: false,
    nsSeparator: '/',
    fallbackLng: { 'en-US': ['en'], default: ['sv'] },
  })
  expect(report.files).toEqual([
    { locale: 'en', namespace: 'checkout', path: 'src/copy/basket.json', source: 'Import' },
    { locale: 'en', namespace: 'common', path: 'src/copy/English.json', source: 'Import' },
  ])
  expect(report.warnings).toEqual([])
  expect(JSON.stringify(report)).not.toContain('private')
  expect(existsSync(join(root, 'i18n-studio.config.ts'))).toBe(false)
})
it('previews standard trees and flat files only inside the selected workspace', () => {
  write('../../locales/en.json')
  write('public/locales/pl/checkout.json')
  write('src/locales/en.json')
  write(
    'src/i18n/index.js',
    "import i18n from 'i18next';i18n.init({defaultNS:'common',fallbackLng:'en'})",
  )
  expect(inspect().files).toEqual([
    { locale: 'en', namespace: 'common', path: 'src/locales/en.json', source: 'Directory' },
    {
      locale: 'pl',
      namespace: 'checkout',
      path: 'public/locales/pl/checkout.json',
      source: 'Directory',
    },
  ])
})
it('shows competing candidates and refuses the ICU connection even for plain JSON', () => {
  write('locales/en.json', '{"title":"Coffee"}')
  write('public/locales/en/translation.json')
  const report = inspect()
  expect(report.files).toHaveLength(2)
  expect(report.warnings.join(' ')).toContain('en / translation')
  expect(() =>
    setupChanges(root, join(repo, 'state')).connect({ directory: 'locales', locales: ['en'] }),
  ).toThrow()
})
it('skips malformed resources, links and unsafe imports', () => {
  const outside = write('../../private/en.json')
  write('locales/en/broken.json', '{')
  write('locales/pl.json', '[]')
  linkSync(outside, join(root, 'locales/en/linked.json'))
  symlinkSync(dirname(outside), join(root, 'locales/sv'))
  write(
    'src/i18n.ts',
    "import i from 'i18next';import en from '../../../private/en.json';i.init({resources:{en:{common:en}}})",
  )
  const report = inspect()
  expect(report.files).toEqual([])
  expect(report.warnings.join(' ')).toContain('broken.json')
  expect(JSON.stringify(report)).not.toContain('private')
})
it('flags dynamic settings and remote backends without exposing URLs', () => {
  write(
    'src/i18n.ts',
    "import i from 'i18next';i.init({defaultNS:getName(),fallbackLng:()=>[],backend:{loadPath:'https://private.example/{{lng}}.json'}})",
  )
  const report = inspect()
  expect(report.options).toEqual({})
  expect(report.warnings.join(' ')).toMatch(/defaultNS.*fallbackLng.*loadPath/)
  expect(JSON.stringify(report)).not.toContain('private')
})
it('does not silently choose between two initializers', () => {
  write('src/i18n.ts', "import i from 'i18next';i.init({defaultNS:'a'});i.init({defaultNS:'b'})")
  expect(inspect()).toMatchObject({ options: {}, warnings: [expect.stringMatching(/multiple/i)] })
})

it('distinguishes explicit imports from inferred paths and local backend files', () => {
  write(
    'src/i18n.ts',
    `import i from 'i18next'
 import en from './copy/en.json'
 i.init({resources:{en:{cart:en}}, backend:{loadPath:'/assets/lang/{{lng}}/{{ns}}.json'}})`,
  )
  write('src/copy/en.json')
  write('public/assets/lang/en/cart.json')
  write('locales/pl/cart.json')
  expect(inspect().files).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ path: 'src/copy/en.json', source: 'Import' }),
      expect.objectContaining({ path: 'public/assets/lang/en/cart.json', source: 'Backend' }),
      expect.objectContaining({ path: 'locales/pl/cart.json', source: 'Directory' }),
    ]),
  )
})
it('flags dynamic initialization and avoids reporting shadowed options as known', () => {
  write(
    'src/i18n.ts',
    `import i from 'i18next'
 const settings={defaultNS:'wrong'}
 function init(settings:object){ i.init(settings) }`,
  )
  expect(inspect().options).toEqual({})
  expect(inspect().warnings.join(' ')).toContain('initialization')
})
it('stops offering a connected ICU directory after a runtime change', () => {
  const manifest = join(root, 'package.json')
  const original = JSON.stringify({
    dependencies: {
      react: '19',
      vite: '8',
      'react-dom': '19',
      'react-i18next': '15',
      i18next: '25',
    },
  })
  write('package.json', '{}')
  write('locales/en.json', '{"title":"Coffee"}')
  const session = setupChanges(root, join(repo, 'state'))
  session.connect({ directory: 'locales', locales: ['en'] })
  expect(session.editor).toBeTruthy()
  writeFileSync(manifest, original)
  expect(session.editor).toBeNull()
})

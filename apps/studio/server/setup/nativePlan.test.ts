import { afterEach, beforeEach, it, expect } from 'vitest'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { setupChanges } from './changes'

let root: string
const input = { locales: ['en', 'pl'], paths: [], manual: [{ name: 'Home', path: '/' }] }
const manifest = JSON.stringify({
  name: 'shop',
  dependencies: { react: '19', 'react-dom': '19', i18next: '^25', 'react-i18next': '^16' },
  devDependencies: { vite: '8', 'dev-i18n-studio': '1.8.0' },
})
const entry =
  "import {createRoot} from 'react-dom/client'\ncreateRoot(document.getElementById('root')!).render(<App />)"
const vite = "import {defineConfig} from 'vite';export default defineConfig({plugins:[]})"
const init = `import i18n from 'i18next'
import {initReactI18next} from 'react-i18next'
import en from './copy/en.json'
import pl from './copy/pl.json'
i18n.use(initReactI18next).init({defaultNS:'cart',resources:{en:{cart:en},pl:{cart:pl}},lng:profile()})
export default i18n`
const existing =
  "import i18n from './i18n'\nimport {I18nextProvider} from 'react-i18next'\n" +
  entry.replace('<App />', '<I18nextProvider i18n={i18n}><App /></I18nextProvider>')
function put(path: string, text: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}
function read(path: string) {
  return readFileSync(join(root, path), 'utf8')
}
function session() {
  return setupChanges(root, join(root, '.state'))
}
function setupExisting() {
  put('src/i18n.ts', init)
  put('src/main.tsx', existing)
  put('src/copy/en.json', '{"title":"Cart"}')
  put('src/copy/pl.json', '{"title":"Koszyk"}')
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'native-plan-'))
  put('package.json', manifest)
  put('src/main.tsx', entry)
  put('vite.config.ts', vite)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))
it('reviews and connects imported resources without replacing the existing provider or preferences', async () => {
  setupExisting()
  const wizard = session()
  const review = await wizard.reactReview(input)
  expect(review.files.map((file) => file.path)).not.toContain('src/copy/pl.json')
  expect(read('src/main.tsx')).toBe(existing)
  wizard.apply({ react: review.id })
  expect(read('src/main.tsx')).toContain('<I18nextProvider i18n={i18n}><StudioLanguages>')
  expect(read('src/i18n.ts')).toBe(init)
  expect(read('i18n-studio.config.ts')).toContain('"cart": "src/copy"')
  expect(read('vite.config.ts')).toContain('defaultNS: "cart"')
  expect(session().verification).toMatchObject({ declared: true, runtime: 'react-i18next' })
  put('src/copy/pl.json', '{"title":"Torba"}')
  session().undo()
  expect(read('src/main.tsx')).toBe(existing)
  expect(read('src/copy/pl.json')).toContain('Torba')
  expect(read('vite.config.ts')).toBe(vite)
})
it('generates a native provider, catalogs and preview for a fresh app and safely undoes after restart', async () => {
  const wizard = session()
  const review = await wizard.reactReview(input)
  wizard.apply({ react: review.id })
  expect(read('src/shared/i18n/StudioPreview.tsx')).toContain('I18nextProvider')
  expect(read('src/shared/i18n/en.json')).toBe('{}\n')
  expect(read('package.json')).toBe(manifest)
  expect(read('vite.config.ts')).toContain('defaultNS: "translation"')
  put('src/shared/i18n/en.json', '{"title":"New"}')
  expect(() => session().undo()).toThrow()
  put('src/shared/i18n/en.json', '{}\n')
  session().undo()
  expect(existsSync(join(root, 'src/shared'))).toBe(false)
  expect(read('src/main.tsx')).toBe(entry)
})
it.each(['src/i18n.ts', 'src/copy/en.json', 'package.json'])(
  'rejects a stale native review after changing %s',
  async (path) => {
    setupExisting()
    const wizard = session()
    const review = await wizard.reactReview(input)
    put(path, read(path) + ' ')
    expect(() => wizard.apply({ react: review.id })).toThrow()
    expect(read('vite.config.ts')).toBe(vite)
  },
)
it.each(['loader', 'separator', 'incomplete', 'unbound', 'provider', 'occupied'])(
  'explains unsupported %s instead of replacing existing setup',
  async (kind) => {
    setupExisting()
    if (kind === 'loader')
      put('src/i18n.ts', init.replace("defaultNS:'cart'", "backend:load(),defaultNS:'cart'"))
    if (kind === 'separator')
      put('src/i18n.ts', init.replace("defaultNS:'cart'", "keySeparator:false,defaultNS:'cart'"))
    if (kind === 'incomplete') rmSync(join(root, 'src/copy/pl.json'))
    if (kind === 'unbound') put('src/main.tsx', entry)
    if (kind === 'provider') put('src/main.tsx', existing.replace('={i18n}', '={other}'))
    if (kind === 'occupied') put('src/shared/i18n/StudioPreview.tsx', 'custom')
    await expect(session().reactReview(input)).rejects.toThrow(/i18next|src\/main|StudioPreview/)
    expect(read('vite.config.ts')).toBe(vite)
  },
)

it('scopes setup and undo to the application workspace', async () => {
  put('package.json', JSON.stringify({ private: true, workspaces: ['apps/*'] }))
  put('apps/store/package.json', manifest)
  put('apps/store/src/main.tsx', entry)
  put('apps/store/vite.config.ts', vite)
  const rootManifest = read('package.json')
  const app = () => setupChanges(join(root, 'apps/store'), join(root, '.recovery'))
  const wizard = app()
  const review = await wizard.reactReview(input)
  wizard.apply({ react: review.id })
  expect(read('apps/store/i18n-studio.config.ts')).toContain('translation')
  expect(read('package.json')).toBe(rootManifest)
  app().undo()
  expect(read('apps/store/src/main.tsx')).toBe(entry)
  expect(read('package.json')).toBe(rootManifest)
})
it('blocks existing configuration hidden behind a custom initialization import', async () => {
  put('src/main.tsx', "import './custom/i18n'\n" + entry)
  put('src/custom/i18n.ts', init)
  await expect(session().reactReview(input)).rejects.toThrow(/i18next|src\/main/)
})
it('blocks an aliased provider instead of putting the preview outside it', async () => {
  setupExisting()
  put(
    'src/main.tsx',
    existing
      .replace('{I18nextProvider}', '{I18nextProvider as Provider}')
      .replace('<I18nextProvider', '<Provider')
      .replace('</I18nextProvider', '</Provider'),
  )
  await expect(session().reactReview(input)).rejects.toThrow(/src\/main/)
})

it('preserves StrictMode around an existing provider and reverses the nested edit', async () => {
  setupExisting()
  const source =
    "import {StrictMode} from 'react'\n" +
    existing
      .replace('.render(', '.render(<StrictMode>')
      .replace('</I18nextProvider>', '</I18nextProvider></StrictMode>')
  put('src/main.tsx', source)
  const wizard = session()
  const review = await wizard.reactReview(input)
  wizard.apply({ react: review.id })
  expect(read('src/main.tsx')).toContain(
    '<StrictMode><I18nextProvider i18n={i18n}><StudioLanguages>',
  )
  session().undo()
  expect(read('src/main.tsx')).toBe(source)
})
it('reports the reason when custom separators prevent connecting resources', async () => {
  setupExisting()
  put('src/i18n.ts', init.replace("defaultNS:'cart'", "keySeparator:false,defaultNS:'cart'"))
  await expect(session().reactReview(input)).rejects.toThrow('keySeparator')
})
it('rejects changed workspace selections while the preview is open', async () => {
  setupExisting()
  const wizard = session()
  const review = await wizard.reactReview(input)
  put('i18n-studio.workspaces.json', '{"packages":[]}')
  expect(() => wizard.apply({ react: review.id })).toThrow()
  expect(read('src/main.tsx')).toBe(existing)
})

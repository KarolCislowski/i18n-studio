import { runInNewContext } from 'node:vm'
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript'
import { expect, it, vi } from 'vitest'
import { profileWriterAdapter } from './profileAdapter'

it('delegates only configured language choices and respects the session writer result', async () => {
  const writer = { name: 'saveLocale', module: '../../auth', id: 'fixture', path: 'auth.ts' }
  const source = profileWriterAdapter(writer, ['pl', 'en'])
  const { outputText } = transpileModule(source, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  })
  const saveLocale = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const api = {} as { saveProfileLocale: (value: unknown) => Promise<boolean> }
  runInNewContext(outputText, {
    exports: api,
    require: (path: string) => {
      if (path === 'server-only') return {}
      if (path === writer.module) return { saveLocale }
      throw Error('Unexpected import')
    },
  })
  for (const value of [null, 42, 'fr', 'PL', 'pl ', ['pl'], { locale: 'en' }])
    expect(await api.saveProfileLocale(value)).toBe(false)
  expect(saveLocale).not.toHaveBeenCalled()
  expect(await api.saveProfileLocale('en')).toBe(false)
  expect(await api.saveProfileLocale('pl')).toBe(true)
  expect(saveLocale.mock.calls).toEqual([['en'], ['pl']])
})

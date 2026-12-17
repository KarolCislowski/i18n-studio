import { mkdtempSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect, afterEach } from 'vitest'
import { fileReviews } from './reviews'
import { commit } from '../setup/fileChanges'

const dirs: string[] = []
afterEach(() => {
  for (const root of dirs.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'studio-history-'))
  const state = root + '-state'
  dirs.push(root, state)
  const files = ['Card.tsx', 'pl.json', 'i18n-studio.metadata.json'].map((path) => ({
    path,
    from: 'old',
    to: 'new',
  }))
  function write(index: number, value: string) {
    writeFileSync(join(root, files[index]!.path), value)
  }
  function contents() {
    return files.map((f) => readFileSync(join(root, f.path), 'utf8'))
  }
  files.forEach((f, i) => write(i, f.from))
  const open = () => fileReviews(root, state)
  const reviews = open()
  const stage = () => reviews.stage('preview', 'Move card', files)
  return { root, state, files, write, contents, open, reviews, stage }
}
async function latest(reviews: ReturnType<typeof fileReviews>) {
  const [item] = (await reviews.query({ action: 'history' })) as {
    token: string
    action: string
    revision: string
  }[]
  return item!
}
it('guards the entire batch, rejects replay and drops redo after a branching save', async () => {
  const { root, files, write, contents, reviews, stage } = fixture()
  stage().apply(() => commit(root, files))
  const undo = await latest(reviews)
  expect(undo.action).toBe('undo')
  write(2, 'manual')
  await expect(reviews.query(undo)).rejects.toThrow(/metadata.json/)
  expect(contents()).toEqual(['new', 'new', 'manual'])
  write(2, 'new')
  await reviews.query(undo)
  expect(contents()).toEqual(['old', 'old', 'old'])
  const redo = await latest(reviews)
  expect(redo.action).toBe('redo')
  await reviews.query(redo)
  expect(contents()).toEqual(['new', 'new', 'new'])
  await expect(reviews.query(undo)).rejects.toThrow()
  await reviews.query(await latest(reviews))
  stage().apply(() => commit(root, files))
  await expect(reviews.query(redo)).rejects.toThrow()
  expect(await reviews.query({ action: 'history' })).toHaveLength(1)
})

it('recovers a partial write in a fresh session without touching conflicting files', async () => {
  const { state, open, write, contents, reviews, stage } = fixture()
  expect(() =>
    stage().apply(() => {
      expect(readdirSync(state).length).toBeGreaterThan(0)
      write(0, 'new')
      write(1, 'new')
      throw Error('interrupted')
    }),
  ).toThrow()
  expect(contents()).toEqual(['new', 'new', 'old'])
  const restarted = open()
  const restore = await latest(restarted)
  expect(restore.action).toBe('restore')
  expect(await restarted.query({ token: restore.token, index: 0 })).toMatchObject({
    path: 'Card.tsx',
  })
  expect(() => stage().apply(() => write(2, 'new'))).toThrow()
  write(1, 'manual')
  await expect(restarted.query(restore)).rejects.toThrow(/pl.json/)
  expect(contents()).toEqual(['new', 'manual', 'old'])
  write(1, 'new')
  await restarted.query(restore)
  expect(contents()).toEqual(['old', 'old', 'old'])
  expect(await latest(reviews)).toBeUndefined()
  expect(readdirSync(state)).toEqual([])
})

it('requires explicit confirmation to forget recovery without writing files', async () => {
  const { open, stage, write, contents } = fixture()
  expect(() =>
    stage().apply(() => {
      write(0, 'new')
      throw Error('interrupted')
    }),
  ).toThrow()
  const restarted = open()
  const keep = { ...(await latest(restarted)), action: 'keep' }
  await expect(restarted.query(keep)).rejects.toThrow()
  await restarted.query({ ...keep, confirm: true })
  expect(contents()).toEqual(['new', 'old', 'old'])
  expect(await latest(open())).toBeUndefined()
})

it('rejects a damaged snapshot even if the remaining JSON still parses', async () => {
  const { stage, write, contents, state, open } = fixture()
  expect(() =>
    stage().apply(() => {
      write(0, 'new')
      throw Error('interrupted')
    }),
  ).toThrow()
  const path = join(state, readdirSync(state)[0]!)
  writeFileSync(path, readFileSync(path, 'utf8').replace('old', 'damaged'))
  await expect(latest(open())).rejects.toThrow(/verify/)
  expect(contents()).toEqual(['new', 'old', 'old'])
})

it('rejects a concurrent writer and clears the journal after a clean rollback', () => {
  const { stage, state, write, contents } = fixture()
  expect(() =>
    stage().apply(() => {
      expect(() => stage().apply(() => write(0, 'new'))).toThrow(/Another Studio/)
      throw Error('before first write')
    }),
  ).toThrow(/before first write/)
  expect(readdirSync(state)).toEqual([])
  expect(contents()).toEqual(['old', 'old', 'old'])
})

it('allows undo and redo only in stack order', async () => {
  const { stage, root, files, reviews, write, contents } = fixture()
  stage().apply(() => commit(root, files))
  reviews
    .stage('second', 'Second', [{ path: 'pl.json', from: 'new', to: 'last' }])
    .apply(() => write(1, 'last'))
  const history = async () =>
    (await reviews.query({ action: 'history' })) as {
      token: string
      action: string
      revision: string
    }[]
  const [second, first] = await history()
  await expect(reviews.query({ ...first, action: 'undo' })).rejects.toThrow()
  await reviews.query(second)
  await reviews.query((await history())[1])
  expect(contents()).toEqual(['old', 'old', 'old'])
  await expect(reviews.query({ ...(await latest(reviews)), action: 'redo' })).rejects.toThrow()
  await reviews.query((await history())[1])
  await reviews.query(await latest(reviews))
  expect(contents()).toEqual(['new', 'last', 'new'])
})

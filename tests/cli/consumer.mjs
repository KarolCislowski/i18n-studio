import { verifySharedImports } from './shared-consumer.mjs'
import { verifySkills } from './skills.mjs'
import { verifyAudit } from './audit.mjs'
import { verifyPage } from './security.mjs'
import { verifyContract } from './contract.mjs'
import { verifyHealth } from './health.mjs'
import { buildNextConsumer } from './next-consumer.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  existsSync,
  readdirSync,
  mkdirSync,
  symlinkSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:net'

async function getPort() {
  const server = createServer()
  server.listen(0, 'localhost')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  return port
}

const yarn = process.argv.includes('--yarn')

function install(dir, archive) {
  if (yarn) {
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        private: true,
        type: 'module',
        packageManager: 'yarn@4.18.0',
      }),
    )
    execFileSync('corepack', ['yarn', 'add', '-D', 'dev-i18n-studio@file:' + archive], {
      stdio: 'inherit',
      cwd: dir,
      env: {
        ...process.env,
        COREPACK_ENABLE_NETWORK: '0',
        YARN_ENABLE_NETWORK: '0',
        YARN_ENABLE_GLOBAL_CACHE: '0',
        YARN_ENABLE_SCRIPTS: '0',
        YARN_NODE_LINKER: 'node-modules',
      },
    })
    return
  }
  writeFileSync(join(dir, 'package.json'), '{"type":"module","private":true}')
  execFileSync(
    'npm',
    [
      'install',
      '--offline',
      '--ignore-scripts',
      '--legacy-peer-deps',
      '--no-audit',
      '--no-fund',
      archive,
    ],
    { cwd: dir },
  )
}

test(
  `runs the packed CLI and builds a separate Next.js app with ${yarn ? 'Yarn' : 'npm'}`,
  { timeout: 90000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'studio-consumer-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const archive = resolve(process.argv[2])
    assert.match(archive, /dev-i18n-studio-.*\.tgz$/)
    install(dir, archive)
    const source = JSON.parse(readFileSync('packages/cli/package.json', 'utf8'))
    const installed = join(dir, 'node_modules', source.name)
    verifySharedImports(dir)
    verifyContract(installed)
    verifySkills(dir, installed)
    const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'))
    assert.equal(manifest.name, 'dev-i18n-studio')
    assert.equal(manifest.version, source.version)
    assert.equal(manifest.version, '1.6.0')
    assert.deepEqual(manifest.publishConfig, { access: 'public', tag: 'latest' })
    assert.equal(manifest.license, 'MIT')
    const license = readFileSync(join(installed, 'LICENSE'), 'utf8')
    assert.equal(license, readFileSync('LICENSE', 'utf8'))
    assert.match(license, /Copyright \(c\) 2026 Karol Cisłowski/)
    assert.equal(manifest.devDependencies, undefined)
    assert.equal(manifest.scripts, undefined)
    assert.doesNotMatch(JSON.stringify(manifest), /workspace:/)
    assert.equal(manifest.repository.directory, 'packages/cli')
    assert.equal(manifest.types, './dist/config.d.ts')
    assert.deepEqual(Object.keys(manifest.exports).sort(), [
      '.',
      './bridge',
      './client',
      './inspection.css',
      './loader',
      './next',
      './pseudo',
    ])
    for (const [bundle, dependency] of [
      ['studio', 'lucide-react'],
      ['server', '@formatjs/icu-messageformat-parser'],
      ['', '@formatjs/icu-messageformat-parser'],
    ]) {
      const file = join(installed, 'dist', bundle, 'THIRD-PARTY-NOTICES.md')
      assert.ok(existsSync(file), file)
      const notices = readFileSync(file, 'utf8')
      assert.ok(notices.includes(dependency), dependency)
      assert.match(notices, /Permission is hereby granted/i)
    }
    const files = readdirSync(installed, { recursive: true })
    for (const file of files) {
      assert.doesNotMatch(file, /(?:\.test\.|\.map$|\.tsbuildinfo$|\.env$)/)
    }
    const required = [
      'README.md',
      'dist/studio/index.html',
      'dist/studio/setup.html',
      'dist/server/cli.js',
      manifest.bin['dev-i18n-studio'],
    ]
    for (const entry of Object.values(manifest.exports)) {
      required.push(entry)
      if (entry.endsWith('.js')) required.push(entry.replace(/\.js$/, '.d.ts'))
    }
    for (const file of required) assert.ok(existsSync(join(installed, file)), file)
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import {previewCatalog} from 'dev-i18n-studio/pseudo'
      import assert from 'node:assert/strict'
      const messages={title:'Hello {name}'}
      assert.equal(previewCatalog(messages,[messages],'accent').title,'Ħéļļø {name}')`,
      ],
      {
        cwd: dir,
        env: {
          ...process.env,
          NODE_ENV: 'development',
          I18N_STUDIO_ORIGIN: 'http://localhost:4400',
        },
      },
    )
    const wizardPort = await getPort()
    const wizard = spawn(
      join(dir, 'node_modules/.bin/dev-i18n-studio'),
      ['init', '--port', String(wizardPort), '--no-open'],
      {
        cwd: dir,
      },
    )
    const wizardExit = once(wizard, 'exit')
    try {
      const output = await Promise.race([
        once(wizard.stdout, 'data').then(([data]) => String(data)),
        wizardExit.then(() => {
          throw new Error('The packaged setup wizard exited before startup.')
        }),
      ])
      const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
      assert.equal(url, 'http://127.0.0.1:' + wizardPort)
      const html = await verifyPage(url)
      assert.match(html, /id="project-report"/)
      const { token, revision } = JSON.parse(html.match(/id="project-report">([^<]+)</)[1])
      const setup = (action, session, data = {}) =>
        fetch(url + '/api/setup/' + action, {
          method: 'POST',
          headers: {
            Origin: url,
            'Content-Type': 'application/json',
            'X-Studio-Session': session,
            'X-Studio-Revision': revision,
          },
          body: JSON.stringify(data),
        })
      assert.equal((await setup('scan', 'invalid')).status, 403)
      assert.equal((await setup('agents', 'invalid', ['codex'])).status, 403)
      const agents = await (await setup('agents', token, ['codex'])).json()
      assert.ok(agents.id)
      assert.ok(
        agents.files.some((file) => file.path === '.agents/skills/i18n-studio-audit/SKILL.md'),
      )
      assert.ok(!existsSync(join(dir, '.i18n-studio/skills-manifest.json')))
      mkdirSync(join(dir, 'messages'))
      writeFileSync(join(dir, 'messages/en.json'), '{"title":"Project title"}')
      const target = join(dir, 'messages/pl.json')
      writeFileSync(target, '{}')
      const selection = { directory: 'messages', locales: ['en', 'pl'] }
      assert.equal((await setup('connect', 'invalid', selection)).status, 403)
      assert.deepEqual((await (await setup('existing', token)).json()).catalogs, [selection])
      assert.equal((await setup('connect', token, selection)).status, 200)
      assert.equal((await fetch(url + '/studio')).status, 200)
      const agentRequest = async (action, input) => {
        const result = await fetch(url + '/api/catalog', {
          method: 'POST',
          headers: { Origin: url, 'Content-Type': 'application/json' },
          body: JSON.stringify({ operation: 'agentReview', action, input }),
        })
        assert.equal(result.status, 200)
        return result.json()
      }
      const proposal = await agentRequest('review', {
        version: 1,
        id: 'customer-app',
        agent: 'Demo',
        sourceLocale: 'en',
        locale: 'pl',
        items: [{ key: 'title', source: 'Project title', before: null, after: 'Tytuł projektu' }],
      })
      assert.equal(readFileSync(target, 'utf8'), '{}')
      assert.equal(proposal.items[0].eligible, true)
      await agentRequest('apply', { token: proposal.token, confirm: true, keys: ['title'] })
      assert.deepEqual(JSON.parse(readFileSync(target, 'utf8')), { title: 'Tytuł projektu' })
      symlinkSync(
        resolve('node_modules/typescript'),
        join(dir, 'node_modules/typescript'),
        'junction',
      )
      writeFileSync(
        join(dir, 'Panel.tsx'),
        "throw Error('never execute'); const panel=<p>Review order</p>",
      )
      const report = await (await setup('scan', token)).json()
      assert.deepEqual(
        report.items.map((item) => item.text),
        ['Review order'],
      )
      assert.doesNotMatch(JSON.stringify(report), /never execute/)
    } finally {
      if (wizard.exitCode === null) wizard.kill('SIGTERM')
      await wizardExit
    }
    const port = await getPort()
    const appPort = await getPort()
    const origin = 'http://localhost:' + port
    const appOrigin = 'http://localhost:' + appPort
    const cart = join(dir, 'features/cart/i18n')
    mkdirSync(cart, { recursive: true })
    writeFileSync(join(cart, 'en.json'), '{"title":"Cart"}')
    mkdirSync(join(dir, 'translations'))
    writeFileSync(join(dir, 'translations/en.json'), '{"Test":{"hello":"Hello!"}}')
    verifyHealth(dir)
    verifyAudit(join(dir, 'node_modules/.bin/dev-i18n-studio'))
    writeFileSync(
      join(dir, 'i18n-studio.config.ts'),
      `import {defineConfig} from 'dev-i18n-studio'
 export default defineConfig({appOrigin:'${appOrigin}',studioPort:${port},messages:'translations',featureCatalogs:{cart:'features/cart/i18n'},languages:{en:'English'},views:[{name:'Custom',path:'/demo'}],groups:{Copy:['Test']}})`,
    )
    writeFileSync(
      join(dir, 'demo.mjs'),
      `import {createServer} from 'node:http'
 createServer((req,res)=>res.end(process.env.I18N_STUDIO_ORIGIN+' '+process.argv[2])).listen(${appPort},'localhost',()=>console.log('consumer-ready'))`,
    )
    const cli = spawn(
      join(dir, 'node_modules/.bin/dev-i18n-studio'),
      ['dev', '--', process.execPath, 'demo.mjs', 'arg with spaces'],
      { cwd: dir },
    )
    const exit = once(cli, 'exit')
    t.after(() => {
      if (cli.exitCode === null) cli.kill('SIGTERM')
    })
    let log = ''
    cli.stderr.on('data', (data) => {
      log += data
    })
    await Promise.race([
      new Promise((resolve) =>
        cli.stdout.on('data', (chunk) => {
          if (chunk.toString().includes('consumer-ready')) resolve()
        }),
      ),
      exit.then(() => {
        throw new Error(log)
      }),
    ])
    assert.equal(await (await fetch(appOrigin)).text(), origin + ' arg with spaces')
    const html = await verifyPage(origin, appOrigin)
    assert.equal(
      (
        await fetch(origin + '/api/catalog', {
          method: 'POST',
          headers: { Origin: appOrigin, 'Content-Type': 'application/json' },
          body: '{}',
        })
      ).status,
      403,
    )
    const agents = async (action, input) =>
      fetch(origin + '/api/catalog', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation: 'agents', action, input }),
      })
    assert.equal((await (await agents('status')).json()).installed, null)
    const preview = await (await agents('preview', { action: 'init', targets: ['claude'] })).json()
    assert.ok(preview.files.some((f) => f.path === '.claude/skills/i18n-studio-audit/SKILL.md'))
    assert.equal((await agents('apply', { id: preview.id })).status, 400)
    assert.ok(!existsSync(join(dir, '.claude/skills/i18n-studio-audit/SKILL.md')))
    const recorded = await fetch(origin + '/api/catalog', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operation: 'agentReview',
        action: 'review',
        input: {
          version: 1,
          id: 'invalid',
          agent: 'demo',
          sourceLocale: 'en',
          locale: 'en',
          items: [],
        },
      }),
    })
    assert.equal(recorded.status, 400)
    assert.match((await recorded.json()).error, /proposal/)
    assert.match(html, /Custom/)
    assert.doesNotMatch(html, /translations\/en.json/)
    const response = await fetch(origin + '/api/catalog', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: 'en', key: 'Test.hello' }),
    })
    assert.equal((await response.json()).value, 'Hello!')
    assert.doesNotMatch(html, /features\/cart/)
    const edit = async (data = {}) =>
      (
        await fetch(origin + '/api/catalog', {
          method: 'POST',
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale: 'en', key: 'cart.title', ...data }),
        })
      ).json()
    const entry = await edit()
    assert.equal(entry.value, 'Cart')
    assert.equal((await edit({ ...entry, value: 'Basket' })).value, 'Basket')
    assert.equal(readFileSync(join(cart, 'en.json'), 'utf8'), '{"title":"Basket"}')
    assert.equal(
      readFileSync(join(dir, 'translations/en.json'), 'utf8'),
      '{"Test":{"hello":"Hello!"}}',
    )
    cli.kill('SIGTERM')
    await exit
    await assert.rejects(fetch(appOrigin))
    await assert.rejects(fetch(origin))
    buildNextConsumer(dir, manifest.name, { src: yarn })
  },
)

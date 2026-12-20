'use client'
import { useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Sparkles, Languages } from 'lucide-react'
import { explore, install, learn, menu } from './catalog'
import { Header } from './Navigation'
import { ZoomImage } from './Controls'
import { Icon } from './Icon'

function guide(slug: string) {
  const article = menu.find((a) => a.path === '/docs/' + slug + '/')
  if (!article) throw Error('Unknown guide ' + slug)
  return article
}

function Discovery({ path, children }: { path: string; children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#overview">
        Skip to content
      </a>
      <Header path={path} />
      <main className="discovery" id="overview">
        {children}
        <div className="journey">
          <Languages />
          <strong>Ready to try it?</strong>
          <a href={learn.path}>
            Follow the first translation tutorial <ArrowRight size={17} />
          </a>
        </div>
      </main>
    </>
  )
}

const scenes = (
  [
    ['Workspace', 'workspace/tour'],
    ['Inspect', 'workspace/inspect'],
    ['Compare', 'workspace/compare'],
    ['Table', 'translations/table'],
  ] as const
).map(([label, slug]) => ({ label, article: guide(slug) }))

function Tour() {
  const [active, select] = useState(scenes[0]!)
  const { figure, path, title } = active.article
  if (!figure) throw Error('Missing screenshot for ' + path)
  return (
    <section className="tour" aria-label="Studio preview">
      <div className="choices">
        {scenes.map((scene) => (
          <button key={scene.label} aria-pressed={scene === active} onClick={() => select(scene)}>
            <Icon name={scene.article.icon} />
            {scene.label}
          </button>
        ))}
      </div>
      <div className="capture">
        <ZoomImage
          label="screenshot"
          picture={{
            src: '/screenshots/' + figure.file,
            alt: figure.alt,
            width: figure.width,
            height: figure.height,
          }}
        />
      </div>
      <div className="tour-caption" aria-live="polite">
        <p>{figure.caption}</p>
        <a href={path}>
          {title} <ArrowRight size={17} />
        </a>
      </div>
    </section>
  )
}

export function Landing() {
  return (
    <Discovery path="/">
      <div className="pitch">
        <span aria-hidden="true" className="hello left">
          Hej!
          <Sparkles />
        </span>
        <span aria-hidden="true" className="hello right">
          ¡Hola!
          <Sparkles />
        </span>
        <div className="eyebrow">Open source · Next.js · next-intl</div>
        <h1>
          Translate your app{' '}
          <em>
            in context.
            <svg viewBox="0 0 300 18" aria-hidden="true">
              <path d="M3 16 Q120 -7 296 11 Q153 3 3 16" fill="currentColor" />
            </svg>
          </em>
        </h1>
        <p>
          Click text in your running Next.js app, edit translations and compare languages side by
          side. Changes stay in your project.
        </p>
        <div className="actions">
          <a href={install.path}>
            Get started <ArrowRight size={17} />
          </a>
          <a href={explore.path}>Explore features</a>
        </div>
      </div>
      <Tour />
    </Discovery>
  )
}

const tasks = (
  [
    [
      'first-preview',
      'Translation',
      'Click to translate',
      'workspace/inspect',
      'Select a label in the shop to find its key and edit the translation.',
    ],
    [
      'existing-app',
      'Migration',
      'Migrate a running app',
      'start/install',
      'Check dependencies and preview the files the setup wizard will change.',
      'Next.js → next-intl',
      '+ request.ts  + en.json',
    ],
    [
      'first-component',
      'Migration',
      'Find hardcoded text',
      'migration/detect',
      'Trace a button to its JSX and preview the replacement.',
      'Add to cart',
      '→ t(“cart.add”)',
    ],
    [
      'shared-copy',
      'Migration',
      'One key for several buttons',
      'migration/repeated',
      'Link two product buttons and leave the cart alone.',
      '✓ Read more   ✓ Read more',
      'product.readMore',
    ],
    [
      'cart',
      'Translation',
      'Plural forms without writing ICU',
      'messages/plurals',
      'Try different quantities and see which message each language uses.',
    ],
    [
      'launch',
      'Review',
      'Compare before launch',
      'workspace/compare',
      'Check how longer translations fit beside the original layout.',
    ],
    [
      'handoff',
      'Review',
      'Review translations together',
      'translations/table',
      'Compare values across languages and fill gaps in the table.',
    ],
    [
      'production',
      'Review',
      'Catch layout and catalog defects',
      'quality/health',
      'Check key coverage and review missing translations before release.',
      'English   24 / 24',
      'Swedish   23 / 24',
    ],
    [
      'monorepo',
      'Integration',
      'Reach shared UI packages',
      'integrations/workspaces',
      'Include the package that owns your navigation bar in the project scan.',
      'apps/store',
      '↳ packages/header',
    ],
    [
      'remote',
      'Integration',
      'Inspect a remote app locally',
      'integrations/ssh',
      'Forward the wizard, Studio and app ports through SSH.',
      'localhost ⇄ SSH',
      '4401    4410    3010',
    ],
  ] as const
).map(([id, category, title, slug, summary, sample, detail]) => ({
  id,
  category,
  title,
  article: guide(slug),
  summary,
  sample,
  detail,
}))
const categories = ['All features', ...new Set(tasks.map((task) => task.category))]
export function Gallery() {
  const [filter, setFilter] = useState('All features')
  const visible = tasks.filter((task) => filter === categories[0] || task.category === filter)
  return (
    <Discovery path={explore.path}>
      <div className="gallery-intro">
        <h1>{explore.title}</h1>
        <p>{explore.description}</p>
      </div>
      <div className="choices">
        {categories.map((category) => (
          <button
            key={category}
            aria-pressed={category === filter}
            onClick={() => setFilter(category)}
          >
            {category}
          </button>
        ))}
      </div>
      <ul aria-label="Feature guides" className="examples">
        {visible.map(({ id, category, title, article, summary, sample, detail }) => (
          <li key={id} id={id}>
            <a href={article.path}>
              <div className="sample" aria-hidden="true">
                {article.figure ? (
                  <img src={'/screenshots/' + article.figure.file} loading="lazy" alt="" />
                ) : (
                  <div>
                    <Icon name={article.icon} size={22} />
                    <b>{sample}</b>
                    <code>{detail}</code>
                  </div>
                )}
              </div>
              <div className="example-text">
                <ArrowUpRight size={19} />
                <span>{category}</span>
                <h2>{title}</h2>
                <p>{summary}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </Discovery>
  )
}

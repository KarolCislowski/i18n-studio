import './style.css'
import './tutorials.css'
import { Progress } from './Progress'
import './discovery.css'
import { Gallery } from './Discovery'
export { Landing } from './Discovery'
import { ArrowUpRight, ArrowRight, ChevronRight, List, Info, Download } from 'lucide-react'
import { Header, Side } from './Navigation'
import { Art, Commands, Outline, ZoomImage } from './Controls'
import { Icon } from './Icon'
import {
  commands,
  pages,
  intro,
  install,
  first,
  lessons,
  explore,
  learn,
  type Article,
} from './catalog'
export { pages, intro }
function Card({ item, label, summary }: { item: Article; label?: string; summary?: string }) {
  return (
    <a className="card" href={item.path}>
      <span className="badge">
        <Icon name={item.icon} size={21} />
      </span>
      <ArrowUpRight size={18} />
      <strong>{label ?? item.title}</strong>
      <span>{summary ?? item.description}</span>
    </a>
  )
}
function Details({ page, id }: { page: Article; id: string }) {
  if (page.path === '/docs/transfer/export/' && id === 'files')
    return (
      <ul className="sample-files">
        {['json', 'csv', 'xlsx'].map((format) => (
          <li key={format}>
            <a className="more" download href={'/samples/ui-pl.' + format}>
              <Download size={16} aria-hidden="true" /> Download {format.toUpperCase()}
            </a>
          </li>
        ))}
      </ul>
    )
  if (page === intro && id === 'start')
    return (
      <div className="cards">
        <Card item={install} summary="Add Studio to your Next.js project." />
        <Card item={first} summary="Open the shop in a connected preview." />
      </div>
    )
  if (page === intro && id === 'next')
    return (
      <a className="more" href={explore.path}>
        Explore features <ArrowRight size={16} />
      </a>
    )
  if (page === install && id === 'launch')
    return (
      <a className="more" href={first.path}>
        Follow the shop walkthrough <ArrowRight size={16} />
      </a>
    )
  if (page === install && id === 'package') return <Commands />
  if (page === install && id === 'init')
    return (
      <aside className="tip">
        <Info size={19} />
        Launch Studio runs application code. Use a trusted checkout and review the proposed changes
        before writing any files.
      </aside>
    )
  if (id === 'draft')
    return (
      <aside className="tip">
        <Info size={19} />A draft is visible in Studio. Visitors can choose the language only after
        activation and deployment.
      </aside>
    )
  if (page.path === '/docs/reference/api/' && id === 'matrix')
    return (
      <table>
        <thead>
          <tr>
            <th>Dependency</th>
            <th>Previous</th>
            <th>Workspace</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['Next.js', '16.4.6', '16.5.1'],
            ['React and React DOM', '19.2.9', '19.3.1'],
            ['next-intl', '4.16.4', '4.17.2'],
            ['TypeScript', '5.9.3', '6.0.3'],
          ].map(([label, previous, current]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{previous}</td>
              <td>{current}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  if (id === 'checks')
    return (
      <table>
        <thead>
          <tr>
            <th>Command</th>
            <th>Purpose</th>
          </tr>
        </thead>
        <tbody>
          {commands.map(([cmd, purpose]) => (
            <tr key={cmd}>
              <td>
                <code>{cmd}</code>
              </td>
              <td>{purpose}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  return null
}
export function Handbook({ page }: { page: Article }) {
  if (page === explore) return <Gallery />
  const { lesson } = page
  const next = pages[pages.indexOf(page) + 1] ?? intro
  return (
    <>
      <a className="skip" href="#overview">
        Skip to content
      </a>
      <Header path={page.path} />
      <div className="frame">
        <aside className="rail">
          <Side path={page.path} />
        </aside>
        <main id="overview">
          <div className="crumb">
            <span>{page.group}</span>
            <ChevronRight size={14} />
            {page.title}
          </div>
          <h1>{page.title}</h1>
          <p className="lead">{page.description}</p>
          {page === intro && <Art />}
          {lesson && (
            <div className="demo">
              <video
                aria-label={page.title + ' demonstration'}
                controls
                playsInline
                preload="none"
                poster={'/lessons/' + lesson.slug + '.jpg'}
                src={'/lessons/' + lesson.slug + '.webm'}
              />
              <details>
                <summary>Video transcript</summary>
                <p>{lesson.transcript}</p>
              </details>
            </div>
          )}

          <details className="compact-outline">
            <summary>On this page</summary>
            {page.sections.map((s) => (
              <a key={s.id} href={'#' + s.id}>
                {s.title}
              </a>
            ))}
          </details>
          {page.sections.map((s) => (
            <section key={s.id} id={s.id}>
              <h2>{s.title}</h2>
              {s.text && <p>{s.text}</p>}
              {s.code && (
                <pre className="snippet">
                  <code>{s.code}</code>
                </pre>
              )}
              <Illustration page={page} id={s.id} />
              <Details page={page} id={s.id} />
              {s.related && (
                <a className="more" href={s.related}>
                  {pages.find((item) => item.path === s.related)?.title}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              )}
            </section>
          ))}
          {page === learn && (
            <ul className="cards gallery" aria-label="Tutorials">
              {lessons.map((item) => (
                <li key={item.path}>
                  <Card item={item} />
                </li>
              ))}
            </ul>
          )}
          {lesson && <Progress slug={lesson.slug} tasks={lesson.tasks} />}
          {page !== intro && (
            <a className="next" href={next.path}>
              Next{' '}
              <span>
                {next.title} <ArrowRight size={16} />
              </span>
            </a>
          )}
        </main>
        <aside className="outline">
          <h2>
            <List size={16} />
            On this page
          </h2>
          <Outline items={page.sections} />

          <a className="feedback" href="https://github.com/KarolCislowski/i18n-studio/issues/new">
            Give feedback <ArrowUpRight size={14} />
          </a>
        </aside>
      </div>
    </>
  )
}

function Illustration({ page, id }: { page: Article; id: string }) {
  const figure =
    page.figure?.section === id
      ? page.figure
      : page.additionalFigures?.find((item) => item.section === id)
  if (!figure) return null
  return (
    <figure className="capture" style={{ maxWidth: figure.width }}>
      <ZoomImage
        label="screenshot"
        picture={{
          src: '/screenshots/' + figure.file,
          alt: figure.alt,
          width: figure.width,
          height: figure.height,
        }}
      />
      <figcaption>{figure.caption}</figcaption>
    </figure>
  )
}

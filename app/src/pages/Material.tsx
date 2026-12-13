import { useEffect, useState } from 'react'
import { Html, Loading, PageHead } from '../components/Controls'
import { Search } from '../components/Search'
import { Icon } from '../components/Icon'
import { META, loadWeek, tetelByNum, useLoad, weekByNum, WEEKS, type WeekMeta } from '../lib/content'
import { href, type Route } from '../lib/router'
import { setRead, useStore } from '../lib/storage'
import { pad2 } from '../lib/util'

export function Material({ route }: { route: Route }) {
  const n = Number(route.path[1])
  const week = Number.isFinite(n) ? weekByNum(n) : undefined
  if (route.path[1] && week) return <WeekView week={week} section={route.path[2]} />
  return <WeekList />
}

function WeekList() {
  const store = useStore()
  return (
    <section className="panel">
      <PageHead
        eyebrow="Tananyag"
        title="A félév hetei"
        lead="Az előadások és szemináriumok anyaga hetenként, a definíciókkal, levezetésekkel és a szemináriumi példák eredményeivel."
      />
      <Search />
      {WEEKS.length === 0 && <p className="empty">A heti tananyag még készül.</p>}
      <ol className="week-list">
        {WEEKS.map((w) => (
          <li key={w.id}>
            <a href={href(`anyag/${w.num}`)} className={`week-row${store.read[w.id] ? ' read' : ''}`}>
              <span className="wr-num num">{pad2(w.num)}</span>
              <span className="wr-main">
                <span className="wr-date num">{w.date}</span>
                <strong className="wr-title">{w.title}</strong>
                {w.tetelek.length > 0 && (
                  <span className="wr-tetel">
                    {w.tetelek.length === 1 ? 'Tétel: ' : 'Tételek: '}
                    {w.tetelek.join(', ')}
                  </span>
                )}
              </span>
              <span className="wr-state" aria-label={store.read[w.id] ? 'elolvasva' : undefined}>
                {store.read[w.id] && <Icon name="check" size={16} />}
              </span>
              <Icon name="chevronRight" className="wr-arrow" />
            </a>
          </li>
        ))}
      </ol>
    </section>
  )
}

function WeekView({ week, section }: { week: WeekMeta; section?: string }) {
  const body = useLoad(`w:${week.id}`, () => loadWeek(week.id))
  const store = useStore()
  const read = Boolean(store.read[week.id])
  const prev = weekByNum(week.num - 1)
  const next = weekByNum(week.num + 1)
  const mcCount = META.mcByWeek[week.num] ?? 0
  const [active, setActive] = useState<string | undefined>(undefined)

  // szakaszhivatkozás: #/anyag/3/w03-s2
  useEffect(() => {
    if (!body) return
    if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' })
  }, [body, section])

  // az aktuális szakasz kiemelése a tartalomjegyzékben
  useEffect(() => {
    if (!body) return
    const els = body.sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setActive(vis[0].target.id)
      },
      { rootMargin: '-80px 0px -60% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [body])

  const toc = (
    <ol className="toc-list">
      {week.sections.map((s) => (
        <li key={s.id}>
          <a
            href={href(`anyag/${week.num}/${s.id}`)}
            className={active === s.id ? 'on' : ''}
            onClick={(e) => {
              // ugyanarra a szakaszra kattintva is görgessünk
              e.preventDefault()
              document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              history.replaceState(null, '', href(`anyag/${week.num}/${s.id}`))
            }}
            dangerouslySetInnerHTML={{ __html: s.title }}
          />
        </li>
      ))}
    </ol>
  )

  return (
    <article className="panel week">
      <nav className="crumbs" aria-label="Morzsamenü">
        <a href={href('anyag')}>Tananyag</a>
        <Icon name="chevronRight" size={14} />
        <span>{week.num}. hét</span>
      </nav>
      <header className="page-head week-head">
        <p className="eyebrow num">
          {week.num}. hét · {week.date}
        </p>
        <h1>{week.title}</h1>
        <dl className="week-meta">
          <div>
            <dt>Előadás</dt>
            <dd>{week.lecture}</dd>
          </div>
          <div>
            <dt>Szeminárium</dt>
            <dd>{week.seminar}</dd>
          </div>
        </dl>
        {week.lead && <Html className="lead" html={week.lead} as="p" />}
        <div className="week-actions">
          <button
            type="button"
            className={`btn ${read ? 'btn-done' : 'btn-secondary'}`}
            aria-pressed={read}
            onClick={() => setRead(week.id, !read)}
          >
            <Icon name="check" size={16} /> {read ? 'Elolvasva' : 'Elolvasottnak jelölöm'}
          </button>
          {mcCount > 0 && (
            <a className="btn btn-secondary" href={href(`gyakorlas?het=${week.num}`)}>
              <Icon name="practice" size={16} /> Kérdések ebből a hétből <span className="num">({mcCount})</span>
            </a>
          )}
          {week.pdf && (
            <a className="btn btn-ghost" href={week.pdf} target="_blank" rel="noopener">
              <Icon name="download" size={16} /> PDF
            </a>
          )}
        </div>
      </header>

      <div className="week-layout">
        <aside className="week-toc" aria-label="A hét tartalma">
          <p className="toc-title">Tartalom</p>
          {toc}
          {week.tetelek.length > 0 && (
            <>
              <p className="toc-title">Kapcsolódó tételek</p>
              <ul className="toc-tetel">
                {week.tetelek.map((n) => (
                  <li key={n}>
                    <a href={href(`tetel/${n}`)}>
                      <span className="num">{n}.</span> {tetelByNum(n)?.title}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        <details className="toc-mobile">
          <summary>
            Tartalom <span className="num">· {week.sections.length} rész</span>
            <Icon name="chevronDown" size={16} />
          </summary>
          {toc}
        </details>

        <div className="prose-col">
          {!body && <Loading />}
          {body &&
            body.sections.map((s) => (
              <section key={s.id} id={s.id} className="prose-section">
                <h2 dangerouslySetInnerHTML={{ __html: s.title }} />
                <Html className="prose" html={s.html} />
              </section>
            ))}
          {body?.src && <Html className="sources" html={body.src} as="p" />}

          {week.tetelek.length > 0 && (
            <div className="related">
              <p className="related-title">Ehhez a héthez tartozó tételek</p>
              {week.tetelek.map((n) => {
                const t = tetelByNum(n)
                return (
                  <a key={n} className="related-row" href={href(`tetel/${n}`)}>
                    <span className="num">{n}. tétel</span>
                    <span>{t?.fullTitle ?? t?.title}</span>
                    <Icon name="arrowRight" size={16} />
                  </a>
                )
              })}
            </div>
          )}

          <nav className="pager" aria-label="Hetek">
            {prev ? (
              <a href={href(`anyag/${prev.num}`)} className="pager-prev">
                <Icon name="arrowLeft" size={16} />
                <span>
                  <small className="num">{prev.num}. hét</small>
                  {prev.title}
                </span>
              </a>
            ) : (
              <span />
            )}
            {next && (
              <a href={href(`anyag/${next.num}`)} className="pager-next">
                <span>
                  <small className="num">{next.num}. hét</small>
                  {next.title}
                </span>
                <Icon name="arrowRight" size={16} />
              </a>
            )}
          </nav>
        </div>
      </div>
    </article>
  )
}

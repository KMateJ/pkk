import { useEffect, useState } from 'react'
import { GradeButtons, Html, Loading, PageHead, Segmented } from '../components/Controls'
import { Icon } from '../components/Icon'
import { KIND_LABEL, loadTetel, TETELEK, tetelByNum, useLoad, weekByNum, type TetelMeta } from '../lib/content'
import { href, type Route } from '../lib/router'
import { GRADE_LABEL, setTetelGrade, useStore, type Grade } from '../lib/storage'
import { formatDate } from '../lib/util'

type Filter = 'all' | 'todo' | 0 | 1 | 2

export function Tetelek({ route }: { route: Route }) {
  const t = tetelByNum(Number(route.path[1]))
  if (route.path[1] && t) return <TetelView key={t.id} tetel={t} item={route.path[2]} />
  return <TetelList />
}

function gradeClass(g: Grade | undefined) {
  return g === undefined ? 'gn' : `g${g}`
}

function TetelList() {
  const store = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const gradeOf = (n: number) => store.tetel[n]?.grade
  const list = TETELEK.filter((t) => {
    const g = gradeOf(t.num)
    if (filter === 'all') return true
    if (filter === 'todo') return g === undefined
    return g === filter
  })
  const count = (f: Filter) =>
    TETELEK.filter((t) => (f === 'todo' ? gradeOf(t.num) === undefined : gradeOf(t.num) === f)).length

  return (
    <section className="panel">
      <PageHead
        eyebrow="Tételsor"
        title="A 14 szóbeli tétel"
        lead="Minden tételnél: a bemutatás vázlata, az elmélet és a levezetések, kidolgozott szemináriumi feladatok és a gyakori kiegészítő kérdések. Értékeld magad tételenként, így látod, mire kell még idő."
      />
      <div className="list-tools">
        <Segmented<Filter>
          label="Szűrés önértékelés szerint"
          value={filter}
          onChange={setFilter}
          choices={[
            { value: 'all', label: 'Mind', meta: TETELEK.length },
            { value: 0, label: 'Nem megy', meta: count(0) },
            { value: 1, label: 'Bizonytalan', meta: count(1) },
            { value: 2, label: 'Megy', meta: count(2) },
            { value: 'todo', label: 'Nem értékelt', meta: count('todo') },
          ]}
        />
        <a className="btn btn-primary" href={href('vizsga')}>
          <Icon name="shuffle" size={16} /> Tételhúzás
        </a>
      </div>
      {list.length === 0 && <p className="empty">Nincs ilyen tétel.</p>}
      <ol className="tetel-list">
        {list.map((t) => {
          const g = gradeOf(t.num)
          return (
            <li key={t.id}>
              <a href={href(`tetel/${t.num}`)} className={`tetel-row ${gradeClass(g)}`}>
                <span className="tr-num num">{t.num}.</span>
                <span className="tr-main">
                  <strong>{t.fullTitle}</strong>
                  <Html as="span" className="tr-official" html={t.official} />
                  <span className="tr-meta">
                    <span>{t.weeksLabel}</span>
                    <span className={`tr-grade ${gradeClass(g)}`}>{g === undefined ? 'nem értékelt' : GRADE_LABEL[g].toLowerCase()}</span>
                  </span>
                </span>
                <Icon name="chevronRight" className="tr-arrow" />
              </a>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function TetelView({ tetel, item }: { tetel: TetelMeta; item?: string }) {
  const body = useLoad(`t:${tetel.id}`, () => loadTetel(tetel.id))
  const store = useStore()
  const state = store.tetel[tetel.num]
  const prev = tetelByNum(tetel.num - 1)
  const next = tetelByNum(tetel.num + 1)
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(tetel.items.map((it) => [it.id, it.kind === 'outline'])),
  )
  const allOpen = tetel.items.every((it) => open[it.id])

  // keresésből érkezve: a megadott elem kinyitása és odagörgetés
  useEffect(() => {
    if (!item || !body) return
    setOpen((s) => ({ ...s, [item]: true }))
    requestAnimationFrame(() => document.getElementById(item)?.scrollIntoView({ block: 'start' }))
  }, [item, body])
  const exams = store.exams.filter((e) => e.tetel === tetel.num)

  return (
    <article className="panel tetel">
      <nav className="crumbs" aria-label="Morzsamenü">
        <a href={href('tetel')}>Tételek</a>
        <Icon name="chevronRight" size={14} />
        <span>{tetel.num}. tétel</span>
      </nav>
      <header className="page-head">
        <p className="eyebrow num">
          {tetel.num}. tétel · {tetel.weeksLabel}
        </p>
        <h1>{tetel.fullTitle}</h1>
      </header>

      <div className="official">
        <p className="official-label">A tételsor szövege</p>
        <Html as="p" html={tetel.official} />
      </div>

      <div className="tetel-grade">
        <p>
          Mennyire megy?
          {state?.ts && <span className="muted num"> · utoljára {formatDate(state.ts)}</span>}
        </p>
        <GradeButtons
          value={state?.grade}
          labels={GRADE_LABEL}
          onChange={(g) => setTetelGrade(tetel.num, state?.grade === g ? undefined : g)}
        />
      </div>

      <div className="tetel-links">
        {tetel.weeks.map((w) => {
          const wk = weekByNum(w)
          return wk ? (
            <a key={w} href={href(`anyag/${w}`)} className="link-row">
              <Icon name="book" size={16} />
              <span>
                <span className="num">{w}.</span> hét: {wk.title}
              </span>
            </a>
          ) : null
        })}
        <a href={href(`gyakorlas?tetel=${tetel.num}`)} className="link-row">
          <Icon name="practice" size={16} />
          <span>Kérdések ehhez a tételhez</span>
        </a>
        <a href={href(`vizsga?tetel=${tetel.num}`)} className="link-row">
          <Icon name="exam" size={16} />
          <span>Felelés szimulálása ezzel a tétellel</span>
        </a>
      </div>

      <div className="items-head">
        <h2 className="section-label">Kidolgozás</h2>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setOpen(Object.fromEntries(tetel.items.map((it) => [it.id, !allOpen])))}
        >
          {allOpen ? 'Mind becsuk' : 'Mind kinyit'}
        </button>
      </div>

      <div className="items">
        {tetel.items.map((it, i) => {
          const html = body?.items.find((b) => b.id === it.id)?.html
          return (
            <details
              key={it.id}
              id={it.id}
              className={`item k-${it.kind}`}
              open={open[it.id]}
              onToggle={(e) => {
                const o = (e.currentTarget as HTMLDetailsElement).open
                if (o !== open[it.id]) setOpen((s) => ({ ...s, [it.id]: o }))
              }}
            >
              <summary>
                <span className="item-kind">
                  {KIND_LABEL[it.kind]}
                  {it.kind === 'theory' || it.kind === 'task' ? <span className="num"> · {i}</span> : null}
                </span>
                <Html as="span" className="item-title" html={it.title} />
                <Icon name="chevronDown" className="item-chev" />
              </summary>
              <div className="item-body">{html ? <Html className="prose" html={html} /> : <Loading />}</div>
            </details>
          )
        })}
      </div>

      {exams.length > 0 && (
        <div className="related">
          <p className="related-title">Szimulált felelések ebből a tételből</p>
          {exams
            .slice(-5)
            .reverse()
            .map((e) => (
              <p key={e.id} className="related-row static num">
                <span>{formatDate(e.ts)}</span>
                <span>
                  vázlat {e.covered}/{e.outline} · kiegészítő {e.followups.filter((f) => f.grade === 2).length}/
                  {e.followups.length}
                </span>
                <span className={`tr-grade ${gradeClass(e.grade)}`}>{GRADE_LABEL[e.grade].toLowerCase()}</span>
              </p>
            ))}
        </div>
      )}

      <nav className="pager" aria-label="Tételek">
        {prev ? (
          <a href={href(`tetel/${prev.num}`)} className="pager-prev">
            <Icon name="arrowLeft" size={16} />
            <span>
              <small className="num">{prev.num}. tétel</small>
              {prev.title}
            </span>
          </a>
        ) : (
          <span />
        )}
        {next && (
          <a href={href(`tetel/${next.num}`)} className="pager-next">
            <span>
              <small className="num">{next.num}. tétel</small>
              {next.title}
            </span>
            <Icon name="arrowRight" size={16} />
          </a>
        )}
      </nav>
    </article>
  )
}

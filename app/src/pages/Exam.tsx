import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChoiceList, GradeButtons, Html, Loading, PageHead, SectionLabel, Segmented, Toggle } from '../components/Controls'
import { Icon } from '../components/Icon'
import {
  DECK_LABEL,
  loadCards,
  loadItemHtml,
  loadTetel,
  TETELEK,
  tetelByNum,
  useLoad,
  type Card,
  type TetelMeta,
} from '../lib/content'
import { href, type Route } from '../lib/router'
import {
  CARD_GRADE_LABEL,
  deleteExam,
  GRADE_LABEL,
  recordCard,
  saveExam,
  setNote,
  useStore,
  type Grade,
} from '../lib/storage'
import { formatClock, formatDate, pct, pick, shuffle } from '../lib/util'

type Pool = 'all' | 'weak' | 'one'
type Phase = 'setup' | 'draw' | 'prep' | 'talk' | 'check' | 'followup' | 'summary'

interface Run {
  tetel: TetelMeta
  phase: Phase
  prepLimit: number
  prepStart: number
  prepSec: number
  talkStart: number
  talkSec: number
  covered: boolean[]
  follow: string[]
  fpos: number
  frevealed: boolean
  fgrades: Grade[]
  grade?: Grade
  saved: boolean
}

function useTicker(on: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [on])
  return now
}

/** a mintavázlat pontjai (a vázlat-elem <li> elemei) */
function outlinePoints(html: string): string[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const lis = Array.from(doc.querySelectorAll('div > ol > li, div > ul > li'))
  return lis.length ? lis.map((li) => li.innerHTML) : [html]
}

export function Exam({ active, route }: { active: boolean; route: Route }) {
  const store = useStore()
  const cards = useLoad('cards', loadCards)
  const [pool, setPool] = useState<Pool>('all')
  const [one, setOne] = useState(1)
  const [prepMin, setPrepMin] = useState(10)
  const [followCount, setFollowCount] = useState(3)
  const [withTask, setWithTask] = useState(true)
  const [run, setRun] = useState<Run | null>(null)
  const topRef = useRef<HTMLDivElement>(null)

  // #/vizsga?tetel=5 → a megadott tétel
  useEffect(() => {
    if (!active) return
    const t = Number(route.query.get('tetel'))
    if (t && tetelByNum(t)) {
      setPool('one')
      setOne(t)
      setRun(null)
      history.replaceState(null, '', href('vizsga'))
    }
  }, [active, route.raw])

  const candidates = useMemo(() => {
    if (pool === 'one') return TETELEK.filter((t) => t.num === one)
    if (pool === 'weak') return TETELEK.filter((t) => store.tetel[t.num]?.grade !== 2)
    return TETELEK
  }, [pool, one, store.tetel])

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const draw = () => {
    const t = pick(candidates)
    if (!t || !cards) return
    // kiegészítő kérdések: a teljes anyagból, a húzott tételtől függetlenül (mint a vizsgán)
    const qs = shuffle(cards.filter((c) => c.deck === 'kieg' || c.deck === 'def')).slice(0, followCount)
    const task = withTask ? pick(cards.filter((c) => c.deck === 'feladat' && c.tetel !== t.num)) : undefined
    setRun({
      tetel: t,
      phase: 'draw',
      prepLimit: prepMin * 60,
      prepStart: 0,
      prepSec: 0,
      talkStart: 0,
      talkSec: 0,
      covered: [],
      follow: [...qs.map((c) => c.id), ...(task ? [task.id] : [])],
      fpos: 0,
      frevealed: false,
      fgrades: [],
      saved: false,
    })
    scrollTop()
  }

  const update = (patch: Partial<Run>) => setRun((r) => (r ? { ...r, ...patch } : r))

  if (!cards) return <Loading />

  if (!run) {
    const recent = store.exams.slice(-6).reverse()
    return (
      <section className="panel" ref={topRef}>
        <PageHead
          eyebrow="Vizsgaszimuláció"
          title="Szóbeli felelés gyakorlása"
          lead="Húzz egy tételt, készülj fel, mondd el hangosan, majd ellenőrizd a mintavázlattal. Utána a vizsgához hasonlóan kiegészítő kérdések és egy feladat jön a teljes anyagból."
        />
        <SectionLabel>Melyik tételekből húzzon?</SectionLabel>
        <Segmented<Pool>
          label="Tételek köre"
          value={pool}
          onChange={setPool}
          choices={[
            { value: 'all', label: 'Mind a 14' },
            { value: 'weak', label: 'Ami még nem megy', meta: TETELEK.filter((t) => store.tetel[t.num]?.grade !== 2).length },
            { value: 'one', label: 'Adott tétel' },
          ]}
        />
        {pool === 'one' && (
          <ChoiceList<number>
            label="Tétel"
            value={one}
            onChange={setOne}
            choices={TETELEK.map((t) => ({ value: t.num, label: `${t.num}. ${t.title}` }))}
          />
        )}
        <SectionLabel>Felkészülési idő</SectionLabel>
        <Segmented<number>
          label="Felkészülési idő"
          value={prepMin}
          onChange={setPrepMin}
          choices={[0, 5, 10, 15, 20].map((m) => ({ value: m, label: m === 0 ? 'Nincs' : `${m} perc` }))}
        />
        <p className="hint">A tételsor nem rögzíti a felkészülési időt; állítsd be úgy, ahogy a vizsgán várható.</p>
        <SectionLabel>Kiegészítő kérdések száma</SectionLabel>
        <Segmented<number>
          label="Kiegészítő kérdések"
          value={followCount}
          onChange={setFollowCount}
          choices={[2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
        />
        <div className="toggle-row">
          <Toggle checked={withTask} onChange={setWithTask}>
            Egy feladat is legyen a végén (másik tételből)
          </Toggle>
        </div>
        <div className="sticky-actions">
          <button type="button" className="btn btn-primary btn-block" onClick={draw} disabled={candidates.length === 0}>
            <Icon name="shuffle" /> Tételhúzás
          </button>
        </div>

        {recent.length > 0 && (
          <>
            <SectionLabel>Legutóbbi felelések</SectionLabel>
            <ul className="history">
              {recent.map((e) => {
                const t = tetelByNum(e.tetel)
                return (
                  <li key={e.id} className={`history-row g${e.grade}`}>
                    <a href={href(`tetel/${e.tetel}`)}>
                      <strong>
                        <span className="num">{e.tetel}.</span> {t?.title}
                      </strong>
                      <span className="num muted">
                        {formatDate(e.ts)} · felelés {formatClock(e.talkSec)} · vázlat {e.covered}/{e.outline} · kérdések{' '}
                        {e.followups.filter((f) => f.grade === 2).length}/{e.followups.length}
                      </span>
                    </a>
                    <span className="tr-grade">{GRADE_LABEL[e.grade].toLowerCase()}</span>
                    <button type="button" className="icon-btn" aria-label="Törlés" onClick={() => deleteExam(e.id)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>
    )
  }

  return (
    <section className="panel exam" ref={topRef}>
      <div className="run-header">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRun(null)}>
          <Icon name="arrowLeft" /> Kilépés
        </button>
        <ol className="phases num" aria-label="Szakaszok">
          {(['draw', 'prep', 'talk', 'check', 'followup', 'summary'] as Phase[])
            .filter((p) => p !== 'prep' || run.prepLimit > 0)
            .map((p, i, arr) => {
              const cur = arr.indexOf(run.phase)
              return (
                <li key={p} className={i < cur ? 'done' : i === cur ? 'on' : ''}>
                  {PHASE_LABEL[p]}
                </li>
              )
            })}
        </ol>
      </div>

      <ExamPhase run={run} update={update} cards={cards} scrollTop={scrollTop} onRestart={() => setRun(null)} notes={store.notes} />
    </section>
  )
}

const PHASE_LABEL: Record<Phase, string> = {
  setup: 'Beállítás',
  draw: 'Húzás',
  prep: 'Felkészülés',
  talk: 'Felelés',
  check: 'Ellenőrzés',
  followup: 'Kérdések',
  summary: 'Értékelés',
}

function ExamPhase({
  run,
  update,
  cards,
  scrollTop,
  onRestart,
  notes,
}: {
  run: Run
  update: (p: Partial<Run>) => void
  cards: Card[]
  scrollTop: () => void
  onRestart: () => void
  notes: Record<string, string>
}) {
  const t = run.tetel
  const body = useLoad(`t:${t.id}`, () => loadTetel(t.id))
  const now = useTicker(run.phase === 'prep' || run.phase === 'talk')
  const outlineItem = t.items.find((i) => i.kind === 'outline')
  const points = useMemo(() => {
    const html = body?.items.find((b) => b.id === outlineItem?.id)?.html
    return html ? outlinePoints(html) : []
  }, [body, outlineItem])

  const go = (patch: Partial<Run>) => {
    update(patch)
    scrollTop()
  }

  const startTalk = useCallback(
    (prepSec: number) => go({ phase: 'talk', prepSec, talkStart: Date.now() }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const official = (
    <div className="official big">
      <p className="official-label num">{t.num}. tétel</p>
      <h2>{t.fullTitle}</h2>
      <Html as="p" html={t.official} />
    </div>
  )

  if (run.phase === 'draw') {
    return (
      <div className="phase">
        {official}
        <p className="hint">
          A vizsgán a tétel teljes bemutatását várják: a feltételezéseket és a mögöttes elméletet. Gondold végig a
          felépítést, mielőtt belekezdesz.
        </p>
        <div className="sticky-actions">
          {run.prepLimit > 0 ? (
            <button type="button" className="btn btn-primary btn-block" onClick={() => go({ phase: 'prep', prepStart: Date.now() })}>
              <Icon name="clock" /> Felkészülés indítása <span className="num">· {run.prepLimit / 60} perc</span>
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-block" onClick={() => startTalk(0)}>
              <Icon name="play" /> Felelés indítása
            </button>
          )}
        </div>
      </div>
    )
  }

  if (run.phase === 'prep') {
    const used = (now - run.prepStart) / 1000
    const left = run.prepLimit - used
    return (
      <div className="phase">
        <div className={`timer${left <= 0 ? ' over' : left < 60 ? ' warn' : ''}`} role="timer" aria-live="off">
          <span className="timer-label">{left > 0 ? 'Felkészülési idő' : 'Lejárt a felkészülési idő'}</span>
          <span className="timer-value num">{formatClock(Math.abs(left))}</span>
          <div className="timer-bar" aria-hidden>
            <div style={{ width: `${Math.min(100, (used / run.prepLimit) * 100)}%` }} />
          </div>
        </div>
        {official}
        <label className="notes">
          <span>Vázlat (a böngészőben marad, tételenként)</span>
          <textarea
            rows={9}
            value={notes[t.num] ?? ''}
            onChange={(e) => setNote(t.num, e.target.value)}
            placeholder={'1. Definíciók, feltevések\n2. Modell, képletek\n3. Levezetés\n4. Példa, értelmezés'}
          />
        </label>
        <div className="sticky-actions">
          <button type="button" className="btn btn-primary btn-block" onClick={() => startTalk(Math.round(Math.min(used, run.prepLimit)))}>
            <Icon name="play" /> Kezdem a felelést
          </button>
        </div>
      </div>
    )
  }

  if (run.phase === 'talk') {
    const sec = (now - run.talkStart) / 1000
    return (
      <div className="phase">
        <div className="timer talk" role="timer" aria-live="off">
          <span className="timer-label">Felelés</span>
          <span className="timer-value num">{formatClock(sec)}</span>
        </div>
        {official}
        {notes[t.num] && (
          <details className="notes-view">
            <summary>Jegyzeteim</summary>
            <pre>{notes[t.num]}</pre>
          </details>
        )}
        <p className="hint">
          Mondd el hangosan, mintha a vizsgáztató előtt állnál: definíciók és feltevések, a modell és a képletek, a
          levezetés lépései, egy szemináriumi példa és az eredmény értelmezése. Ha végeztél, a mintavázlattal veted
          össze.
        </p>
        <div className="sticky-actions">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => go({ phase: 'check', talkSec: Math.round(sec), covered: points.map(() => false) })}
          >
            <Icon name="flag" /> Befejeztem
          </button>
        </div>
      </div>
    )
  }

  if (run.phase === 'check') {
    const covered = run.covered.length === points.length ? run.covered : points.map(() => false)
    const n = covered.filter(Boolean).length
    return (
      <div className="phase">
        <PageHead
          eyebrow={`${t.num}. tétel · ellenőrzés`}
          title="Mit mondtál el?"
          lead="Jelöld be a mintavázlat azon pontjait, amelyeket érdemben elmondtál (definícióval, feltevéssel, képlettel)."
        />
        {!body && <Loading />}
        <ul className="checklist">
          {points.map((p, i) => (
            <li key={i}>
              <label className={covered[i] ? 'on' : ''}>
                <input
                  type="checkbox"
                  checked={covered[i]}
                  onChange={(e) => {
                    const c = covered.slice()
                    c[i] = e.target.checked
                    update({ covered: c })
                  }}
                />
                <span className="cl-box" aria-hidden>
                  {covered[i] && <Icon name="check" size={14} />}
                </span>
                <Html as="span" html={p} />
              </label>
            </li>
          ))}
        </ul>
        <p className="checklist-sum num">
          {n} / {points.length} pont · {pct(n, points.length)}%
        </p>
        <details className="full-solution">
          <summary>
            A teljes kidolgozás
            <Icon name="chevronDown" size={16} />
          </summary>
          {body?.items
            .filter((b) => b.id !== outlineItem?.id)
            .map((b) => {
              const meta = t.items.find((i) => i.id === b.id)
              return (
                <section key={b.id} className="fs-item">
                  <Html as="p" className="fs-title" html={meta?.title ?? ''} />
                  <Html className="prose" html={b.html} />
                </section>
              )
            })}
        </details>
        <div className="sticky-actions">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => go({ phase: run.follow.length ? 'followup' : 'summary', covered })}
          >
            {run.follow.length ? 'Tovább a kiegészítő kérdésekre' : 'Tovább az értékeléshez'} <Icon name="arrowRight" />
          </button>
        </div>
      </div>
    )
  }

  if (run.phase === 'followup') {
    return <FollowUp run={run} cards={cards} go={go} update={update} />
  }

  // összegzés
  const n = run.covered.filter(Boolean).length
  const known = run.fgrades.filter((g) => g === 2).length
  const ratio = (pct(n, run.covered.length) + pct(run.fgrades.reduce<number>((s, g) => s + g, 0), run.fgrades.length * 2)) / 2
  const suggested: Grade = ratio >= 80 ? 2 : ratio >= 50 ? 1 : 0
  const grade = run.grade ?? suggested
  return (
    <div className="phase">
      <PageHead eyebrow="Értékelés" title={`${t.num}. tétel: ${t.title}`} />
      <dl className="stat-strip">
        {run.prepLimit > 0 && (
          <div>
            <dt>Felkészülés</dt>
            <dd className="num">{formatClock(run.prepSec)}</dd>
          </div>
        )}
        <div>
          <dt>Felelés</dt>
          <dd className="num">{formatClock(run.talkSec)}</dd>
        </div>
        <div>
          <dt>Vázlatpontok</dt>
          <dd className="num">
            {n}/{run.covered.length}
          </dd>
        </div>
        <div>
          <dt>Kiegészítő kérdések</dt>
          <dd className="num">
            {known}/{run.fgrades.length}
          </dd>
        </div>
      </dl>
      <div className="tetel-grade">
        <p>Összességében mennyire ment ez a tétel? (a javaslat a fenti arányokból számolt)</p>
        <GradeButtons value={grade} labels={GRADE_LABEL} onChange={(g) => update({ grade: g })} />
      </div>
      <div className="end-actions">
        {!run.saved ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              saveExam({
                id: `${Date.now()}`,
                ts: Date.now(),
                tetel: t.num,
                prepSec: run.prepSec,
                talkSec: run.talkSec,
                covered: n,
                outline: run.covered.length,
                followups: run.follow.map((id, i) => ({ id, grade: run.fgrades[i] ?? 0 })),
                grade,
              })
              update({ saved: true, grade })
            }}
          >
            <Icon name="check" /> Mentés
          </button>
        ) : (
          <p className="saved">
            <Icon name="check" size={16} /> Elmentve; a tétel önértékelése is frissült.
          </p>
        )}
        <button type="button" className="btn btn-secondary" onClick={onRestart}>
          <Icon name="shuffle" /> Új húzás
        </button>
        <a className="btn btn-ghost" href={href(`tetel/${t.num}`)}>
          A tétel kidolgozása <Icon name="arrowRight" size={16} />
        </a>
      </div>
    </div>
  )
}

function FollowUp({
  run,
  cards,
  go,
  update,
}: {
  run: Run
  cards: Card[]
  go: (p: Partial<Run>) => void
  update: (p: Partial<Run>) => void
}) {
  const card = cards.find((c) => c.id === run.follow[run.fpos])
  const [ans, setAns] = useState<{ id: string; html: string } | null>(null)

  useEffect(() => {
    if (!card) return
    if (card.a !== undefined) setAns({ id: card.id, html: card.a })
    else if (card.ref) {
      let alive = true
      loadItemHtml(card.ref).then((html) => alive && setAns({ id: card.id, html }))
      return () => {
        alive = false
      }
    }
  }, [card])

  if (!card) return null
  const grade = (g: Grade) => {
    recordCard(card.id, g)
    const fgrades = [...run.fgrades, g]
    if (run.fpos + 1 >= run.follow.length) go({ fgrades, phase: 'summary', frevealed: false })
    else go({ fgrades, fpos: run.fpos + 1, frevealed: false })
  }
  const src =
    card.tetel !== undefined ? `${card.tetel}. tétel` : card.deck === 'def' ? DECK_LABEL.def : DECK_LABEL[card.deck]

  return (
    <div className="phase">
      <p className="eyebrow num">
        Kiegészítő kérdés {run.fpos + 1} / {run.follow.length}
      </p>
      <div className={`flashcard${run.frevealed ? ' open' : ''}`}>
        <p className="q-meta">
          <span>{card.deck === 'feladat' ? 'Feladat' : 'Kérdés'}</span>
          <span className="q-meta-sep" aria-hidden />
          <span>{src}</span>
        </p>
        <Html className="q-text" html={card.q} />
        {run.frevealed && (
          <div className="card-answer">
            {ans?.id === card.id ? <Html className="prose" html={ans.html} /> : <Loading />}
          </div>
        )}
      </div>
      <div className="sticky-actions">
        {!run.frevealed ? (
          <button type="button" className="btn btn-primary btn-block" onClick={() => update({ frevealed: true })}>
            <Icon name="eye" /> Válasz megmutatása
          </button>
        ) : (
          <GradeButtons labels={CARD_GRADE_LABEL} onChange={grade} />
        )}
      </div>
    </div>
  )
}

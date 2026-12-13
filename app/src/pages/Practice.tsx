import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  CheckList,
  ChoiceList,
  GradeButtons,
  Html,
  Loading,
  PageHead,
  SectionLabel,
  Segmented,
  Toggle,
} from '../components/Controls'
import { Icon } from '../components/Icon'
import {
  DECK_DESC,
  DECK_LABEL,
  loadCards,
  loadItemHtml,
  loadMC,
  TETELEK,
  tetelByNum,
  topicById,
  useLoad,
  weekByNum,
  WEEKS,
  type Card,
  type Deck,
  type MCQ,
} from '../lib/content'
import { href, type Route } from '../lib/router'
import { CARD_GRADE_LABEL, getState, recordCard, recordMc, useStore, type Grade } from '../lib/storage'
import { LETTERS, pct, shuffle, shuffledIndexes } from '../lib/util'

type Mode = 'mc' | 'cards'
type ScopeKind = 'all' | 'week' | 'tetel'
interface Scope {
  kind: ScopeKind
  n: number
}

const DECKS: Deck[] = ['kieg', 'def', 'tetel', 'feladat']

function inScopeMc(q: MCQ, s: Scope) {
  return s.kind === 'all' || (s.kind === 'week' ? q.week === s.n : q.tetel.includes(s.n))
}
function inScopeCard(c: Card, s: Scope) {
  if (s.kind === 'all') return true
  if (s.kind === 'week') return c.weeks.includes(s.n)
  // tételre szűrve: a tétel saját kártyái + a tétel heteinek definíciós kártyái
  if (c.tetel !== undefined) return c.tetel === s.n
  const t = tetelByNum(s.n)
  return !!t && c.weeks.some((w) => t.weeks.includes(w))
}

function scopeLabel(s: Scope) {
  if (s.kind === 'week') return `${s.n}. hét – ${weekByNum(s.n)?.title ?? ''}`
  if (s.kind === 'tetel') return `${s.n}. tétel – ${tetelByNum(s.n)?.title ?? ''}`
  return 'A teljes anyag'
}

// ---------- főkomponens ----------

export function Practice({ active, route }: { active: boolean; route: Route }) {
  const [mode, setMode] = useState<Mode>('mc')
  const [scope, setScope] = useState<Scope>({ kind: 'all', n: 1 })
  const [preset, setPreset] = useState<{ mode: Mode; scope: Scope; nonce: string } | null>(null)

  // előbeállítás hivatkozásból: #/gyakorlas?het=3, ?tetel=5, ?mod=kartya
  useEffect(() => {
    if (!active) return
    const q = route.query
    const het = Number(q.get('het'))
    const tet = Number(q.get('tetel'))
    if (!het && !tet && !q.get('mod')) return
    const s: Scope = het ? { kind: 'week', n: het } : tet ? { kind: 'tetel', n: tet } : { kind: 'all', n: 1 }
    const m: Mode = q.get('mod') === 'kartya' ? 'cards' : 'mc'
    setMode(m)
    setScope(s)
    setPreset({ mode: m, scope: s, nonce: route.raw + Date.now() })
    // a cím ne tartsa meg a paramétert, így a fülre visszatérve nem indul újra
    history.replaceState(null, '', href('gyakorlas'))
  }, [active, route.raw]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div hidden={mode !== 'mc'}>
        <McPractice
          scope={scope}
          setScope={setScope}
          preset={preset?.mode === 'mc' ? preset.nonce : undefined}
          modeSwitch={<ModeSwitch mode={mode} setMode={setMode} />}
          onEmptyPreset={() => setMode('cards')}
        />
      </div>
      <div hidden={mode !== 'cards'}>
        <CardPractice
          scope={scope}
          setScope={setScope}
          preset={preset?.mode === 'cards' ? preset.nonce : undefined}
          modeSwitch={<ModeSwitch mode={mode} setMode={setMode} />}
        />
      </div>
    </div>
  )
}

function ModeSwitch({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  return (
    <Segmented<Mode>
      label="Gyakorlási mód"
      value={mode}
      onChange={setMode}
      choices={[
        { value: 'mc', label: 'Feleletválasztós' },
        { value: 'cards', label: 'Kérdéskártyák' },
      ]}
    />
  )
}

function ScopePicker({
  scope,
  setScope,
  countWeek,
  countTetel,
  countAll,
}: {
  scope: Scope
  setScope: (s: Scope) => void
  countWeek: (n: number) => number
  countTetel: (n: number) => number
  countAll: number
}) {
  return (
    <>
      <SectionLabel>Anyagrész</SectionLabel>
      <Segmented<ScopeKind>
        label="Szűkítés"
        value={scope.kind}
        onChange={(kind) => setScope({ kind, n: kind === scope.kind ? scope.n : 1 })}
        choices={[
          { value: 'all', label: 'Mind', meta: countAll },
          { value: 'week', label: 'Hét szerint' },
          { value: 'tetel', label: 'Tétel szerint' },
        ]}
      />
      {scope.kind === 'week' && (
        <ChoiceList<number>
          label="Hét"
          value={scope.n}
          onChange={(n) => setScope({ kind: 'week', n })}
          choices={WEEKS.length
            ? WEEKS.map((w) => ({ value: w.num, label: `${w.num}. hét – ${w.title}`, meta: countWeek(w.num), disabled: countWeek(w.num) === 0 }))
            : Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1}. hét`, meta: countWeek(i + 1), disabled: countWeek(i + 1) === 0 }))}
        />
      )}
      {scope.kind === 'tetel' && (
        <ChoiceList<number>
          label="Tétel"
          value={scope.n}
          onChange={(n) => setScope({ kind: 'tetel', n })}
          choices={TETELEK.map((t) => ({
            value: t.num,
            label: `${t.num}. ${t.title}`,
            meta: countTetel(t.num),
            disabled: countTetel(t.num) === 0,
          }))}
        />
      )}
    </>
  )
}

// ---------- feleletválasztós ----------

interface McSession {
  deck: string[]
  pos: number
  order: number[]
  selected: number | null
  answered: number
  correct: number
  round: number
}

function McPractice({
  scope,
  setScope,
  preset,
  modeSwitch,
  onEmptyPreset,
}: {
  scope: Scope
  setScope: (s: Scope) => void
  preset?: string
  modeSwitch: ReactNode
  onEmptyPreset: () => void
}) {
  const all = useLoad('mc', loadMC)
  const store = useStore()
  const [difficulty, setDifficulty] = useState<0 | 1 | 2 | 3>(0)
  const [onlyWrong, setOnlyWrong] = useState(false)
  const [session, setSession] = useState<McSession | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map((all ?? []).map((q) => [q.id, q])), [all])

  const filter = useCallback(
    (s: Scope, d: number, wrong: boolean) =>
      (all ?? []).filter(
        (q) =>
          inScopeMc(q, s) &&
          (d === 0 || q.difficulty === d) &&
          (!wrong || (getState().mc[q.id] && !getState().mc[q.id].last)),
      ),
    [all],
  )
  const available = useMemo(() => filter(scope, difficulty, onlyWrong), [filter, scope, difficulty, onlyWrong, store.mc]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(
    (qs: MCQ[]) => {
      if (qs.length === 0) return false
      const deck = shuffle(qs.map((q) => q.id))
      setSession({ deck, pos: 0, order: shuffledIndexes(4), selected: null, answered: 0, correct: 0, round: 1 })
      return true
    },
    [],
  )

  useEffect(() => {
    if (!preset || !all) return
    setDifficulty(0)
    setOnlyWrong(false)
    if (!start(filter(scope, 0, false))) onEmptyPreset()
  }, [preset, all]) // eslint-disable-line react-hooks/exhaustive-deps

  const current = session ? byId.get(session.deck[session.pos]) : undefined
  const revealed = session?.selected != null

  useEffect(() => {
    if (revealed) feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [revealed])

  const choose = useCallback(
    (orig: number) => {
      if (!session || !current || session.selected !== null) return
      const ok = orig === current.correct
      recordMc(current.id, current.week, ok)
      setSession({ ...session, selected: orig, answered: session.answered + 1, correct: session.correct + (ok ? 1 : 0) })
    },
    [session, current],
  )

  const next = useCallback(() => {
    if (!session) return
    let { deck, pos, round } = session
    pos += 1
    if (pos >= deck.length) {
      const qs = filter(scope, difficulty, onlyWrong)
      const ids = shuffle((qs.length ? qs : deck.map((id) => byId.get(id)!)).map((q) => q.id))
      if (ids.length > 1 && ids[0] === deck[deck.length - 1]) [ids[0], ids[1]] = [ids[1], ids[0]]
      deck = ids
      pos = 0
      round += 1
    }
    setSession({ ...session, deck, pos, round, selected: null, order: shuffledIndexes(4) })
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [session, filter, scope, difficulty, onlyWrong, byId])

  useEffect(() => {
    if (!session || !current) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (!topRef.current?.offsetParent) return // nem látható fül
      if (session.selected === null) {
        const k = e.key.toUpperCase()
        let p = '1234'.indexOf(k)
        if (p < 0) p = LETTERS.indexOf(k)
        if (p >= 0 && p < 4) choose(session.order[p])
      } else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session, current, choose, next])

  if (!all) return <Loading />

  if (!session || !current) {
    const wrongCount = filter(scope, difficulty, true).length
    const base = (s: Scope) => filter(s, difficulty, onlyWrong).length
    return (
      <section className="panel">
        <PageHead
          eyebrow="Gyakorlás"
          title="Feleletválasztós kérdések"
          lead="Definíciók, feltevések, módszerek összevetése és kis számolások. Minden válasz után látod a magyarázatot."
        />
        {modeSwitch}
        {all.length === 0 ? (
          <p className="empty">A kérdésbank még készül. Addig a kérdéskártyákkal gyakorolhatsz.</p>
        ) : (
          <>
            <ScopePicker
              scope={scope}
              setScope={setScope}
              countAll={base({ kind: 'all', n: 1 })}
              countWeek={(n) => base({ kind: 'week', n })}
              countTetel={(n) => base({ kind: 'tetel', n })}
            />
            <SectionLabel>Nehézség</SectionLabel>
            <Segmented<0 | 1 | 2 | 3>
              label="Nehézség"
              value={difficulty}
              onChange={setDifficulty}
              choices={[
                { value: 0, label: 'Mind' },
                { value: 1, label: 'Fogalmak' },
                { value: 2, label: 'Értelmezés' },
                { value: 3, label: 'Számolás' },
              ]}
            />
            <div className="toggle-row">
              <Toggle checked={onlyWrong} onChange={setOnlyWrong}>
                Csak a legutóbb elrontott kérdések <span className="num">({wrongCount})</span>
              </Toggle>
            </div>
            <div className="sticky-actions">
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={available.length === 0}
                onClick={() => start(available)}
              >
                {available.length === 0 ? (
                  'Nincs ilyen kérdés'
                ) : (
                  <>
                    Indítás <span className="num">· {available.length} kérdés</span>
                    <Icon name="arrowRight" />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </section>
    )
  }

  const ok = session.selected === current.correct
  const wk = weekByNum(current.week)

  return (
    <section className="panel run" ref={topRef}>
      <div className="run-header">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSession(null)}>
          <Icon name="arrowLeft" /> Beállítások
        </button>
        <div className="run-stats num">
          <span>
            {session.round > 1 && `${session.round}. kör · `}
            {session.pos + 1} / {session.deck.length}
          </span>
          <span className="run-score">
            {session.correct}/{session.answered} helyes
            {session.answered > 0 && ` · ${pct(session.correct, session.answered)}%`}
          </span>
        </div>
      </div>
      <div className="progress" aria-hidden>
        <div style={{ width: `${((session.pos + (revealed ? 1 : 0)) / session.deck.length) * 100}%` }} />
      </div>

      <div className="question">
        <p className="q-meta">
          <span>{current.week}. hét</span>
          {current.tetel.length > 0 && (
            <>
              <span className="q-meta-sep" aria-hidden />
              <span>{current.tetel.map((t) => `${t}.`).join(', ')} tétel</span>
            </>
          )}
          <span className="q-meta-sep" aria-hidden />
          <span>{['', 'fogalom', 'értelmezés', 'számolás'][current.difficulty]}</span>
        </p>
        <Html className="q-text" html={current.q} />
        <ul className="options" role="list">
          {session.order.map((orig, p) => {
            const isSel = session.selected === orig
            const isCorrect = orig === current.correct
            let cls = 'option'
            if (revealed) cls += isCorrect ? ' option-correct' : isSel ? ' option-wrong' : ' option-dim'
            return (
              <li key={orig}>
                <button type="button" className={cls} onClick={() => choose(orig)} disabled={revealed} aria-pressed={isSel}>
                  <span className="opt-letter" aria-hidden>
                    {revealed && isCorrect ? <Icon name="check" size={16} /> : revealed && isSel ? <Icon name="x" size={16} /> : LETTERS[p]}
                  </span>
                  <Html as="span" className="opt-text" html={current.options[orig]} />
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {revealed && (
        <div ref={feedbackRef} className={`feedback ${ok ? 'feedback-ok' : 'feedback-bad'}`} role="status">
          <p className="feedback-title">
            <Icon name={ok ? 'check' : 'x'} size={20} />
            {ok ? 'Helyes' : `Nem helyes – a jó válasz: ${LETTERS[session.order.indexOf(current.correct)]}`}
          </p>
          <Html className="expl-body prose" html={current.expl} />
          {wk && (
            <a className="feedback-link" href={href(`anyag/${wk.num}`)}>
              <Icon name="book" size={15} /> {wk.num}. hét: {wk.title}
            </a>
          )}
        </div>
      )}

      {revealed && (
        <div className="sticky-actions">
          <button type="button" className="btn btn-primary btn-block" onClick={next} autoFocus>
            Következő kérdés <Icon name="arrowRight" />
          </button>
        </div>
      )}
    </section>
  )
}

// ---------- kérdéskártyák ----------

interface CardSession {
  deck: string[]
  pos: number
  revealed: boolean
  graded: Grade[]
}

function orderCards(cards: Card[], smart: boolean): string[] {
  if (!smart) return shuffle(cards.map((c) => c.id))
  const st = getState().cards
  const groups: string[][] = [[], [], [], []]
  for (const c of cards) {
    const g = st[c.id]?.grade
    groups[g === 0 ? 0 : g === undefined ? 1 : g === 1 ? 2 : 3].push(c.id)
  }
  return groups.flatMap((g) => shuffle(g))
}

function CardPractice({
  scope,
  setScope,
  preset,
  modeSwitch,
}: {
  scope: Scope
  setScope: (s: Scope) => void
  preset?: string
  modeSwitch: ReactNode
}) {
  const all = useLoad('cards', loadCards)
  const store = useStore()
  const [decks, setDecks] = useState<Deck[]>(['kieg', 'def'])
  const [smart, setSmart] = useState(true)
  const [onlyUnknown, setOnlyUnknown] = useState(false)
  const [session, setSession] = useState<CardSession | null>(null)
  const [answer, setAnswer] = useState<{ id: string; html: string } | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map((all ?? []).map((c) => [c.id, c])), [all])

  const filter = useCallback(
    (s: Scope, ds: Deck[], unknown: boolean) =>
      (all ?? []).filter(
        (c) =>
          ds.includes(c.deck) &&
          inScopeCard(c, s) &&
          (!unknown || (getState().cards[c.id] && getState().cards[c.id].grade < 2)),
      ),
    [all],
  )
  const available = useMemo(() => filter(scope, decks, onlyUnknown), [filter, scope, decks, onlyUnknown, store.cards]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = (cs: Card[]) => {
    if (cs.length === 0) return
    setAnswer(null)
    setSession({ deck: orderCards(cs, smart), pos: 0, revealed: false, graded: [] })
  }

  useEffect(() => {
    if (!preset || !all) return
    const ds: Deck[] = scope.kind === 'tetel' ? ['kieg', 'tetel', 'feladat'] : ['kieg', 'def']
    setDecks(ds)
    setOnlyUnknown(false)
    start(filter(scope, ds, false))
  }, [preset, all]) // eslint-disable-line react-hooks/exhaustive-deps

  const current = session ? byId.get(session.deck[session.pos]) : undefined

  // hivatkozott válasz (tételrész) betöltése
  useEffect(() => {
    if (!current) return
    if (current.a !== undefined) setAnswer({ id: current.id, html: current.a })
    else if (current.ref) {
      let alive = true
      loadItemHtml(current.ref).then((html) => alive && setAnswer({ id: current.id, html }))
      return () => {
        alive = false
      }
    }
  }, [current])

  const reveal = useCallback(() => {
    if (session && !session.revealed) setSession({ ...session, revealed: true })
  }, [session])

  const grade = useCallback(
    (g: Grade) => {
      if (!session || !current || !session.revealed) return
      recordCard(current.id, g)
      const graded = [...session.graded, g]
      const pos = session.pos + 1
      if (pos >= session.deck.length) setSession({ ...session, graded, pos, revealed: false })
      else setSession({ ...session, graded, pos, revealed: false })
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    [session, current],
  )

  useEffect(() => {
    if (!session) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (!topRef.current?.offsetParent) return
      if (!session.revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        reveal()
      } else if (session.revealed && ['1', '2', '3'].includes(e.key)) grade((Number(e.key) - 1) as Grade)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session, reveal, grade])

  if (!all) return <Loading />

  if (!session) {
    const deckCount = (d: Deck) => filter(scope, [d], onlyUnknown).length
    const base = (s: Scope) => filter(s, decks, onlyUnknown).length
    return (
      <section className="panel">
        <PageHead
          eyebrow="Gyakorlás"
          title="Kérdéskártyák"
          lead="Olvasd el a kérdést, mondd el a választ hangosan, aztán fordítsd meg a kártyát és értékeld magad. A szóbelin pontosan ez a helyzet."
        />
        {modeSwitch}
        <SectionLabel>Kártyacsomagok</SectionLabel>
        <CheckList<Deck>
          label="Kártyacsomagok"
          values={decks}
          onChange={setDecks}
          choices={DECKS.map((d) => ({ value: d, label: DECK_LABEL[d], desc: DECK_DESC[d], meta: deckCount(d) }))}
        />
        <ScopePicker
          scope={scope}
          setScope={setScope}
          countAll={base({ kind: 'all', n: 1 })}
          countWeek={(n) => base({ kind: 'week', n })}
          countTetel={(n) => base({ kind: 'tetel', n })}
        />
        <div className="toggle-row">
          <Toggle checked={smart} onChange={setSmart}>
            Előbb a nem tudott és az új kártyák
          </Toggle>
          <Toggle checked={onlyUnknown} onChange={setOnlyUnknown}>
            Csak amit legutóbb nem tudtam vagy csak részben
          </Toggle>
        </div>
        <div className="sticky-actions">
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={available.length === 0}
            onClick={() => start(available)}
          >
            {available.length === 0 ? (
              'Nincs ilyen kártya'
            ) : (
              <>
                Indítás <span className="num">· {available.length} kártya</span>
                <Icon name="arrowRight" />
              </>
            )}
          </button>
        </div>
      </section>
    )
  }

  if (!current) {
    const g = [0, 1, 2].map((x) => session.graded.filter((y) => y === x).length)
    return (
      <section className="panel" ref={topRef}>
        <PageHead eyebrow="Kérdéskártyák" title="A csomag végére értél" />
        <dl className="stat-strip three">
          <div>
            <dt>Tudtam</dt>
            <dd className="num ok">{g[2]}</dd>
          </div>
          <div>
            <dt>Részben</dt>
            <dd className="num warn">{g[1]}</dd>
          </div>
          <div>
            <dt>Nem tudtam</dt>
            <dd className="num bad">{g[0]}</dd>
          </div>
        </dl>
        <div className="end-actions">
          {g[0] + g[1] > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                start(session.deck.map((id, i) => ({ c: byId.get(id)!, g: session.graded[i] })).filter((x) => x.g < 2).map((x) => x.c))
              }
            >
              A nem tudottak újra <span className="num">({g[0] + g[1]})</span>
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => setSession(null)}>
            Új csomag
          </button>
        </div>
      </section>
    )
  }

  const stat = store.cards[current.id]
  const source =
    current.tetel !== undefined
      ? `${current.tetel}. tétel – ${tetelByNum(current.tetel)?.title ?? ''}`
      : current.topic
        ? (topicById(current.topic)?.title ?? '')
        : ''
  const ans = answer?.id === current.id ? answer.html : undefined

  return (
    <section className="panel run" ref={topRef}>
      <div className="run-header">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSession(null)}>
          <Icon name="arrowLeft" /> Beállítások
        </button>
        <div className="run-stats num">
          <span>
            {session.pos + 1} / {session.deck.length}
          </span>
          <span className="run-score">{scopeLabel(scope).split(' – ')[0]}</span>
        </div>
      </div>
      <div className="progress" aria-hidden>
        <div style={{ width: `${(session.pos / session.deck.length) * 100}%` }} />
      </div>

      <div className={`flashcard${session.revealed ? ' open' : ''}`}>
        <p className="q-meta">
          <span>{DECK_LABEL[current.deck]}</span>
          {source && (
            <>
              <span className="q-meta-sep" aria-hidden />
              <span>{source}</span>
            </>
          )}
          {stat && (
            <>
              <span className="q-meta-sep" aria-hidden />
              <span className={`last g${stat.grade}`}>legutóbb: {CARD_GRADE_LABEL[stat.grade].toLowerCase()}</span>
            </>
          )}
        </p>
        <Html className="q-text" html={current.q} />
        {session.revealed && (
          <div className="card-answer">{ans !== undefined ? <Html className="prose" html={ans} /> : <Loading />}</div>
        )}
      </div>

      <div className="sticky-actions">
        {!session.revealed ? (
          <button type="button" className="btn btn-primary btn-block" onClick={reveal} autoFocus>
            <Icon name="eye" /> Válasz megmutatása
          </button>
        ) : (
          <GradeButtons labels={CARD_GRADE_LABEL} onChange={grade} hotkeys />
        )}
      </div>
    </section>
  )
}

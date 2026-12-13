import { useMemo, useRef, useState } from 'react'
import { ConfirmDialog, PageHead, SectionLabel } from '../components/Controls'
import { Icon } from '../components/Icon'
import { TETELEK, weekByNum, WEEKS } from '../lib/content'
import { href } from '../lib/router'
import {
  exportData,
  GRADE_LABEL,
  importData,
  reset,
  useStore,
  type ResetScope,
} from '../lib/storage'
import { formatClock, formatDate, formatDay, pct } from '../lib/util'

const DAY = 86_400_000
const startOfDay = (ts: number) => {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function Results() {
  const store = useStore()
  const [confirm, setConfirm] = useState<ResetScope | null>(null)
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // feleletválasztós összesítés hetenként
  const weekRows = useMemo(() => {
    const m = new Map<number, { n: number; ok: number }>()
    for (const [, ok, w] of store.mcLog) {
      const r = m.get(w) ?? { n: 0, ok: 0 }
      r.n++
      r.ok += ok
      m.set(w, r)
    }
    const nums = WEEKS.length ? WEEKS.map((w) => w.num) : Array.from({ length: 12 }, (_, i) => i + 1)
    return nums.map((num) => ({ num, ...(m.get(num) ?? { n: 0, ok: 0 }) }))
  }, [store.mcLog])

  const totalMc = store.mcLog.length
  const okMc = store.mcLog.reduce((s, [, ok]) => s + ok, 0)
  const cardsSeen = Object.keys(store.cards).length
  const cardsKnown = Object.values(store.cards).filter((c) => c.grade === 2).length

  // napi aktivitás az elmúlt 14 napban (feleletválasztós + kártya)
  const days = useMemo(() => {
    const today = startOfDay(Date.now())
    const arr = Array.from({ length: 14 }, (_, i) => ({ day: today - (13 - i) * DAY, mc: 0, mcOk: 0, cards: 0 }))
    const idx = (ts: number) => Math.round((startOfDay(ts) - arr[0].day) / DAY)
    for (const [ts, ok] of store.mcLog) {
      const i = idx(ts)
      if (i >= 0 && i < 14) {
        arr[i].mc++
        arr[i].mcOk += ok
      }
    }
    for (const [ts] of store.cardLog) {
      const i = idx(ts)
      if (i >= 0 && i < 14) arr[i].cards++
    }
    return arr
  }, [store.mcLog, store.cardLog])

  const weakWeeks = weekRows
    .filter((r) => r.n >= 5)
    .sort((a, b) => a.ok / a.n - b.ok / b.n)
    .slice(0, 3)
    .filter((r) => r.ok / r.n < 0.8)

  const tGrades = TETELEK.map((t) => ({ t, st: store.tetel[t.num], exams: store.exams.filter((e) => e.tetel === t.num) }))
  const gradeCounts = [2, 1, 0].map((g) => tGrades.filter((x) => x.st?.grade === g).length)
  const ungraded = tGrades.filter((x) => x.st?.grade === undefined).length

  const doExport = () => {
    const blob = new Blob([exportData()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `pkk-szobeli-halado-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const doImport = async (f: File) => {
    const ok = importData(await f.text())
    setMsg(ok ? 'A mentés betöltve.' : 'Ez nem a gyakorló mentésfájlja.')
  }

  return (
    <section className="panel results">
      <PageHead
        eyebrow="Eredmények"
        title="Hol tartasz?"
        lead="Minden adat csak ebben a böngészőben van. Másik eszközre a mentésfájllal viheted át."
      />

      <dl className="stat-strip">
        <div>
          <dt>Megválaszolt kérdés</dt>
          <dd className="num">{totalMc}</dd>
        </div>
        <div>
          <dt>Pontosság</dt>
          <dd className="num">{totalMc ? `${pct(okMc, totalMc)}%` : '–'}</dd>
        </div>
        <div>
          <dt>Átnézett kártya</dt>
          <dd className="num">{cardsSeen}</dd>
        </div>
        <div>
          <dt>Szimulált felelés</dt>
          <dd className="num">{store.exams.length}</dd>
        </div>
      </dl>

      <SectionLabel>Tételek</SectionLabel>
      <div className="card-block">
        <div className="stack-bar tall" role="img" aria-label={`megy ${gradeCounts[0]}, bizonytalan ${gradeCounts[1]}, nem megy ${gradeCounts[2]}, nem értékelt ${ungraded}`}>
          {gradeCounts[0] > 0 && <span className="g2" style={{ flex: gradeCounts[0] }} />}
          {gradeCounts[1] > 0 && <span className="g1" style={{ flex: gradeCounts[1] }} />}
          {gradeCounts[2] > 0 && <span className="g0" style={{ flex: gradeCounts[2] }} />}
          {ungraded > 0 && <span className="gn" style={{ flex: ungraded }} />}
        </div>
        <p className="hp-legend num">
          <span className="lg g2">megy {gradeCounts[0]}</span>
          <span className="lg g1">bizonytalan {gradeCounts[1]}</span>
          <span className="lg g0">nem megy {gradeCounts[2]}</span>
          <span className="lg gn">nem értékelt {ungraded}</span>
        </p>
        <ol className="tetel-grid">
          {tGrades.map(({ t, st, exams }) => {
            const last = exams[exams.length - 1]
            return (
              <li key={t.num}>
                <a href={href(`tetel/${t.num}`)} className={`tg-row g${st?.grade ?? 'n'}`}>
                  <span className="num tg-num">{t.num}.</span>
                  <span className="tg-title">{t.title}</span>
                  <span className="tg-state">
                    {st?.grade === undefined ? 'nem értékelt' : GRADE_LABEL[st.grade].toLowerCase()}
                    {last && (
                      <span className="num muted">
                        {' '}
                        · vázlat {pct(last.covered, last.outline)}%
                      </span>
                    )}
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
      </div>

      <SectionLabel>Feleletválasztós kérdések hetenként</SectionLabel>
      <div className="card-block">
        {totalMc === 0 ? (
          <p className="empty">Még nincs megválaszolt kérdés.</p>
        ) : (
          <ul className="hbars" aria-label="Pontosság hetenként">
            {weekRows.map((r) => {
              const p = pct(r.ok, r.n)
              const w = weekByNum(r.num)
              return (
                <li key={r.num} title={r.n ? `${r.num}. hét: ${r.ok}/${r.n} helyes (${p}%)` : `${r.num}. hét: még nincs válasz`}>
                  <a href={href(`gyakorlas?het=${r.num}`)}>
                    <span className="hb-label">
                      <span className="num">{r.num}.</span> {w?.title ?? 'hét'}
                    </span>
                    <span className="hb-track">
                      {r.n > 0 && <span className="hb-fill" style={{ width: `${Math.max(p, 1.5)}%` }} />}
                    </span>
                    <span className="hb-value num">{r.n ? `${p}%` : '–'}</span>
                    <span className="hb-n num">{r.n ? `${r.n} db` : ''}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        )}
        {weakWeeks.length > 0 && (
          <div className="weak">
            <p>Érdemes ismételni:</p>
            {weakWeeks.map((r) => (
              <a key={r.num} className="btn btn-secondary btn-sm" href={href(`gyakorlas?het=${r.num}`)}>
                {r.num}. hét · {pct(r.ok, r.n)}% <Icon name="arrowRight" size={14} />
              </a>
            ))}
          </div>
        )}
      </div>

      <SectionLabel>Aktivitás az elmúlt 14 napban</SectionLabel>
      <div className="card-block">
        <DayChart days={days} />
      </div>

      {store.exams.length > 0 && (
        <>
          <SectionLabel>Szimulált felelések</SectionLabel>
          <div className="card-block">
            <div className="scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Időpont</th>
                    <th>Tétel</th>
                    <th className="r">Felelés</th>
                    <th className="r">Vázlat</th>
                    <th className="r">Kérdések</th>
                    <th>Értékelés</th>
                  </tr>
                </thead>
                <tbody>
                  {store.exams
                    .slice()
                    .reverse()
                    .map((e) => (
                      <tr key={e.id}>
                        <td className="num">{formatDate(e.ts)}</td>
                        <td>
                          <a href={href(`tetel/${e.tetel}`)}>
                            {e.tetel}. {TETELEK.find((t) => t.num === e.tetel)?.title}
                          </a>
                        </td>
                        <td className="r num">{formatClock(e.talkSec)}</td>
                        <td className="r num">
                          {e.covered}/{e.outline}
                        </td>
                        <td className="r num">
                          {e.followups.filter((f) => f.grade === 2).length}/{e.followups.length}
                        </td>
                        <td>
                          <span className={`tr-grade g${e.grade}`}>{GRADE_LABEL[e.grade].toLowerCase()}</span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <SectionLabel>Adatok</SectionLabel>
      <div className="card-block data-actions">
        <p className="muted">
          Kártyák: {cardsKnown} tudott a {cardsSeen} átnézettből. A mentésfájllal a haladás átvihető másik böngészőbe.
        </p>
        <div className="end-actions">
          <button type="button" className="btn btn-secondary" onClick={doExport}>
            <Icon name="download" size={16} /> Mentés fájlba
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={16} /> Betöltés fájlból
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) doImport(f)
              e.target.value = ''
            }}
          />
        </div>
        {msg && <p className="saved">{msg}</p>}
        <div className="end-actions danger-zone">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm('mc')}>
            <Icon name="trash" size={15} /> Kérdésstatisztika törlése
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm('cards')}>
            <Icon name="trash" size={15} /> Kártyák törlése
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm('exams')}>
            <Icon name="trash" size={15} /> Felelések törlése
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm('all')}>
            <Icon name="trash" size={15} /> Minden adat törlése
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title="Biztosan törlöd?"
        body={
          <p>
            {confirm === 'all'
              ? 'Minden haladási adat törlődik: kérdések, kártyák, tételértékelések, felelések, olvasottság.'
              : confirm === 'mc'
                ? 'A feleletválasztós kérdések statisztikája és naplója törlődik.'
                : confirm === 'cards'
                  ? 'A kártyák értékelése törlődik.'
                  : 'A szimulált felelések és a vázlatjegyzetek törlődnek.'}{' '}
            Ez nem vonható vissza, hacsak nincs mentésfájlod.
          </p>
        }
        confirmLabel="Törlés"
        onConfirm={() => {
          if (confirm) reset(confirm)
          setConfirm(null)
        }}
        onCancel={() => setConfirm(null)}
      />
    </section>
  )
}

/** oszlopdiagram: napi megválaszolt kérdések + átnézett kártyák (egy sorozat, egy tengely) */
function DayChart({ days }: { days: { day: number; mc: number; mcOk: number; cards: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const totals = days.map((d) => d.mc + d.cards)
  const max = Math.max(...totals)
  if (max === 0) return <p className="empty">Az elmúlt két hétben még nem gyakoroltál.</p>
  const W = 640
  const H = 180
  const padL = 32
  const padB = 22
  const padT = 14
  const bw = (W - padL) / days.length
  const scaleMax = Math.max(5, Math.ceil(max / 5) * 5)
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / scaleMax)
  const ticks = [0, scaleMax / 2, scaleMax]
  const maxIdx = totals.indexOf(max)
  const h = hover !== null ? days[hover] : null

  return (
    <div className="day-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Napi gyakorlás az elmúlt 14 napban" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
            <text x={padL - 6} y={y(t) + 4} className="tick" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const v = totals[i]
          const x = padL + i * bw + 3
          const w = bw - 6
          const top = y(v)
          const hgt = y(0) - top
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}>
              <rect x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} className="hit" />
              {v > 0 && (
                <path
                  className={`bar${hover === i ? ' on' : ''}`}
                  d={`M${x},${y(0)} V${top + Math.min(4, hgt)} Q${x},${top} ${x + Math.min(4, w / 2)},${top} H${x + w - Math.min(4, w / 2)} Q${x + w},${top} ${x + w},${top + Math.min(4, hgt)} V${y(0)} Z`}
                />
              )}
              {i === maxIdx && v > 0 && hover === null && (
                <text x={x + w / 2} y={top - 4} className="val" textAnchor="middle">
                  {v}
                </text>
              )}
              {(i % 2 === 1 || days.length <= 7) && (
                <text x={x + w / 2} y={H - 6} className="tick" textAnchor="middle">
                  {new Date(d.day).getDate()}.
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <p className="chart-tip num" aria-live="polite">
        {h
          ? `${formatDay(h.day)}: ${h.mc} kérdés${h.mc ? ` (${pct(h.mcOk, h.mc)}% helyes)` : ''}, ${h.cards} kártya`
          : 'Napi összes: megválaszolt kérdések és átnézett kártyák. Vidd fölé az egeret a részletekért.'}
      </p>
    </div>
  )
}

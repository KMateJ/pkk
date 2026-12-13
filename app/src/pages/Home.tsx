import { Icon, type IconName } from '../components/Icon'
import { META, TETELEK, WEEKS } from '../lib/content'
import { href } from '../lib/router'
import { useStore } from '../lib/storage'
import { pad2 } from '../lib/util'

const MENU: { to: string; icon: IconName; title: string; desc: string }[] = [
  {
    to: 'anyag',
    icon: 'book',
    title: 'Tananyag',
    desc: 'A 12 hét anyaga: definíciók, levezetések, ábrák, szemináriumi példák.',
  },
  {
    to: 'tetel',
    icon: 'tetel',
    title: 'Tételek',
    desc: 'A 14 szóbeli tétel kidolgozva: vázlat, elmélet, feladatok, kiegészítő kérdések.',
  },
  {
    to: 'gyakorlas',
    icon: 'practice',
    title: 'Gyakorlás',
    desc: 'Feleletválasztós kérdések azonnali magyarázattal, és kérdéskártyák önellenőrzéssel.',
  },
  {
    to: 'vizsga',
    icon: 'exam',
    title: 'Vizsgaszimuláció',
    desc: 'Tételhúzás, felkészülési idő, felelés a mintavázlat alapján, kiegészítő kérdések.',
  },
  {
    to: 'eredmenyek',
    icon: 'results',
    title: 'Eredmények',
    desc: 'Hol tartasz tételenként és hetenként, és mit érdemes még átnézni.',
  },
]

export function Home() {
  const store = useStore()
  const graded = TETELEK.map((t) => store.tetel[t.num]?.grade)
  const counts = [0, 1, 2].map((g) => graded.filter((x) => x === g).length)
  const ungraded = graded.filter((x) => x === undefined).length
  const readCount = WEEKS.filter((w) => store.read[w.id]).length
  const nextWeek = WEEKS.find((w) => !store.read[w.id])

  return (
    <section className="panel home">
      <header className="page-head">
        <p className="eyebrow">Pénzügyi kockázatok kezelése · 2026 ősz</p>
        <h1>Szóbeli vizsgafelkészítő</h1>
        <p className="lead">
          A félév tananyaga hetekre bontva, a 14 tétel kidolgozva, gyakorlókérdések és vizsgaszimuláció egy helyen.
        </p>
      </header>

      <dl className="stat-strip">
        <div>
          <dt>Hét</dt>
          <dd className="num">{WEEKS.length || 12}</dd>
        </div>
        <div>
          <dt>Tétel</dt>
          <dd className="num">{TETELEK.length}</dd>
        </div>
        <div>
          <dt>Kérdés</dt>
          <dd className="num">{META.counts.mc}</dd>
        </div>
        <div>
          <dt>Kártya</dt>
          <dd className="num">{META.counts.cards}</dd>
        </div>
      </dl>

      <div className="exam-facts">
        <p className="ef-title">A szóbeli</p>
        <p>
          Egy véletlenszerűen húzott tétel teljes bemutatása (feltételezések, mögöttes elmélet), majd további, a húzott
          tételhez nem feltétlenül kapcsolódó kérdések és feladatok. A szóbeli a félév anyagának módszertani részét fedi
          le.
        </p>
        <p className="ef-points">
          <span>
            Maximum <strong className="num">40</strong> pont
          </span>
          <span>
            Teljesítés <strong className="num">≥ 20</strong> pont
          </span>
        </p>
      </div>

      <nav className="menu" aria-label="Részek">
        {MENU.map((m, i) => (
          <a key={m.to} href={href(m.to)} className="menu-row">
            <span className="menu-num num">{pad2(i + 1)}</span>
            <span className="menu-icon" aria-hidden>
              <Icon name={m.icon} size={20} />
            </span>
            <span className="menu-text">
              <strong>{m.title}</strong>
              <span>{m.desc}</span>
            </span>
            <Icon name="arrowRight" className="menu-arrow" />
          </a>
        ))}
      </nav>

      <div className="home-progress">
        <div className="hp-block">
          <p className="hp-title">
            Tételek önértékelése
            <a href={href('tetel')}>Megnyitás</a>
          </p>
          <div className="stack-bar" aria-hidden>
            {counts[2] > 0 && <span className="g2" style={{ flex: counts[2] }} />}
            {counts[1] > 0 && <span className="g1" style={{ flex: counts[1] }} />}
            {counts[0] > 0 && <span className="g0" style={{ flex: counts[0] }} />}
            {ungraded > 0 && <span className="gn" style={{ flex: ungraded }} />}
          </div>
          <p className="hp-legend num">
            <span className="lg g2">megy {counts[2]}</span>
            <span className="lg g1">bizonytalan {counts[1]}</span>
            <span className="lg g0">nem megy {counts[0]}</span>
            <span className="lg gn">nem értékelt {ungraded}</span>
          </p>
        </div>
        <div className="hp-block">
          <p className="hp-title">
            Elolvasott hetek
            <span className="num">
              {readCount} / {WEEKS.length || 12}
            </span>
          </p>
          <div className="week-dots" aria-hidden>
            {WEEKS.map((w) => (
              <span key={w.id} className={store.read[w.id] ? 'on' : ''} />
            ))}
          </div>
          {nextWeek && (
            <a className="btn btn-ghost btn-sm hp-next" href={href(`anyag/${nextWeek.num}`)}>
              Következő: {nextWeek.num}. hét – {nextWeek.title}
              <Icon name="arrowRight" size={16} />
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

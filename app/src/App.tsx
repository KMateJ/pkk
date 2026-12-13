import { useEffect, useRef } from 'react'
import { Icon, type IconName } from './components/Icon'
import { href, useRoute } from './lib/router'
import { Exam } from './pages/Exam'
import { Home } from './pages/Home'
import { Material } from './pages/Material'
import { Practice } from './pages/Practice'
import { Results } from './pages/Results'
import { Tetelek } from './pages/Tetelek'

type Tab = 'anyag' | 'tetel' | 'gyakorlas' | 'vizsga' | 'eredmenyek'

const TABS: { id: Tab; label: string; short: string; icon: IconName }[] = [
  { id: 'anyag', label: 'Tananyag', short: 'Tananyag', icon: 'book' },
  { id: 'tetel', label: 'Tételek', short: 'Tételek', icon: 'tetel' },
  { id: 'gyakorlas', label: 'Gyakorlás', short: 'Gyakorlás', icon: 'practice' },
  { id: 'vizsga', label: 'Vizsgaszimuláció', short: 'Vizsga', icon: 'exam' },
  { id: 'eredmenyek', label: 'Eredmények', short: 'Eredmények', icon: 'results' },
]

export default function App() {
  const route = useRoute()
  const tab = (route.path[0] ?? '') as Tab | ''
  const pathKey = route.path.slice(0, 2).join('/')
  const first = useRef(true)

  // új oldalra lépéskor a lap tetejére ugrunk (a szakaszhivatkozást a hét oldala kezeli)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!route.path[2]) window.scrollTo({ top: 0 })
  }, [pathKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = TABS.find((x) => x.id === tab)
    document.title = t ? `${t.label} · PKK szóbeli` : 'PKK szóbeli gyakorló'
  }, [tab])

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => {
        e.preventDefault()
        document.getElementById('main')?.focus()
      }}>
        Ugrás a tartalomra
      </a>
      <header className="topbar">
        <a className="brand" href={href('')} aria-label="Kezdőlap">
          <span className="brand-mark" aria-hidden>
            <svg viewBox="0 0 24 24" width="22" height="22">
              <rect x="1" y="1" width="22" height="22" rx="5" fill="var(--accent)" />
              <path
                d="M5.5 17.5h13M7 15l3.2-4 3 2.4L18 7.5"
                fill="none"
                stroke="var(--accent-ink)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-name">Pénzügyi kockázatok</span>
          <span className="brand-sub">szóbeli</span>
        </a>
        <nav className="tabs-top" aria-label="Fő navigáció">
          {TABS.map((t) => (
            <a key={t.id} href={href(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      </header>

      <main className="content" id="main" tabIndex={-1}>
        {/* A gyakorlást és a vizsgát nem szereljük le, így fülváltáskor sem vész el a félbehagyott menet. */}
        <div hidden={tab !== 'gyakorlas'}>
          <Practice active={tab === 'gyakorlas'} route={route} />
        </div>
        <div hidden={tab !== 'vizsga'}>
          <Exam active={tab === 'vizsga'} route={route} />
        </div>
        {tab === '' && <Home />}
        {tab === 'anyag' && <Material route={route} />}
        {tab === 'tetel' && <Tetelek route={route} />}
        {tab === 'eredmenyek' && <Results />}
        {!['', ...TABS.map((t) => t.id)].includes(tab) && <Home />}
      </main>

      <nav className="tabs-bottom" aria-label="Fő navigáció">
        {TABS.map((t) => (
          <a key={t.id} href={href(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
            <Icon name={t.icon} size={21} />
            <span>{t.short}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}

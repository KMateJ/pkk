import { useDeferredValue, useMemo, useState } from 'react'
import { loadSearch, useLoad, type SearchEntry } from '../lib/content'
import { href } from '../lib/router'
import { fold } from '../lib/util'
import { Icon } from './Icon'

interface Hit {
  e: SearchEntry
  score: number
  snippet: { before: string; match: string; after: string }
}

const MAX = 40

/** teljes szöveges keresés a heti tananyagban és a tételekben */
export function Search() {
  const [q, setQ] = useState('')
  const [armed, setArmed] = useState(false)
  const data = useLoad(armed ? 'search' : 'search:off', () => (armed ? loadSearch() : Promise.resolve([] as SearchEntry[])))
  const dq = useDeferredValue(q)

  const index = useMemo(() => (data ?? []).map((e) => ({ e, ft: fold(e.t), fx: fold(e.x) })), [data])

  const hits = useMemo<Hit[]>(() => {
    const words = fold(dq).split(/\s+/).filter((w) => w.length >= 2)
    if (!words.length) return []
    const out: Hit[] = []
    for (const { e, ft, fx } of index) {
      let score = 0
      let ok = true
      for (const w of words) {
        const inT = ft.includes(w)
        const inX = fx.includes(w)
        if (!inT && !inX) {
          ok = false
          break
        }
        score += (inT ? 10 : 0) + (inX ? Math.min(5, fx.split(w).length - 1) : 0)
      }
      if (!ok) continue
      const pos = fx.indexOf(words[0])
      const at = pos >= 0 ? pos : 0
      const len = pos >= 0 ? words[0].length : 0
      // a folded szöveg hossza egyezik az eredetivel (NFD + jelek törlése karakterenként egy betű)
      const start = Math.max(0, at - 70)
      out.push({
        e,
        score,
        snippet: {
          before: (start > 0 ? '…' : '') + e.x.slice(start, at),
          match: e.x.slice(at, at + len),
          after: e.x.slice(at + len, at + len + 110) + '…',
        },
      })
    }
    return out.sort((a, b) => b.score - a.score).slice(0, MAX)
  }, [dq, index])

  return (
    <div className="search">
      <label className="search-box">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={q}
          placeholder="Keresés a tananyagban és a tételekben (pl. Kupiec, duration, CVA)"
          onFocus={() => setArmed(true)}
          onChange={(e) => {
            setArmed(true)
            setQ(e.target.value)
          }}
          aria-label="Keresés a tananyagban"
        />
      </label>
      {dq.trim().length >= 2 && (
        <div className="search-results" aria-live="polite">
          {!data && <p className="muted">Betöltés…</p>}
          {data && hits.length === 0 && <p className="muted">Nincs találat.</p>}
          {hits.length > 0 && (
            <p className="search-count num">
              {hits.length === MAX ? `${MAX}+` : hits.length} találat
            </p>
          )}
          <ul>
            {hits.map((h) => (
              <li key={h.e.ref}>
                <a href={href(h.e.k === 'w' ? `anyag/${h.e.n}/${h.e.ref}` : `tetel/${h.e.n}/${h.e.ref}`)}>
                  <span className="sr-title">{h.e.t}</span>
                  <span className="sr-snippet">
                    {h.snippet.before}
                    <mark>{h.snippet.match}</mark>
                    {h.snippet.after}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

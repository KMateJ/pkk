import { useSyncExternalStore } from 'react'

/** Hash-alapú útvonalak (#/anyag/3, #/tetel/5, #/gyakorlas?het=3), hogy a GitHub Pages-en is működjenek. */
export interface Route {
  path: string[]
  query: URLSearchParams
  raw: string
}

function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [p, q = ''] = raw.split('?')
  return {
    path: p.split('/').filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(q),
    raw,
  }
}

let current = parseHash(window.location.hash)
const listeners = new Set<() => void>()

window.addEventListener('hashchange', () => {
  current = parseHash(window.location.hash)
  listeners.forEach((l) => l())
})

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

export function href(path: string): string {
  return `#/${path.replace(/^\/+/, '')}`
}

export function navigate(path: string) {
  const h = href(path)
  if (window.location.hash === h) return
  window.location.hash = h
}

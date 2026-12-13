import { useEffect, useState } from 'react'
import metaJson from '../generated/meta.json'

// ---------- típusok (a scripts/build-content.mjs kimenete) ----------

export type ItemKind = 'outline' | 'theory' | 'task' | 'followup'

export interface WeekMeta {
  num: number
  id: string
  date: string
  title: string
  lecture: string
  seminar: string
  /** HTML (KaTeX előrenderelve) */
  lead: string
  sections: { id: string; title: string }[]
  pdf: string | null
  tetelek: number[]
}

export interface WeekBody {
  id: string
  sections: { id: string; title: string; html: string }[]
  src: string
}

export interface TetelItemMeta {
  id: string
  title: string
  kind: ItemKind
}

export interface TetelMeta {
  num: number
  id: string
  title: string
  fullTitle: string
  /** a tételsor hivatalos szövege */
  official: string
  weeksLabel: string
  weeks: number[]
  items: TetelItemMeta[]
}

export interface TetelBody {
  id: string
  items: { id: string; html: string }[]
}

export interface TopicMeta {
  id: string
  title: string
  weeks: number[]
  count: number
}

export interface MCQ {
  id: string
  week: number
  tetel: number[]
  difficulty: 1 | 2 | 3
  q: string
  options: string[]
  correct: number
  expl: string
}

export type Deck = 'kieg' | 'def' | 'tetel' | 'feladat'

export interface Card {
  id: string
  deck: Deck
  tetel?: number
  topic?: string
  weeks: number[]
  q: string
  /** válasz HTML – vagy hivatkozás a tétel egy elemére (ref) */
  a?: string
  ref?: string
}

interface Meta {
  weeks: WeekMeta[]
  tetelek: TetelMeta[]
  topics: TopicMeta[]
  counts: { mc: number; cards: number }
  mcByWeek: Record<string, number>
}

export const META = metaJson as unknown as Meta
export const WEEKS = META.weeks
export const TETELEK = META.tetelek
export const TOPICS = META.topics

export const weekByNum = (n: number) => WEEKS.find((w) => w.num === n)
export const tetelByNum = (n: number) => TETELEK.find((t) => t.num === n)
export const topicById = (id: string) => TOPICS.find((t) => t.id === id)

export const KIND_LABEL: Record<ItemKind, string> = {
  outline: 'Vázlat',
  theory: 'Elmélet',
  task: 'Feladat',
  followup: 'Kiegészítő kérdések',
}

export const DECK_LABEL: Record<Deck, string> = {
  kieg: 'Kiegészítő kérdések',
  def: 'Definíciók, fogalmak',
  tetel: 'Tételrészek, levezetések',
  feladat: 'Kidolgozott feladatok',
}

export const DECK_DESC: Record<Deck, string> = {
  kieg: 'Rövid kérdések, amiket a vizsgáztató a tétel után feltehet.',
  def: 'Definíciók, képletek, összehasonlítások témakörönként.',
  tetel: 'A tételek elméleti részei: mondd el, aztán vesd össze.',
  feladat: 'Szemináriumi típusfeladatok levezetéssel.',
}

// ---------- lusta betöltés ----------

const weekLoaders = import.meta.glob<WeekBody>('../generated/het/*.json', { import: 'default' })
const tetelLoaders = import.meta.glob<TetelBody>('../generated/tetel/*.json', { import: 'default' })

const cache = new Map<string, unknown>()
const pending = new Map<string, Promise<unknown>>()

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (cache.has(key)) return Promise.resolve(cache.get(key) as T)
  let p = pending.get(key) as Promise<T> | undefined
  if (!p) {
    p = load().then((v) => {
      cache.set(key, v)
      pending.delete(key)
      return v
    })
    pending.set(key, p)
  }
  return p
}

export const loadWeek = (id: string) => {
  const l = weekLoaders[`../generated/het/${id}.json`]
  return l ? cached(`w:${id}`, l) : Promise.resolve(null)
}

export const loadTetel = (id: string) => {
  const l = tetelLoaders[`../generated/tetel/${id}.json`]
  return l ? cached(`t:${id}`, l) : Promise.resolve(null)
}

export const loadMC = () => cached('mc', () => import('../generated/mc.json').then((m) => m.default as unknown as MCQ[]))

export const loadCards = () =>
  cached('cards', () => import('../generated/cards.json').then((m) => m.default as unknown as Card[]))

/** a tétel egy elemének HTML-je (kártyák „ref” válaszához) */
export async function loadItemHtml(ref: string): Promise<string> {
  const tid = ref.split('-')[0]
  const body = await loadTetel(tid)
  return body?.items.find((i) => i.id === ref)?.html ?? ''
}

/** aszinkron betöltés React-hez; a key változásakor újratölt */
export function useLoad<T>(key: string, load: () => Promise<T>): T | undefined {
  const [state, setState] = useState<{ key: string; value: T } | undefined>(() =>
    cache.has(key) ? { key, value: cache.get(key) as T } : undefined,
  )
  useEffect(() => {
    let alive = true
    load().then((value) => {
      if (alive) setState({ key, value })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state?.key === key ? state.value : undefined
}

/** kereshető szövegrészek: k = 'w' (hét szakasza) | 't' (tétel eleme) */
export interface SearchEntry {
  k: 'w' | 't'
  n: number
  ref: string
  t: string
  x: string
}

export const loadSearch = () =>
  cached('search', () => import('../generated/search.json').then((m) => m.default as unknown as SearchEntry[]))

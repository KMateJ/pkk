import { useSyncExternalStore } from 'react'

/**
 * Minden haladási adat a böngésző localStorage-ában marad.
 * Előtaggal, mert a kmatej.github.io domain több projekt között közös.
 */
const PREFIX = 'pkk-szobeli:'
const VERSION = 'v1'

/** önértékelés: 0 = nem megy, 1 = bizonytalan, 2 = megy */
export type Grade = 0 | 1 | 2

export const GRADE_LABEL: Record<Grade, string> = { 0: 'Nem megy', 1: 'Bizonytalan', 2: 'Megy' }
export const CARD_GRADE_LABEL: Record<Grade, string> = { 0: 'Nem tudtam', 1: 'Részben', 2: 'Tudtam' }

export interface McStat {
  seen: number
  ok: number
  /** a legutóbbi válasz helyes volt-e */
  last: boolean
}

export interface CardStat {
  seen: number
  grade: Grade
  ts: number
}

export interface TetelState {
  grade?: Grade
  ts?: number
}

export interface ExamRecord {
  id: string
  ts: number
  tetel: number
  prepSec: number
  talkSec: number
  /** a mintavázlat pontjai közül hányat mondott el */
  covered: number
  outline: number
  followups: { id: string; grade: Grade }[]
  grade: Grade
}

interface State {
  mc: Record<string, McStat>
  /** [időbélyeg, helyes 1/0, hét] */
  mcLog: [number, 0 | 1, number][]
  cards: Record<string, CardStat>
  /** [időbélyeg, értékelés] */
  cardLog: [number, Grade][]
  tetel: Record<string, TetelState>
  /** elolvasottnak jelölt hetek: hét azonosító → időbélyeg */
  read: Record<string, number>
  exams: ExamRecord[]
  /** a vizsgaszimuláció jegyzetei tételenként */
  notes: Record<string, string>
}

type Key = keyof State

const EMPTY: State = { mc: {}, mcLog: [], cards: {}, cardLog: [], tetel: {}, read: {}, exams: [], notes: {} }
const KEYS = Object.keys(EMPTY) as Key[]
const storageKey = (k: Key) => `${PREFIX}${k}:${VERSION}`

function readKey<K extends Key>(k: K): State[K] {
  try {
    const raw = localStorage.getItem(storageKey(k))
    if (!raw) return EMPTY[k]
    const v = JSON.parse(raw)
    const wantArray = Array.isArray(EMPTY[k])
    if (wantArray !== Array.isArray(v) || typeof v !== 'object' || v === null) return EMPTY[k]
    return v as State[K]
  } catch {
    return EMPTY[k]
  }
}

function writeKey(k: Key) {
  try {
    localStorage.setItem(storageKey(k), JSON.stringify(state[k]))
  } catch {
    /* tele a tárhely vagy privát mód – csendben kihagyjuk */
  }
}

let state: State = Object.fromEntries(KEYS.map((k) => [k, readKey(k)])) as unknown as State
const listeners = new Set<() => void>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  ;(Object.keys(patch) as Key[]).forEach(writeKey)
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    const k = KEYS.find((key) => storageKey(key) === e.key)
    if (k) {
      state = { ...state, [k]: readKey(k) }
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state)
}

export const getState = () => state

// ---------- műveletek ----------

export function recordMc(qid: string, week: number, ok: boolean) {
  const prev = state.mc[qid] ?? { seen: 0, ok: 0, last: false }
  set({
    mc: { ...state.mc, [qid]: { seen: prev.seen + 1, ok: prev.ok + (ok ? 1 : 0), last: ok } },
    mcLog: [...state.mcLog, [Date.now(), ok ? 1 : 0, week]],
  })
}

export function recordCard(cid: string, grade: Grade) {
  const prev = state.cards[cid]
  set({
    cards: { ...state.cards, [cid]: { seen: (prev?.seen ?? 0) + 1, grade, ts: Date.now() } },
    cardLog: [...state.cardLog, [Date.now(), grade]],
  })
}

export function setTetelGrade(num: number, grade: Grade | undefined) {
  const t = { ...state.tetel }
  if (grade === undefined) delete t[num]
  else t[num] = { grade, ts: Date.now() }
  set({ tetel: t })
}

export function setRead(weekId: string, read: boolean) {
  const r = { ...state.read }
  if (read) r[weekId] = Date.now()
  else delete r[weekId]
  set({ read: r })
}

export function saveExam(rec: ExamRecord) {
  set({ exams: [...state.exams, rec], tetel: { ...state.tetel, [rec.tetel]: { grade: rec.grade, ts: rec.ts } } })
}

export function deleteExam(id: string) {
  set({ exams: state.exams.filter((e) => e.id !== id) })
}

export function setNote(num: number, text: string) {
  set({ notes: { ...state.notes, [num]: text } })
}

export type ResetScope = 'mc' | 'cards' | 'tetel' | 'exams' | 'all'

export function reset(scope: ResetScope) {
  const patch: Partial<State> = {}
  if (scope === 'mc' || scope === 'all') Object.assign(patch, { mc: {}, mcLog: [] })
  if (scope === 'cards' || scope === 'all') Object.assign(patch, { cards: {}, cardLog: [] })
  if (scope === 'tetel' || scope === 'all') Object.assign(patch, { tetel: {} })
  if (scope === 'exams' || scope === 'all') Object.assign(patch, { exams: [], notes: {} })
  if (scope === 'all') Object.assign(patch, { read: {} })
  set(patch)
}

/** teljes mentés JSON-ként (másik eszközre átvitelhez) */
export function exportData(): string {
  return JSON.stringify({ app: 'pkk-szobeli', version: VERSION, data: state }, null, 1)
}

export function importData(text: string): boolean {
  try {
    const parsed = JSON.parse(text)
    if (parsed?.app !== 'pkk-szobeli' || typeof parsed.data !== 'object') return false
    const patch: Partial<State> = {}
    for (const k of KEYS) {
      const v = parsed.data[k]
      if (v !== undefined && Array.isArray(v) === Array.isArray(EMPTY[k])) (patch as Record<string, unknown>)[k] = v
    }
    set(patch)
    return true
  } catch {
    return false
  }
}

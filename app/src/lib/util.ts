export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 0..n-1 véletlen sorrendben – a válaszlehetőségek keveréséhez */
export function shuffledIndexes(n: number): number[] {
  return shuffle(Array.from({ length: n }, (_, i) => i))
}

export function pick<T>(arr: readonly T[]): T | undefined {
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined
}

export function pct(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100)
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

export function formatDate(ts: number | string): string {
  return new Date(ts).toLocaleString('hu-HU', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDay(ts: number): string {
  return new Date(ts).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })
}

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export const pad2 = (n: number) => String(n).padStart(2, '0')

/** ékezet- és kisbetű-független kereséshez */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

export function plainText(html: string): string {
  const d = document.createElement('div')
  d.innerHTML = html
  return (d.textContent ?? '').replace(/\s+/g, ' ').trim()
}

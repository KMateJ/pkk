// A content/ mappa HTML- és JSON-forrásaiból előállítja az alkalmazás adatfájljait (src/generated/),
// a képleteket KaTeX-szel előre lerenderelve, és a heti PDF-eket a public/pdf/ mappába másolja.
//   node scripts/build-content.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import katex from 'katex'
import { parse } from 'node-html-parser'

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const CONTENT = path.join(ROOT, 'content')
const OUT = path.join(ROOT, 'src', 'generated')
const PDF_SRC = path.join(ROOT, '..', 'summaries')
const PDF_OUT = path.join(ROOT, 'public', 'pdf')

const problems = []

// ---------- segédfüggvények ----------

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

/** \( \) és \[ \] képletek → KaTeX HTML */
function math(html, where) {
  return html.replace(/\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g, (_m, disp, inl) => {
    const tex = unescape(disp !== undefined ? disp : inl).trim()
    const opts = { displayMode: disp !== undefined, strict: 'ignore', output: 'html' }
    try {
      return katex.renderToString(tex, { ...opts, throwOnError: true })
    } catch (e) {
      problems.push(`${where}: KaTeX: ${e.message.slice(0, 120)}`)
      return katex.renderToString(tex, { ...opts, throwOnError: false })
    }
  })
}

/** kereséshez: HTML → sima szöveg, a képletek nélkül */
const searchText = (html) =>
  unescape(
    html
      .replace(/\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)/g, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim()

const search = []

const tidy = (s) => s.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim()
const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

/** „1–2., 10. hét (+4.)” → [1, 2, 4, 10] */
function weeksOf(label = '') {
  const out = new Set()
  for (const m of label.matchAll(/(\d+)\s*[–-]\s*(\d+)|(\d+)/g)) {
    if (m[1]) for (let i = +m[1]; i <= +m[2]; i++) out.add(i)
    else out.add(+m[3])
  }
  return [...out].sort((a, b) => a - b)
}

function listFiles(dir, re) {
  const full = path.join(CONTENT, dir)
  if (!fs.existsSync(full)) return []
  return fs
    .readdirSync(full)
    .filter((f) => re.test(f))
    .sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0])
    .map((f) => path.join(full, f))
}

const read = (f) => fs.readFileSync(f, 'utf8')

function writeJson(rel, data) {
  const f = path.join(OUT, rel)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify(data))
}

// ---------- szóbeli tételek ----------

function kindOf(title, i) {
  if (i === 0 && /vázlat/i.test(title)) return 'outline'
  if (/^Feladat/i.test(title)) return 'task'
  if (/kiegészítő kérdések/i.test(title)) return 'followup'
  return 'theory'
}

const tetelek = []
const cards = []

for (const file of listFiles('tetelek', /^s\d+\.html$/)) {
  const sec = parse(read(file)).querySelector('section')
  const id = sec.id
  const num = +id.slice(1)
  const where = path.basename(file)
  const h2 = sec.querySelector('h2')?.innerHTML ?? ''
  const fullTitle = h2.replace(/^\s*\d+\.\s*tétel:\s*/i, '').trim()
  const official = math(sec.querySelector('p.lead')?.innerHTML ?? '', where)
  const items = []
  const bodies = []
  sec.querySelectorAll('details.q').forEach((d, i) => {
    const rawTitle = d.querySelector('summary').innerHTML.trim()
    const kind = kindOf(stripTags(rawTitle), i)
    const body = d.querySelector('div.a')
    const itemId = `${id}-${i + 1}`
    items.push({ id: itemId, title: math(rawTitle, where), kind })
    search.push({ k: 't', n: num, ref: itemId, t: `${num}. tétel · ${searchText(rawTitle)}`, x: searchText(body.innerHTML) })
    bodies.push({ id: itemId, html: math(tidy(body.innerHTML), where) })

    if (kind === 'followup') {
      body.querySelectorAll('li').forEach((li, k) => {
        const m = li.innerHTML.match(/^\s*<strong>([\s\S]*?)<\/strong>\s*([\s\S]*)$/)
        if (!m) {
          problems.push(`${where}: kiegészítő kérdés formátuma (${k + 1})`)
          return
        }
        cards.push({
          id: `${id}-k${k + 1}`,
          deck: 'kieg',
          tetel: num,
          weeks: weeksOf(sec.getAttribute('data-weeks')),
          q: math(m[1].trim(), where),
          a: math(`<p>${m[2].trim()}</p>`, where),
        })
      })
    } else if (kind === 'theory' || kind === 'task') {
      cards.push({
        id: `${id}-q${i + 1}`,
        deck: kind === 'task' ? 'feladat' : 'tetel',
        tetel: num,
        weeks: weeksOf(sec.getAttribute('data-weeks')),
        q: math(rawTitle, where),
        // a válasz a tétel saját adatfájljában van (tetel/sN.json), itt csak hivatkozunk rá
        ref: itemId,
      })
    }
  })
  tetelek.push({
    num,
    id,
    title: sec.getAttribute('data-title'),
    fullTitle,
    official,
    weeksLabel: sec.getAttribute('data-weeks'),
    weeks: weeksOf(sec.getAttribute('data-weeks')),
    items,
  })
  writeJson(`tetel/${id}.json`, { id, items: bodies })
}

// ---------- definíciós kérdések (témakörök) ----------

const topics = []
for (const file of listFiles('temak', /^t\d+\.html$/)) {
  const sec = parse(read(file)).querySelector('section')
  const where = path.basename(file)
  const weeks = weeksOf(sec.getAttribute('data-weeks'))
  let n = 0
  sec.querySelectorAll('details.q').forEach((d, i) => {
    const a = d.querySelector('div.a')
    a.querySelectorAll('p.src').forEach((p) => p.remove())
    cards.push({
      id: `${sec.id}-q${i + 1}`,
      deck: 'def',
      topic: sec.id,
      weeks,
      q: math(d.querySelector('summary').innerHTML.trim(), where),
      a: math(tidy(a.innerHTML), where),
    })
    n++
  })
  topics.push({ id: sec.id, title: sec.getAttribute('data-title'), weeks, count: n })
}

// ---------- heti tananyag ----------

const pdfs = fs.existsSync(PDF_SRC) ? fs.readdirSync(PDF_SRC).filter((f) => /^\d\d_.*\.pdf$/.test(f)) : []
fs.mkdirSync(PDF_OUT, { recursive: true })
for (const f of pdfs) fs.copyFileSync(path.join(PDF_SRC, f), path.join(PDF_OUT, f))

const weeks = []
for (const file of listFiles('hetek', /^w\d+\.html$/)) {
  const art = parse(read(file)).querySelector('article')
  const where = path.basename(file)
  const num = +art.getAttribute('data-num')
  const sections = []
  art.querySelectorAll('section').forEach((s, i) => {
    const h2 = s.querySelector('h2')
    const title = h2 ? h2.innerHTML.trim() : `${i + 1}. rész`
    h2?.remove()
    const sid = s.id || `${art.id}-s${i + 1}`
    sections.push({ id: sid, title: math(title, where), html: math(tidy(s.innerHTML), where) })
    search.push({ k: 'w', n: num, ref: sid, t: `${num}. hét · ${i + 1}. ${searchText(title)}`, x: searchText(s.innerHTML) })
  })
  const src = art.querySelector('p.src')
  for (const img of art.querySelectorAll('img')) {
    const p = path.join(ROOT, 'public', img.getAttribute('src') ?? '')
    if (!fs.existsSync(p)) problems.push(`${where}: hiányzó ábra ${img.getAttribute('src')}`)
  }
  const pdf = pdfs.find((f) => +f.slice(0, 2) === num)
  weeks.push({
    num,
    id: art.id,
    date: art.getAttribute('data-date'),
    title: art.getAttribute('data-title'),
    lecture: art.getAttribute('data-lecture'),
    seminar: art.getAttribute('data-seminar'),
    lead: math(art.querySelector('p.lead')?.innerHTML.trim() ?? '', where),
    sections: sections.map(({ id, title }) => ({ id, title })),
    pdf: pdf ? `pdf/${pdf}` : null,
    tetelek: tetelek.filter((t) => t.weeks.includes(num)).map((t) => t.num),
  })
  writeJson(`het/${art.id}.json`, { id: art.id, sections, src: src ? math(src.innerHTML.trim(), where) : '' })
}

// ---------- feleletválasztós kérdések ----------

const mc = []
const seen = new Set()
for (const file of listFiles('mc', /\.json$/)) {
  const where = path.basename(file)
  for (const q of JSON.parse(read(file))) {
    const ok =
      typeof q.id === 'string' &&
      Number.isInteger(q.week) &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      Number.isInteger(q.correct) &&
      q.correct >= 0 &&
      q.correct < 4 &&
      !seen.has(q.id)
    if (!ok) {
      problems.push(`${where}: hibás kérdés ${q.id}`)
      continue
    }
    seen.add(q.id)
    mc.push({
      id: q.id,
      week: q.week,
      tetel: Array.isArray(q.tetel) ? q.tetel : [],
      difficulty: [1, 2, 3].includes(q.difficulty) ? q.difficulty : 2,
      q: math(q.question, `${where} ${q.id}`),
      options: q.options.map((o) => math(o, `${where} ${q.id}`)),
      correct: q.correct,
      expl: math(q.explanation ?? '', `${where} ${q.id}`),
    })
  }
}
mc.sort((a, b) => a.week - b.week || a.id.localeCompare(b.id))

writeJson('mc.json', mc)
writeJson('search.json', search)
writeJson('cards.json', cards)
writeJson('meta.json', {
  weeks,
  tetelek,
  topics,
  counts: { mc: mc.length, cards: cards.length },
  mcByWeek: Object.fromEntries(weeks.map((w) => [w.num, mc.filter((q) => q.week === w.num).length])),
})

console.log(
  `tartalom: ${weeks.length} hét, ${tetelek.length} tétel, ${topics.length} témakör, ${cards.length} kártya, ${mc.length} feleletválasztós kérdés, ${pdfs.length} PDF`,
)
if (problems.length) {
  console.warn(`${problems.length} figyelmeztetés:\n  ` + problems.join('\n  '))
  if (process.env.STRICT) process.exit(1)
}

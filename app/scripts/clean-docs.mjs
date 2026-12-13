// A ../docs mappa teljesen generált (vite build); a régi, hash-elt fájlok ne maradjanak benne.
// A mappa tartalmát töröljük, nem magát a mappát (Windowson egy futó szerver fogva tarthatja).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const docs = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), '..', 'docs')
if (fs.existsSync(docs)) {
  for (const name of fs.readdirSync(docs)) {
    fs.rmSync(path.join(docs, name), { recursive: true, force: true, maxRetries: 3 })
  }
  const left = fs.readdirSync(docs)
  if (left.length) {
    console.error(`docs/ nem ürült ki: ${left.join(', ')}`)
  }
}

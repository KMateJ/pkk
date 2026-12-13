# Pénzügyi kockázatok kezelése — szóbeli gyakorló

2026 ősz. Saját jegyzetek és gyakorlóalkalmazás a félév anyagához.

**Élő oldal:** https://kmatej.github.io/pkk/

- **Tananyag:** a 12 hét anyaga (definíciók, levezetések, ábrák, szemináriumi példák), hetenként letölthető PDF-fel.
- **Tételek:** a 14 szóbeli tétel kidolgozva: bemutatási vázlat, elmélet, kidolgozott feladatok, gyakori kiegészítő
  kérdések; önértékelés tételenként.
- **Gyakorlás:** feleletválasztós kérdések azonnali magyarázattal (hét, tétel, nehézség szerint szűrve), és
  kérdéskártyák önellenőrzéssel (kiegészítő kérdések, definíciók, tételrészek, feladatok).
- **Vizsgaszimuláció:** tételhúzás, felkészülési idő, felelés, ellenőrzés a mintavázlattal, majd kiegészítő kérdések
  és egy feladat a teljes anyagból.
- **Eredmények:** tételenkénti és hetenkénti állapot, aktivitás; a haladás a böngésző `localStorage`-ában marad,
  fájlba menthető és visszatölthető.

A tartalom a félév előadás- és szemináriumi anyagain, a Hull: *Risk Management and Financial Institutions* kijelölt
fejezetein és a képletgyűjteményen alapul; a számpéldák a szemináriumi megoldásokkal egyeztetve. Az eredeti
tananyag nem része a repónak.

## Felépítés

```
app/                    React + TypeScript + SCSS (Vite)
  content/hetek/        heti tananyag (wNN.html)
  content/tetelek/      szóbeli tételek (sN.html)
  content/temak/        definíciós kérdések témakörönként (tN.html)
  content/mc/           feleletválasztós kérdések (JSON)
  public/fig/           ábrák (SVG/PNG)
  scripts/build-content.mjs   tartalom -> src/generated/*.json, képletek előrenderelése KaTeX-szel
  src/                  alkalmazás (pages/, components/, lib/, styles/)
docs/                   a lefordított oldal (GitHub Pages: main ág, /docs)
summaries/              heti PDF-ek
summaries_src/          a PDF-ek LaTeX-forrása (wNN/wNN.tex, charts.py, preamble.tex)
```

## Fejlesztés

```
cd app
npm install
npm run dev        # helyi szerver
npm run build      # tartalom + típusellenőrzés + build a ../docs mappába
```

A `docs/` mappát commitolni kell; a GitHub Pages a `main` ág `/docs` mappáját szolgálja ki.

PDF (MiKTeX/TeX Live, XeLaTeX), hetente:

```
cd summaries_src/wNN
python charts.py
xelatex wNN.tex && xelatex wNN.tex
```

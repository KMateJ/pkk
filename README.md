# Pénzügyi kockázatok kezelése — összefoglalók és vizsgafelkészítő

2026 ősz. Saját jegyzetek a félév anyagához.

- **Weboldal:** https://kmatej.github.io/pkk/ (forrás: `docs/index.html`) — az írásbeli 9 témaköre vizsgastílusú kérdésekkel és válaszokkal, a szóbeli
  14 tétele bemutatási vázlattal, levezetésekkel és kidolgozott feladatokkal. Kereshető, a válaszok elrejthetők.
- **Heti összefoglalók:** `summaries/` — 12 PDF, alkalmanként legfeljebb 4 oldal.

A tartalom a félév előadás- és szemináriumi anyagain, a Hull: *Risk Management and Financial Institutions* kijelölt
fejezetein és a képletgyűjteményen alapul; a számpéldák a szemináriumi megoldásokkal egyeztetve. Az eredeti
tananyag nem része a repónak.

## Felépítés

```
summaries/              heti PDF-ek
summaries_src/
  preamble.tex          közös LaTeX-preambulum (XeLaTeX, Calibri + Cambria Math)
  wNN/                  heti forrás: wNN.tex, charts.py (matplotlib ábrák), ábrák
  web/
    content/tN.html     írásbeli témakörök (N = 1…9)
    content/sN.html     szóbeli tételek (N = 1…14)
    scss/               stílus (Sass)
    template.html       oldalváz
    render-math.cjs     képletek előrenderelése KaTeX-szel
    build.py            összeállítás -> docs/index.html
docs/                   a lefordított weboldal (GitHub Pages)
```

## Fordítás

PDF (MiKTeX/TeX Live, XeLaTeX), hetente:

```
cd summaries_src/wNN
python charts.py
xelatex wNN.tex && xelatex wNN.tex
```

Weboldal (Node.js és Python kell):

```
cd summaries_src/web
npm install
python build.py
```

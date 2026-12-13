"""Összeállítja a vizsgafelkészítő oldalt.

SCSS -> CSS, content/t*.html (írásbeli) és content/s*.html (szóbeli) -> dist/index.html,
a képleteket KaTeX-szel előre lerenderelve. Használat: python build.py [content-mappa]
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)
CONTENT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "content"
WIN = sys.platform == "win32"

# 1) SCSS fordítás
css_path = DIST / "main.css"
subprocess.run(["npx", "sass", "--no-source-map", "--style=compressed", "scss/main.scss", str(css_path)],
               cwd=ROOT, check=True, shell=WIN)
css = css_path.read_text(encoding="utf-8")

SEC_RE = re.compile(r'<section id="([ts]\d+)" data-title="([^"]*)" data-weeks="([^"]*)">(.*?)</section>', re.S)
H2_RE = re.compile(r"<h2>(.*?)</h2>", re.S)
LEAD_RE = re.compile(r'<p class="lead">(.*?)</p>', re.S)
DET_RE = re.compile(r'<details class="q"( open)?>')
MINTA_RE = re.compile(r'<p class="src">Mintazh,?\s*(\d+)\.')
SPLIT = "\n<!--SPLIT-->\n"


def render_math(lead, rest, name):
    r = subprocess.run(["node", "render-math.cjs"], cwd=ROOT, input=lead + SPLIT + rest,
                       capture_output=True, text=True, encoding="utf-8", check=True)
    if r.stderr.strip():
        print(f"[{name}] {r.stderr.strip()}")
    return r.stdout.split(SPLIT, 1)


def build_group(prefix):
    files = sorted(CONTENT.glob(f"{prefix}*.html"), key=lambda p: int(p.stem[1:]))
    topics, tiles, toc, mintazh, total = [], [], [], [], 0
    for f in files:
        m = SEC_RE.search(f.read_text(encoding="utf-8"))
        if not m:
            sys.exit(f"Hibás szerkezet: {f.name}")
        tid, short, weeks, body = m.groups()
        h2m = H2_RE.search(body)
        h2_full = h2m.group(1).strip()
        scope = ""
        h2 = h2_full
        if prefix == "t" and " (" in h2_full and h2_full.endswith(")"):
            i = h2_full.index(" (")
            h2, scope = h2_full[:i], h2_full[i + 2:-1]
        lead_m = LEAD_RE.search(body)
        lead = lead_m.group(1).strip() if lead_m else ""
        rest = body[lead_m.end():] if lead_m else body[h2m.end():]

        counter = iter(range(1, 10_000))
        rest = DET_RE.sub(lambda _m: f'<details class="q" id="{tid}-q{next(counter)}" open>', rest)
        nq = len(re.findall(rf'id="{tid}-q\d+"', rest))
        total += nq

        if prefix == "t":
            for dm in re.finditer(rf'<details class="q" id="({tid}-q\d+)" open>\s*<summary>(.*?)</summary>(.*?)</details>',
                                  rest, re.S):
                mm = MINTA_RE.search(dm.group(3))
                if mm:
                    mintazh.append((int(mm.group(1)), dm.group(1), dm.group(2).strip()))

        lead, rest = render_math(lead, rest, f.name)
        unit = "kérdés" if prefix == "t" else "elem"
        lead_html = (f'<p class="scope">Témalista: {scope}</p>' if scope else "")
        lead_cls = "lead" if prefix == "t" else "lead official"
        topics.append(
            f'<section class="topic" id="{tid}">\n<div class="thead"><div><h2>{h2}</h2>'
            f'<div class="meta">{weeks} · {nq} {unit}</div>{lead_html}</div>'
            f'<p class="{lead_cls}">{lead}</p></div>\n<div class="qs">{rest.strip()}</div>\n</section>'
        )
        if prefix == "t":
            tiles.append(f'<a href="#{tid}"><span class="t">{h2}</span><span class="n">{nq}</span><span class="w">{weeks}</span></a>')
            toc.append(f'<a href="#{tid}">{short}</a>')
        else:
            num = tid[1:]
            tiles.append(f'<a href="#{tid}"><span class="t">{num}. tétel: {short}</span><span class="n">{nq}</span><span class="w">{weeks}</span></a>')
            toc.append(f'<a href="#{tid}">{num}. {short}</a>')
    return topics, tiles, toc, sorted(mintazh), total, len(files)


T = build_group("t")
S = build_group("s")
mz = "\n".join(f'<li><a href="#{qid}">{text}</a></li>' for _, qid, text in T[3])

# heti PDF-ek: a GitHub-repóban megnyitható linkek (az oldal egyetlen fájlként is működik)
PROJECT = ROOT.parent.parent
PDF_BASE = "https://github.com/KMateJ/pkk/blob/main/summaries/"
pdfs = []
for p in sorted((PROJECT / "summaries").glob("[0-9][0-9]_*.pdf")):
    label = p.stem[3:].replace("_", " ")
    pdfs.append(f'<li><a href="{PDF_BASE}{p.name}">{int(p.stem[:2])}. hét: {label}</a></li>')

page = (ROOT / "template.html").read_text(encoding="utf-8")
for key, val in {
    "{{CSS}}": css,
    "{{MAP_T}}": "\n".join(T[1]), "{{TOC_T}}": "\n".join(T[2]), "{{TOPICS_T}}": "\n".join(T[0]),
    "{{MAP_S}}": "\n".join(S[1]), "{{TOC_S}}": "\n".join(S[2]), "{{TOPICS_S}}": "\n".join(S[0]),
    "{{MINTAZH}}": mz, "{{NQ_T}}": str(T[4]), "{{NQ_S}}": str(S[4]),
    "{{PDFS}}": "\n".join(pdfs),
}.items():
    page = page.replace(key, val)

out = DIST / "index.html"
out.write_text(page, encoding="utf-8")
# GitHub Pages: a projekt gyökerében lévő docs/ mappából szolgálható ki
docs = PROJECT / "docs"
docs.mkdir(exist_ok=True)
(docs / "index.html").write_text(page, encoding="utf-8")
(docs / ".nojekyll").write_text("", encoding="utf-8")
print(f"írásbeli: {T[5]} témakör, {T[4]} kérdés, mintazh {len(T[3])} | szóbeli: {S[5]} tétel, {S[4]} elem -> {out}")

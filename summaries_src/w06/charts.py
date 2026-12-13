# 6. het abrai: Poisson x lognormalis aggregalt veszteseg-eloszlas (6. szeminarium 2. feladat parameterei).
# (A dia-kivagasokat a crop_slides.py kesziti; az SMA-pelda ILM-erteket a vegen kontrollkent kiirja.)
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy import stats

plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8, "axes.titlesize": 8.5, "axes.labelsize": 8,
    "legend.fontsize": 7, "xtick.labelsize": 7, "ytick.labelsize": 7,
    "axes.grid": True, "grid.linewidth": 0.3, "grid.color": "#BFBFBF",
    "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
})
BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"


def hu(x, nd=1):
    s = f"{x:,.{nd}f}".replace(",", " ").replace(".", ",")
    return s


# ---------- 1. abra: LDA Monte Carlo ----------
lam, m, s = 20, 10.0, 3.0          # Poisson(20), ln X ~ N(10, 3^2), Ft
rng = np.random.default_rng(20261020)
NSIM = 1_000_000
N = rng.poisson(lam, NSIM)
X = np.exp(rng.normal(m, s, N.sum()))
idx = np.repeat(np.arange(NSIM), N)
S = np.bincount(idx, weights=X, minlength=NSIM)

EX = np.exp(m + s ** 2 / 2)
ES = lam * EX
q999 = np.quantile(S, 0.999)
x999 = np.exp(m + s * stats.norm.ppf(0.999))
print(f"E[X]={EX:,.0f}  E[S]={ES:,.0f}  sim mean={S.mean():,.0f}  median={np.median(S):,.0f}")
print(f"single-loss q99.9={x999:,.0f}  annual q99.9 (1e6 sim)={q999:,.0f}  UL={q999-ES:,.0f}")
print("P(S>50M)=", (S > 50e6).mean())
# 10 000-es szimulaciok szorasa a 99,9%-os kvantilisben
qs = [np.quantile(S[i * 10_000:(i + 1) * 10_000], 0.999) for i in range(100)]
print("10k-sim q99.9: min %.3g  median %.3g  max %.3g" % (min(qs), np.median(qs), max(qs)))

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.7, 2.15), gridspec_kw={"wspace": 0.28})
bins = np.arange(0, 51, 1)
w = np.ones_like(S) / len(S)
ax1.hist(S / 1e6, bins=bins, weights=w, color=BLUE, edgecolor="white", linewidth=0.3)
ax1.axvline(ES / 1e6, color=RED, lw=1.1, ls="--")
ax1.axvline(np.median(S) / 1e6, color=GRAY, lw=0.9, ls=":")
ax1.text(ES / 1e6 - 0.8, ax1.get_ylim()[1] * 0.93, f"EL = λ·E[X] ≈ {hu(ES/1e6)} M", color=RED,
         ha="right", va="top", fontsize=7)
ax1.text(np.median(S) / 1e6 + 0.8, ax1.get_ylim()[1] * 0.78, f"medián ≈ {hu(np.median(S)/1e6)} M",
         color=GRAY, ha="left", va="top", fontsize=7)
ax1.text(38.5, ax1.get_ylim()[1] * 0.5, f"P(S > 50 M) ≈ {hu(100*(S > 50e6).mean())}%",
         ha="right", fontsize=7, color=GRAY)
ax1.set_xlim(0, 50)
ax1.set_xlabel("Éves veszteség S (millió Ft), 1 M Ft-os rekeszek")
ax1.set_ylabel("Relatív gyakoriság")
ax1.set_title("(a) Az éves veszteség hisztogramja", fontweight="bold")

xs = np.logspace(5.5, 10.5, 400)
Ssorted = np.sort(S)
exc = 1 - np.searchsorted(Ssorted, xs, side="right") / len(S)
ax2.loglog(xs / 1e6, np.where(exc > 0, exc, np.nan), color=BLUE, lw=1.4, label="szimulált P(S > x)")
ax2.loglog(xs / 1e6, lam * stats.norm.sf((np.log(xs) - m) / s), color=ORANGE, lw=1.0, ls="--",
           label="λ·P(X > x) (egy nagy kár)")
ax2.axhline(1e-3, color=GRAY, lw=0.7, ls=":")
ax2.axvline(q999 / 1e6, color=RED, lw=1.1)
ax2.axvline(ES / 1e6, color=RED, lw=0.9, ls="--")
ax2.text(q999 / 1e6 * 1.15, 0.3, f"VaR$_{{99,9}}$ ≈ {hu(q999/1e9, 2)} Mrd", color=RED, fontsize=7, ha="left")
ax2.text(ES / 1e6 * 0.85, 3e-3, "EL", color=RED, fontsize=7, ha="right")
ax2.text(0.45, 1.3e-3, "0,1%", color=GRAY, fontsize=6.5, va="bottom")
ax2.set_xlim(0.3, 3e4)
ax2.set_ylim(1e-5, 1.5)
ax2.set_xlabel("x (millió Ft, log skála)")
ax2.set_ylabel("Meghaladási valószínűség")
ax2.set_title("(b) Farok: P(S > x)", fontweight="bold")
ax2.legend(loc="lower left", frameon=False, fontsize=6.5)
fig.savefig("fig_lda.pdf", bbox_inches="tight")
plt.close(fig)

# ---------- kontroll: SMA-pelda (6. szeminarium 3. feladat) ----------
bic = 0.12 + 0.15 * (5.5 - 1)                       # Mrd EUR
lc = 15 * sum([3, 7, 15, 65, 85, 150, 250, 300]) / 10 / 1000   # Mrd EUR (10 ev atlaga)
ilm = np.log(np.e - 1 + (lc / bic) ** 0.8)
print(f"SMA: BIC={bic*1000:.1f} M EUR, LC={lc*1000:.1f} M EUR, ILM={ilm:.4f}, toke={bic*ilm*1000:.1f} M EUR")

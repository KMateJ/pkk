# 4. hét ábrái: opció-VaR egzakt (kvantilis-leképezés) vs. közelítések; nem monoton pozíció (straddle)
# Adatok: handout 1-4. feladat (S0=1000, mu=20%, sigma=30%, r=10%, X=1000, T=2 év, tau=1 év, 95%)
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter
from scipy.stats import norm
from scipy.optimize import brentq, minimize_scalar

KEK, PIROS, ZOLD, NARANCS, SZURKE = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8, "axes.titlesize": 8.5, "axes.labelsize": 8,
    "legend.fontsize": 6.8, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D0D0D0",
    "axes.linewidth": 0.6, "axes.edgecolor": SZURKE, "figure.facecolor": "white",
})
W, H = 2.35, 1.95


def vesszo(ax, fx="{:.0f}", fy="{:.0f}"):
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, p: fx.format(v).replace(".", ",")))
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, p: fy.format(v).replace(".", ",")))


def bs(S, X, s, r, T, put=False):
    S = np.asarray(S, float)
    d1 = (np.log(S / X) + (r + s * s / 2) * T) / (s * np.sqrt(T))
    d2 = d1 - s * np.sqrt(T)
    c = S * norm.cdf(d1) - X * np.exp(-r * T) * norm.cdf(d2)
    return c - S + X * np.exp(-r * T) if put else c


S0, mu, s, r, X, T, tau = 1000.0, 0.20, 0.30, 0.10, 1000.0, 2.0, 1.0
z = norm.ppf(0.05)
m = (mu - s * s / 2) * tau
c0 = bs(S0, X, s, r, T)
d1 = (np.log(S0 / X) + (r + s * s / 2) * T) / (s * np.sqrt(T))
D = norm.cdf(d1)
G = norm.pdf(d1) / (S0 * s * np.sqrt(T))
Sq = S0 * np.exp(m + s * np.sqrt(tau) * z)
cq = bs(Sq, X, s, r, T - tau)
S = np.linspace(350, 1750, 400)
dens = norm.pdf((np.log(S / S0) - m) / (s * np.sqrt(tau))) / (S * s * np.sqrt(tau))

# --- (a) long call: kvantilis-leképezés és közelítések ------------------------------------------------
fig, ax = plt.subplots(figsize=(W, H))
ax.plot(S, bs(S, X, s, r, T), color=SZURKE, lw=0.8, label=r"$c_0(S)$: mai érték ($T$=2)")
ax.plot(S, bs(S, X, s, r, T - tau), color=KEK, lw=1.4, label=r"$c_\tau(S)$: érték 1 év múlva")
ax.plot(S, c0 + D * (S - S0), color=PIROS, lw=1.0, ls="--", label="delta-közelítés")
ax.plot(S, c0 + D * (S - S0) + 0.5 * G * (S - S0) ** 2, color=ZOLD, lw=1.1, ls=":", label="delta-gamma-közelítés")
ax.axhline(c0, color=SZURKE, lw=0.7, ls="-.")
ax.text(1420, c0 + 15, "$c_0$=259,8", fontsize=6.5, color=SZURKE)
# sűrűség a tengely alján
sc = 110000.0
ax.fill_between(S, -260, -260 + sc * dens, color=KEK, alpha=0.15, lw=0)
msk = S <= Sq
ax.fill_between(S[msk], -260, -260 + sc * dens[msk], color=PIROS, alpha=0.45, lw=0)
ax.plot([Sq, Sq], [-260, cq], color=PIROS, lw=0.7)
ax.plot([350, Sq], [cq, cq], color=PIROS, lw=0.7)
ax.plot([Sq], [cq], "o", color=PIROS, ms=3)
ax.annotate("$S^*$=712,9\n$c_\\tau(S^*)$=29,0", xy=(Sq, cq), xytext=(372, 88), fontsize=6.5, color=PIROS,
            arrowprops=dict(arrowstyle="-", color=PIROS, lw=0.5))
ax.text(1250, -225, r"$S_\tau$ eloszlása", fontsize=6.5, color=KEK)
ax.set_xlim(350, 1750)
ax.set_ylim(-260, 900)
ax.set_xlabel(r"Alaptermék árfolyama $\tau$=1 év múlva, $S_\tau$")
ax.set_ylabel("Call opció értéke")
ax.legend(loc="upper left", frameon=False, bbox_to_anchor=(0.0, 1.0))
vesszo(ax)
fig.savefig("fig_call_kvantilis.pdf", bbox_inches="tight")
plt.close(fig)

# --- (b) long straddle: nem monoton -> a legrosszabb 5% egy belső intervallum ------------------------
f = lambda x: bs(x, X, s, r, T - tau) + bs(x, X, s, r, T - tau, put=True)
V0 = bs(S0, X, s, r, T) + bs(S0, X, s, r, T, put=True)
Smin = minimize_scalar(lambda x: f(x), bounds=(500, 1500), method="bounded").x
vmin = f(Smin)


def prob(v):
    a = brentq(lambda x: f(x) - v, 1, Smin)
    b = brentq(lambda x: f(x) - v, Smin, 1e5)
    pr = norm.cdf((np.log(b / S0) - m) / s) - norm.cdf((np.log(a / S0) - m) / s)
    return pr, a, b


vq = brentq(lambda v: prob(v)[0] - 0.05, vmin + 1e-6, vmin + 200)
_, a, b = prob(vq)
fig, ax = plt.subplots(figsize=(W, H))
ax.plot(S, f(S), color=KEK, lw=1.4, label=r"$V_\tau(S)$ = call + put")
ax.axhline(V0, color=SZURKE, lw=0.7, ls="-.")
ax.text(1380, V0 + 15, "$V_0$=338,2", fontsize=6.5, color=SZURKE)
sc = 110000.0
ax.fill_between(S, -260, -260 + sc * dens, color=KEK, alpha=0.15, lw=0)
msk = (S >= a) & (S <= b)
ax.fill_between(S[msk], -260, -260 + sc * dens[msk], color=PIROS, alpha=0.55, lw=0)
msk2 = S <= Sq
ax.fill_between(S[msk2], -260, -260 + sc * dens[msk2], color=SZURKE, alpha=0.35, lw=0, hatch="////")
ax.axhline(vq, color=PIROS, lw=0.7, ls="--")
ax.annotate("legrosszabb 5%:\n$S_\\tau \\in$ [838; 892]\nVaR = 338,2 − 214,5\n      = 123,8", xy=(865, vq),
            xytext=(1150, -20), fontsize=6.5, color=PIROS, arrowprops=dict(arrowstyle="-", color=PIROS, lw=0.5))
ax.text(365, -95, "$S_\\tau$ alsó 5%-a\n(itt nem ez a rossz)", fontsize=6.0, color=SZURKE)
ax.set_xlim(350, 1750)
ax.set_ylim(-260, 900)
ax.set_xlabel(r"Alaptermék árfolyama $\tau$=1 év múlva, $S_\tau$")
ax.set_ylabel("Straddle értéke")
ax.legend(loc="upper left", frameon=False)
vesszo(ax)
fig.savefig("fig_straddle.pdf", bbox_inches="tight")
plt.close(fig)

# --- (c) long call 1 éves P/L eloszlása: pontos (lognormális leképezés) vs. delta-normál ----------------
rng = np.random.default_rng(7)
u = rng.standard_normal(400000)
St = S0 * np.exp(m + s * np.sqrt(tau) * u)
pl = bs(St, X, s, r, T - tau) - c0
var_exact = -np.quantile(pl, 0.05)
sd_dn = D * S0 * s * np.sqrt(tau)
fig, ax = plt.subplots(figsize=(W, H))
ax.hist(pl, bins=np.linspace(-300, 900, 121), density=True, color=KEK, alpha=0.55, lw=0, label="pontos P/L (szimuláció)")
xx = np.linspace(-1000, 900, 400)
ax.plot(xx, norm.pdf(xx, 0, sd_dn), color=SZURKE, lw=1.0, ls="--", label="delta-normál közelítés")
ax.axvline(-var_exact, color=PIROS, lw=1.0)
ax.axvline(-1.645 * sd_dn, color=SZURKE, lw=1.0, ls=":")
ax.text(-var_exact + 15, 0.0026, "egzakt\nVaR=230,7", fontsize=6.5, color=PIROS)
ax.text(-1.645 * sd_dn - 10, 0.0026, "delta-normál\nVaR=371,5", fontsize=6.5, color=SZURKE, ha="right")
ax.set_xlim(-800, 900)
ax.set_ylim(0, 0.0042)
ax.set_yticks([])
ax.set_xlabel("Long call P/L 1 év alatt")
ax.set_ylabel("Sűrűség")
ax.legend(loc="upper right", frameon=False)
vesszo(ax)
fig.savefig("fig_call_pl.pdf", bbox_inches="tight")
plt.close(fig)
print("c0", c0, "D", D, "G", G, "Sq", Sq, "cq", cq, "V0", V0, "Smin", Smin, "vq", vq, a, b, "VaR_exact", var_exact,
      "dn", 1.645 * sd_dn)

# --- (d) backtesting: túllépések száma 250 napon, helyes 99%-os modell mellett (binomiális) -----------
from scipy.stats import binom
k = np.arange(0, 13)
pk = binom.pmf(k, 250, 0.01)
col = [ZOLD if v <= 4 else (NARANCS if v <= 9 else PIROS) for v in k]
fig, ax = plt.subplots(figsize=(2.75, 1.75))
ax.bar(k, pk * 100, color=col, width=0.75)
ax.axvline(2.5, color=SZURKE, lw=0.8, ls="--")
ax.text(2.65, 24.5, "várható: 2,5", fontsize=6.5, color=SZURKE)
ax.text(5.0, 12.5, "P(≥5) = 10,8%\n(jó modell is sárga zónába\nkerülhet: elsőfajú hiba)", fontsize=6.3, color=NARANCS)
ax.text(10.0, 3.0, "P(≥10)\n= 0,03%", fontsize=6.3, color=PIROS, ha="center")
ax.set_xticks(k)
ax.set_xlabel("Túllépések száma 250 napon (1 napos 99%-os VaR)")
ax.set_ylabel("Valószínűség (%)")
ax.set_ylim(0, 28)
vesszo(ax)
fig.savefig("fig_backtest.pdf", bbox_inches="tight")
plt.close(fig)

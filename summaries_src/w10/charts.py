# 10. het abrai: CFaR Monte-Carlo pelda (CFaR handout 2. feladat) - az 1. es az 5. ev penzaramlasanak eloszlasa
# Feltevesek (a szeminariumi megoldassal, CFaR_megoldasok.xls, egyezoen): EURUSD es 12 havi SOFR lognormalis, trend nelkul
# (eves loghozam varhato erteke -sigma^2/2, igy E[S_t] = S_0), sigma_S = 10%, sigma_r = 5%,
# rho = 0,5 (Cholesky); a t. evi kamatot az ev eleji SOFR hatarozza meg; a beruhazas eves annuitasa EUR-ban fix.
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "legend.fontsize": 7.5, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D0D0D0",
    "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
})
BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
dec = FuncFormatter(lambda x, p: f"{x:g}".replace(".", ","))

N, S0, r0, sS, sr, spread = 1_000_000, 1.10, 0.04, 0.10, 0.05, 0.02
inv = 100 / S0                                   # befektetett osszeg, M EUR
A = inv * 0.08 / (1 - 1.08 ** -5)                # eves annuitas, M EUR


def simulate(rho, seed=2026):
    rng = np.random.default_rng(seed)
    u1 = rng.standard_normal((N, 5))
    u2 = rng.standard_normal((N, 5))
    e1 = u1
    e2 = rho * u1 + np.sqrt(1 - rho ** 2) * u2   # Cholesky, 2 valtozo
    S = S0 * np.exp(np.cumsum(-0.5 * sS ** 2 + sS * e1, axis=1))   # EURUSD (USD / EUR)
    r = r0 * np.exp(np.cumsum(-0.5 * sr ** 2 + sr * e2, axis=1))   # 12 havi SOFR
    r_fix = np.hstack([np.full((N, 1), r0), r[:, :-1]])
    cf = A - (r_fix + spread) * 100 / S          # nettó penzaramlas, M EUR
    cf[:, 4] -= 100 / S[:, 4]                    # toketorlesztes az 5. ev vegen
    return cf


print(f"befektetes = {inv:.3f} M EUR, annuitas = {A:.3f} M EUR")
res = {}
for rho in (-0.5, 0.0, 0.5):
    cf = simulate(rho)
    E = cf.mean(0)
    q = np.quantile(cf, 0.05, axis=0)
    res[rho] = (E, q, E - q)
    print(f"rho={rho:+.1f}  E={np.round(E, 2)}  q5={np.round(q, 2)}  CFaR={np.round(E - q, 2)}")

cf = simulate(0.5)
fig, axes = plt.subplots(1, 2, figsize=(7.0, 2.2))
for ax, t, col in zip(axes, (0, 4), (BLUE, BLUE)):
    x = cf[:, t]
    E, q = x.mean(), np.quantile(x, 0.05)
    lo, hi = np.quantile(x, [0.0005, 0.9995])
    ax.set_xlim(lo, hi)
    ax.hist(x[(x > lo) & (x < hi)], bins=80, density=True, color=col, alpha=0.75, edgecolor="white", linewidth=0.2)
    ax.axvline(E, color=GREEN, lw=1.1, ls="--")
    ax.axvline(q, color=RED, lw=1.1, ls="--")
    ytop = ax.get_ylim()[1]
    ax.annotate("", xy=(q, ytop * 0.80), xytext=(E, ytop * 0.80), arrowprops=dict(arrowstyle="<->", color=GRAY, lw=0.8))
    ax.text(q, ytop * 0.84, f"$E-q_{{5\\%}}$ = {E - q:.2f}".replace(".", ","), ha="right" if t == 0 else "center",
            fontsize=7.5, color=GRAY)
    ax.text(E, ytop * 0.95, f" várható érték {E:.2f}".replace(".", ","), color=GREEN, fontsize=7.2, ha="left")
    ax.text(q, ytop * 0.62, f"5%-os kvantilis\n{q:.2f} ".replace(".", ","), color=RED, fontsize=7.2, ha="right")
    ax.set_title(f"{t + 1}. év nettó pénzáramlása", fontsize=8.5)
    ax.set_xlabel("pénzáramlás (millió EUR)")
    ax.xaxis.set_major_formatter(dec)
    ax.set_yticks([])
axes[0].set_ylabel("sűrűség")

fig.tight_layout(w_pad=1.5)
fig.savefig("cfar.pdf", bbox_inches="tight")
plt.close(fig)

# ---------------------------------------------------------------- Alapkezelo kockazati etvagya (Hull 24.1 kepl., handout 1. feladat)
from scipy.stats import norm
RM, sM, RF, p, Rlim = 0.1192, 0.1763, 0.03, 0.90, -0.20
beta = np.linspace(0, 2.5, 200)
mu = (1 - beta) * RF + beta * RM
q = mu + norm.ppf(1 - p) * beta * sM
b_star = (Rlim - RF) / (RM - RF + norm.ppf(1 - p) * sM)
print(f"beta* = {b_star:.3f}")
pct = FuncFormatter(lambda x, p_: f"{x * 100:.0f}%")
fig, ax = plt.subplots(figsize=(3.3, 2.1))
ax.plot(beta, mu, color=BLUE, lw=1.3, label=r"várható hozam $\mu_P=(1-\beta)R_F+\beta R_M$")
ax.plot(beta, q, color=RED, lw=1.3, label=r"10%-os kvantilis $\mu_P+N^{-1}(0{,}1)\,\beta\sigma_M$")
ax.axhline(Rlim, color=GRAY, lw=0.8, ls="--")
ax.axvline(b_star, color=ORANGE, lw=0.9, ls="--")
ax.text(0.05, Rlim - 0.045, "kockázati étvágy: −20%", color=GRAY, fontsize=7)
ax.text(b_star + 0.04, -0.08, f"β* = {b_star:.2f}".replace(".", ","), color=ORANGE, fontsize=7.5)
ax.set_xlabel("portfólió bétája (β)")
ax.set_ylabel("éves hozam")
ax.yaxis.set_major_formatter(pct)
ax.xaxis.set_major_formatter(dec)
ax.set_xlim(0, 2.5); ax.set_ylim(-0.35, 0.40)
ax.legend(frameon=False, loc="upper left", fontsize=6.8)
fig.savefig("etvagy.pdf", bbox_inches="tight")
plt.close(fig)

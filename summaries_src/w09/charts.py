# 9. het abrai: (1) CreditMetrics portfolioertek-eloszlas (8. handout 2. feladat), (2) kitettsegprofilok
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter
from scipy.stats import norm

plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "legend.fontsize": 7.5, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D0D0D0",
    "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
    "axes.formatter.use_locale": False,
})
BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
comma = FuncFormatter(lambda x, p: f"{x:,.0f}".replace(",", " ").replace(".", ","))
comma2 = FuncFormatter(lambda x, p: f"{x:.2f}".replace(".", ","))

# ---------------------------------------------------------------- 1. CreditMetrics
r = 0.10
spread = {"A": 0.01, "B": 0.05, "C": 0.12}
ann = np.array([1000.0] * 4)                 # B minositesu 4 eves annuitas
van = np.array([200.0] * 4 + [1200.0])       # C minositesu 5 eves kotveny, k=20%
P0 = (ann / (1 + r + spread["B"]) ** np.arange(1, 5)).sum() + \
     (van / (1 + r + spread["C"]) ** np.arange(1, 6)).sum()
states = ["A", "B", "C", "D"]
def fwd(cf, j):
    if j == "D":
        return 0.0
    return (cf / (1 + r + spread[j]) ** np.arange(0, len(cf))).sum()
M = np.array([[0.80, 0.15, 0.03, 0.02],
              [0.10, 0.70, 0.10, 0.10],
              [0.05, 0.15, 0.60, 0.20],
              [0.00, 0.00, 0.00, 1.00]])
pB, pC = M[1], M[2]
out = []
for i, a in enumerate(states):
    for k, c in enumerate(states):
        out.append((fwd(ann, a) + fwd(van, c), pB[i] * pC[k], a + c))
out.sort()
vals = np.array([o[0] for o in out]); probs = np.array([o[1] for o in out])
cum = np.cumsum(probs)
alpha = 0.90
icrit = np.argmax(cum > 1 - alpha + 1e-12)
Vcrit = vals[icrit]
print(f"P0 = {P0:.2f}, V_krit = {Vcrit:.2f}, VaR90 = {P0 - Vcrit:.2f}, E[V1] = {(vals*probs).sum():.2f}")
for o, cc in zip(out, cum):
    print(f"{o[2]} {o[0]:9.2f} {o[1]:.4f} {cc:.4f}")

fig, ax = plt.subplots(figsize=(3.45, 2.05))
ax.vlines(vals, 0, probs, color=BLUE, lw=2.2, label="kimenet valószínűsége")
ax.set_xlabel("portfólióérték 1 év múlva (minősítési kimenetenként)")
ax.set_ylabel("valószínűség")
ax.yaxis.set_major_formatter(comma2)
ax.xaxis.set_major_formatter(comma)
ax.set_ylim(0, 0.5)
ax2 = ax.twinx()
xs = np.concatenate([[-300], vals, [5300]])
ys = np.concatenate([[0], cum, [1]])
ax2.step(xs, ys, where="post", color=RED, lw=1.0, label="kumulált valószínűség")
ax2.axhline(1 - alpha, color=RED, lw=0.6, ls=":")
ax2.text(-250, 1 - alpha + 0.025, "10%", color=RED, fontsize=7)
ax2.set_ylim(0, 1.05)
ax2.set_ylabel("kumulált valószínűség", color=RED)
ax2.tick_params(axis="y", colors=RED)
ax2.yaxis.set_major_formatter(comma2)
ax2.grid(False)
ax.axvline(P0, color=GREEN, lw=1.0, ls="--")
ax.axvline(Vcrit, color=ORANGE, lw=1.0, ls="--")
ax.text(P0 + 40, 0.465, f"$P_0$ = {P0:,.0f}".replace(",", " "), color=GREEN, fontsize=7)
ax.text(Vcrit - 40, 0.465, f"$V_{{krit}}$ = {Vcrit:,.0f}".replace(",", " "), color=ORANGE, fontsize=7, ha="right")
ax.annotate("", xy=(Vcrit, 0.40), xytext=(P0, 0.40),
            arrowprops=dict(arrowstyle="<->", color=GRAY, lw=0.8))
ax.text(Vcrit - 60, 0.392, f"VaR$_{{90\\%}}$ = {P0 - Vcrit:.0f}", ha="right", fontsize=7, color=GRAY)
ax.set_xlim(-300, 5300)
h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels()
ax.legend(h1 + h2, l1 + l2, loc="center left", frameon=False, bbox_to_anchor=(0.0, 0.62))
fig.savefig("creditmetrics.pdf", bbox_inches="tight")
plt.close(fig)

# ---------------------------------------------------------------- 2. Kitettsegprofilok
rng = np.random.default_rng(7)
nsim, T = 20000, 5.0
grid = np.linspace(0, T, 61)
dt = grid[1] - grid[0]
# (a) 5 eves fix fizeto kamatswap, 100 nevertek, negyedeves fizetes, lapos hozamgorbe (folytonos r_t),
#     normalis parhuzamos eltolodas (sigma_r = 1%), a csere elejen par swap (V_0 = 0)
r0, sig_r, delta = 0.03, 0.01, 0.25
dW = rng.standard_normal((nsim, len(grid) - 1)) * np.sqrt(dt)
rpath = np.hstack([np.full((nsim, 1), r0), r0 + sig_r * np.cumsum(dW, axis=1)])
pay = np.arange(1, 21) * delta
K = (1 - np.exp(-r0 * T)) / (delta * np.exp(-r0 * pay).sum())
V_irs = np.zeros((nsim, len(grid)))
for j, t in enumerate(grid):
    rem = pay[pay > t + 1e-9]
    if len(rem) == 0:
        continue
    jr = int(round((rem[0] - delta) / dt))                     # utolso kamatfixalas indexe
    Lfix = (np.exp(rpath[:, jr] * delta) - 1) / delta
    rt = rpath[:, j]
    flo = 100 * (1 + Lfix * delta) * np.exp(-rt * (rem[0] - t)) - 100 * np.exp(-rt * (rem[-1] - t))
    fix = 100 * K * delta * np.exp(-np.outer(rt, rem - t)).sum(axis=1)
    V_irs[:, j] = flo - fix
E_irs = np.maximum(V_irs, 0)
# (b) 5 eves at-the-money devizaforward, 100 nevertek, 10% arfolyam-volatilitas
sig_fx = 0.10
Z = np.hstack([np.zeros((nsim, 1)), np.cumsum(rng.standard_normal((nsim, len(grid) - 1)) * np.sqrt(dt), axis=1)])
F = np.exp(sig_fx * Z - 0.5 * sig_fx ** 2 * grid)          # forward arfolyam (F0 = K = 1)
V_fx = 100 * (F - 1) * np.exp(-r0 * (T - grid))
E_fx = np.maximum(V_fx, 0)

fig, ax = plt.subplots(figsize=(3.45, 2.05))
l1, = ax.plot(grid, E_irs.mean(0), color=BLUE, lw=1.3, label="kamatswap EE (bal tengely)")
l2, = ax.plot(grid, np.quantile(E_irs, 0.975, axis=0), color=BLUE, lw=0.9, ls="--", label="kamatswap csúcskitettség (97,5%)")
ax.set_xlabel("idő (év)")
ax.set_ylabel("kamatswap kitettsége", color=BLUE)
ax.tick_params(axis="y", colors=BLUE)
ax.set_xlim(0, 5); ax.set_ylim(0, 9)
ax2 = ax.twinx(); ax2.grid(False)
l3, = ax2.plot(grid, E_fx.mean(0), color=RED, lw=1.3, label="devizaforward EE (jobb tengely)")
l4, = ax2.plot(grid, np.quantile(E_fx, 0.975, axis=0), color=RED, lw=0.9, ls="--", label="devizaforward csúcskitettség (97,5%)")
ax2.set_ylabel("devizaforward kitettsége", color=RED)
ax2.tick_params(axis="y", colors=RED)
ax2.set_ylim(0, 60)
ax.legend([l1, l3, l2, l4], [l.get_label() for l in (l1, l3, l2, l4)], frameon=False,
          loc="upper center", bbox_to_anchor=(0.5, -0.2), ncol=2, columnspacing=1.0, handlelength=1.8)
fig.savefig("kitettseg.pdf", bbox_inches="tight")
plt.close(fig)
print("EE irs max at t=", grid[E_irs.mean(0).argmax()], E_irs.mean(0).max(), " EE fx at T:", E_fx.mean(0)[-1])

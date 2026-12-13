# 2. hét ábrái: diverzifikáció (előadás példája), utóteszt zónák (binomiális), min-VaR portfólió
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter
from scipy.stats import norm, binom
from scipy.optimize import minimize

BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
YELLOW = "#FFC000"
plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "legend.fontsize": 7.5, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D9D9D9",
    "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
    "axes.spines.top": False, "axes.spines.right": False,
})
thou = FuncFormatter(lambda v, p: f"{v:,.0f}".replace(",", " "))
pct = lambda d: FuncFormatter(lambda v, p: f"{v*100:.{d}f}%".replace(".", ","))

# ---------------- 1. ábra: egyedi VaR-ok összege vs portfólió VaR (PKK_2, 24. dia számai)
labels = ["VaR 95%, 1 nap", "VaR 99%, 10 nap"]
mol = np.array([22575, 100967]); otp = np.array([15821, 70758]); ric = np.array([19784, 88481])
port = np.array([43410, 194152]); osszeg = np.array([58179, 260206])
fig, axs = plt.subplots(1, 2, figsize=(3.5, 2.1))
for k, ax in enumerate(axs):
    ax.bar(0, mol[k], 0.6, color=BLUE, label="MOL")
    ax.bar(0, otp[k], 0.6, bottom=mol[k], color=ORANGE, label="OTP")
    ax.bar(0, ric[k], 0.6, bottom=mol[k] + otp[k], color=GREEN, label="Richter")
    ax.bar(1, port[k], 0.6, color=GRAY, label="Portfólió")
    ax.annotate("", xy=(1, osszeg[k]), xytext=(1, port[k]),
                arrowprops=dict(arrowstyle="<->", color=RED, lw=0.9))
    ax.plot([0.3, 1.3], [osszeg[k]] * 2, color=RED, lw=0.6, ls=":")
    ax.text(1.0, osszeg[k] * 1.03, f"−{osszeg[k]-port[k]:,.0f}".replace(",", " "), color=RED,
            ha="center", fontsize=7)
    ax.set_xticks([0, 1], ["Összeg", "Portfólió"])
    ax.set_title(labels[k], fontsize=8.5)
    ax.set_ylim(0, osszeg[k] * 1.18)
    ax.yaxis.set_major_formatter(thou)
    ax.grid(axis="x", visible=False)
axs[0].set_ylabel("Ft")
h, l = axs[0].get_legend_handles_labels()
fig.legend(h, l, loc="lower center", ncol=4, frameon=False, bbox_to_anchor=(0.5, -0.04))
fig.tight_layout(rect=(0, 0.07, 1, 1), w_pad=1.0)
fig.savefig("fig_diverzifikacio.pdf", bbox_inches="tight")

# ---------------- 2. ábra: túllépések száma 250 nap alatt, p = 1% (helyes modell) + zónák
n, p = 250, 0.01
k = np.arange(0, 13)
pk = binom.pmf(k, n, p)
cols = [GREEN if x <= 4 else (YELLOW if x <= 9 else RED) for x in k]
fig, ax = plt.subplots(figsize=(3.5, 2.1))
ax.bar(k, pk, 0.75, color=cols, edgecolor="white", lw=0.3)
for x, y in zip(k[:8], pk[:8]):
    ax.text(x, y + 0.006, f"{y*100:.1f}".replace(".", ","), ha="center", fontsize=6.5)
ax.text(2.0, 0.30, f"zöld: 0–4\nP = {binom.cdf(4, n, p)*100:.1f}%".replace(".", ","), color=GREEN, ha="center", fontsize=7.5)
ax.text(7.0, 0.17, f"sárga: 5–9\nP = {(binom.cdf(9, n, p)-binom.cdf(4, n, p))*100:.1f}%".replace(".", ","), color="#B8860B", ha="center", fontsize=7.5)
ax.text(11.0, 0.08, f"piros: ≥10\nP = {(1-binom.cdf(9, n, p))*100:.2f}%".replace(".", ","), color=RED, ha="center", fontsize=7.5)
ax.set_xlabel("VaR-túllépések száma 250 napon")
ax.set_ylabel("Valószínűség")
ax.set_title("Binomiális(250; 1%): helyes 99%-os modell")
ax.set_ylim(0, 0.36)
ax.set_xticks(k)
ax.yaxis.set_major_formatter(pct(0))
ax.grid(axis="x", visible=False)
fig.tight_layout()
fig.savefig("fig_utoteszt.pdf", bbox_inches="tight")

# ---------------- 3. ábra: hatékony határ, minimális variancia és minimális VaR portfólió
mu_d = np.array([0.05, 0.13, 0.04]) / 100
s_d = np.array([2.00, 2.20, 1.14]) / 100
R = np.array([[1, .48, .30], [.48, 1, .19], [.30, .19, 1]])
T = 252
mu = mu_d * T
s = s_d * np.sqrt(T)
C = np.outer(s, s) * R
Ci = np.linalg.inv(C)
one = np.ones(3)
A, B, Cc = one @ Ci @ one, one @ Ci @ mu, mu @ Ci @ mu
D = A * Cc - B**2
m_grid = np.linspace(0.02, 0.40, 400)
sd_grid = np.sqrt((A * m_grid**2 - 2 * B * m_grid + Cc) / D)
z = norm.ppf(0.99)
f = lambda w: -(w @ mu) + z * np.sqrt(w @ C @ w)
wmv = Ci @ one / A
res = minimize(f, wmv, constraints=[{"type": "eq", "fun": lambda w: w.sum() - 1}])
wv = res.x
sd_v, mu_v = np.sqrt(wv @ C @ wv), wv @ mu
sd_m, mu_m = np.sqrt(wmv @ C @ wmv), wmv @ mu
fig, ax = plt.subplots(figsize=(3.5, 2.1))
eff = m_grid >= mu_m
ax.plot(sd_grid[eff], m_grid[eff], color=BLUE, lw=1.4, label="hatékony határ")
ax.plot(sd_grid[~eff], m_grid[~eff], color=BLUE, lw=0.9, ls="--")
for name, x, y in zip(["MOL", "OTP", "Richter"], s, mu):
    ax.plot(x, y, "o", color=GRAY, ms=3.5)
    ax.text(x + 0.004, y + 0.004, name, fontsize=7, color=GRAY, va="bottom")
xs = np.linspace(0.12, 0.215, 10)
ax.plot(xs, z * xs - res.fun, color=RED, lw=0.9, label=f"azonos VaR-ú egyenes (meredekség {z:.3f})".replace(".", ","))
ax.plot(sd_m, mu_m, "s", color=GREEN, ms=4.5, label="min. variancia")
ax.plot(sd_v, mu_v, "D", color=RED, ms=4.5, label="min. VaR (99%)")
ax.set_xlabel("Szórás (évi)")
ax.set_ylabel("Várható hozam (évi)")
ax.set_xlim(0.12, 0.40)
ax.set_ylim(0.0, 0.43)
ax.xaxis.set_major_formatter(pct(0))
ax.yaxis.set_major_formatter(pct(0))
ax.legend(loc="upper left", frameon=False, fontsize=6.8)
fig.tight_layout()
fig.savefig("fig_minvar.pdf", bbox_inches="tight")
print("minvar", wmv.round(3), mu_m, sd_m, "minVaR", wv.round(3), mu_v, sd_v, res.fun)

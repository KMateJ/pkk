# 7. hét ábrái: (1) hitelveszteség-eloszlás EL / VaR / UL, (2) historikus vs. felárból számolt intenzitás
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy.stats import norm

plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "xtick.labelsize": 8, "ytick.labelsize": 8, "legend.fontsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D9D9D9",
    "axes.edgecolor": "#595959", "axes.linewidth": 0.6, "figure.facecolor": "white",
    "axes.formatter.use_locale": False,
})
BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"


def hu(x, nd=0):
    return f"{x:.{nd}f}".replace(".", ",")


# ---------- 1. ábra: veszteségeloszlás (Vasicek-féle csődráta-eloszlás, szemléltetés) ----------
PD, rho, q = 0.02, 0.10, 0.999
x = np.linspace(1e-5, 0.20, 4000)
z = norm.ppf(x)
dens = np.sqrt((1 - rho) / rho) * np.exp(0.5 * z**2 - (np.sqrt(1 - rho) * z - norm.ppf(PD))**2 / (2 * rho))
wcdr = norm.cdf((norm.ppf(PD) + np.sqrt(rho) * norm.ppf(q)) / np.sqrt(1 - rho))

fig, ax = plt.subplots(figsize=(3.35, 1.85))
ax.plot(x * 100, dens, color=BLUE, lw=1.3)
ax.fill_between(x * 100, dens, where=x >= wcdr, color=RED, alpha=0.35, lw=0)
ax.axvline(PD * 100, color=GREEN, lw=1.0, ls="--")
ax.axvline(wcdr * 100, color=RED, lw=1.0, ls="--")
ymax = dens.max()
ax.set_ylim(0, ymax * 1.18)
ax.annotate("", xy=(PD * 100, ymax * 0.62), xytext=(wcdr * 100, ymax * 0.62),
            arrowprops=dict(arrowstyle="<->", color=GRAY, lw=0.8))
ax.text((PD + wcdr) / 2 * 100, ymax * 0.66, "tőke = UL = VaR − EL", ha="center", fontsize=7.5, color=GRAY)
ax.text(PD * 100 + 0.3, ymax * 1.06, f"EL (PD = {hu(PD*100)}%)", color=GREEN, fontsize=7.5)
ax.text(wcdr * 100 + 0.3, ymax * 0.30, f"99,9%-os VaR\n(WCDR = {hu(wcdr*100,1)}%)", color=RED, fontsize=7.5)
ax.annotate("a VaR fölötti farok: 0,1%", xy=(wcdr * 100 + 1.0, ymax * 0.004), xytext=(wcdr * 100 + 0.6, ymax * 0.12),
            color=RED, fontsize=7, arrowprops=dict(arrowstyle="->", color=RED, lw=0.7))
ax.set_xlim(0, 20)
ax.set_xlabel("Egyéves veszteségráta (csődráta, %; LGD = 100%)")
ax.set_ylabel("Sűrűségfüggvény")
fig.savefig("fig_loss_dist.pdf", bbox_inches="tight")
plt.close(fig)

# ---------- 2. ábra: Hull 17.5. táblázat – 7 éves átlagos intenzitások ----------
ratings = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC/C"]
hist = [0.073, 0.070, 0.109, 0.328, 1.330, 3.366, 10.118]
bond = [0.596, 0.728, 1.145, 2.126, 4.671, 8.017, 18.395]
idx = np.arange(len(ratings))
w = 0.38
fig, ax = plt.subplots(figsize=(3.35, 1.95))
ax.bar(idx - w / 2, hist, w, color=BLUE, label="historikus adatokból (valós világ)")
ax.bar(idx + w / 2, bond, w, color=ORANGE, label="kötvényfelárból, R = 40% (kockázatsemleges)")
ax.set_yscale("log")
ax.set_ylim(0.04, 60)
ax.set_xticks(idx)
ax.set_xticklabels(ratings)
ax.set_ylabel("Átlagos intenzitás (%/év, log skála)")
ax.set_xlabel("Minősítés")
ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, p: hu(v, 2 if v < 0.1 else (1 if v < 1 else 0))))
ax.legend(loc="upper left", frameon=False)
ax.grid(axis="x", visible=False)
fig.savefig("fig_hazard_cmp.pdf", bbox_inches="tight")
plt.close(fig)
print("WCDR", wcdr)

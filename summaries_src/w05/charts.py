# 5. het abrai: (1) VaR 99% vs ES 97,5% szorzo vastag szelu eloszlasnal, (2) SA-CCR pelda modszerenkent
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
    "axes.formatter.use_locale": False,
})
BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"


def comma(x, nd=1):
    return f"{x:.{nd}f}".replace(".", ",")


# ---------- 1. abra: egysegnyi szorasu Student-t veszteseg, VaR99 es ES97,5 sigma-szorzoja ----------
def t_var_es(nu, alpha):
    s = np.sqrt((nu - 2) / nu)                 # egysegnyi szorasra skalazas
    q = stats.t.ppf(alpha, nu)
    es = stats.t.pdf(q, nu) / (1 - alpha) * (nu + q ** 2) / (nu - 1)
    return q * s, es * s

nus = np.linspace(3, 30, 300)
var99 = np.array([t_var_es(n, 0.99)[0] for n in nus])
es975 = np.array([t_var_es(n, 0.975)[1] for n in nus])
z99 = stats.norm.ppf(0.99)
es_norm = stats.norm.pdf(stats.norm.ppf(0.975)) / 0.025

fig, ax = plt.subplots(figsize=(3.3, 2.15))
ax.plot(nus, var99, color=BLUE, lw=1.4, label="VaR 99%")
ax.plot(nus, es975, color=RED, lw=1.4, label="ES 97,5%")
ax.axhline(z99, color=BLUE, lw=0.8, ls="--")
ax.axhline(es_norm, color=RED, lw=0.8, ls=":")
ax.text(30, z99 - 0.03, f"normális: {comma(z99, 3)}σ (VaR) ≈ {comma(es_norm, 3)}σ (ES)",
        ha="right", va="top", fontsize=6.5, color=GRAY)
ax.set_xlabel("Student-t szabadságfok (kisebb = vastagabb szél)")
ax.set_ylabel("Veszteség a szórás (σ) többszöröseként")
ax.set_xlim(3, 30)
ax.set_ylim(2.1, 2.95)
ax.legend(loc="upper right", frameon=False)
ax.set_title("Azonos szórás mellett: VaR 99% vs. ES 97,5%", fontweight="bold")
fig.savefig("fig_es_vs_var.pdf", bbox_inches="tight")
plt.close(fig)

# ---------- 2. abra: SA-CCR pelda (eloadas 28. dia) -- kitettseg modszerenkent ----------
methods = ["CRR piaci\nárazás", "Eredeti\nkitettség", "Egyszerűsített\nSA-CCR", "SA-CCR"]
RC = np.array([19_786_768, 18_321_704, 18_321_703, 17_025_904]) / 1e6
PFE = np.array([5_182_988, 21_468_286, 13_930_102, 4_545_722]) / 1e6
EAD = np.array([24_969_755, 55_705_985, 45_152_527, 30_200_274]) / 1e6
RWE = np.array([23_019_120, 47_901_325, 44_227_150, 28_435_835]) / 1e6

x = np.arange(len(methods))
w = 0.2
fig, ax = plt.subplots(figsize=(3.3, 2.15))
ax.bar(x - 1.5 * w, RC, w, color=BLUE, label="RC (pótlási költség)")
ax.bar(x - 0.5 * w, PFE, w, color=ORANGE, label="PFE (jövőbeli kitettség)")
ax.bar(x + 0.5 * w, EAD, w, color=GRAY, label="EAD (kitettségérték)")
ax.bar(x + 1.5 * w, RWE, w, color=GREEN, label="RWE (kock. súlyozott)")
for xi, e in zip(x, EAD):
    ax.text(xi + 0.5 * w, e + 0.8, comma(e, 1), ha="center", va="bottom", fontsize=6)
ax.set_xticks(x)
ax.set_xticklabels(methods)
ax.set_ylabel("millió Ft")
ax.set_ylim(0, 75)
ax.grid(axis="x", visible=False)
ax.legend(loc="upper center", frameon=False, ncol=2, fontsize=6.3, columnspacing=0.8, handlelength=1.2)
ax.set_title("Ugyanaz a devizaderivatív-portfólió, négy módszer", fontweight="bold")
fig.savefig("fig_saccr.pdf", bbox_inches="tight")
plt.close(fig)

# ---------- kontroll: durationmodszer peldaja (5. handout adatai) ----------
data = [  # nev, ertek, hozam, atlagido, irany (+1 long, -1 short)
    ("K1", 250_000_000, 0.005, 0.40, +1), ("K2", 359_000_000, 0.03, 9.34, +1),
    ("K3", 75_000_000, 0.006, 0.75, -1), ("F1", 153_000_000, 0.012, 1.50, +1),
    ("F2", 95_000_000, 0.015, 2.40, -1), ("K4", 134_500_000, 0.022, 5.30, -1),
    ("K5", 53_628_000, 0.006, 0.85, -1)]
zones = {1: 0.01, 2: 0.0085, 3: 0.007}
L = {1: 0, 2: 0, 3: 0}; S = {1: 0, 2: 0, 3: 0}
for n, v, y, d, sgn in data:
    md = d / (1 + y)
    z = 1 if md <= 1 else (2 if md <= 3.6 else 3)
    wp = v * md * zones[z]
    (L if sgn > 0 else S)[z] += wp
    print(n, round(md, 3), z, round(wp))
matched = {z: min(L[z], S[z]) for z in zones}
res = {z: L[z] - S[z] for z in zones}
print("matched", matched, "res", res)

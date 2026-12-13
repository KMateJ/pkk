# 8. hét ábrái: (1a) WCDR vs PD különböző rho mellett, (1b) IRB vállalati kockázati súly vs PD,
# (2) Merton-modell: eszközérték-pályák, csődpont, a lejáratkori eszközérték eloszlása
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
    "mathtext.fontset": "custom", "mathtext.rm": "Calibri", "mathtext.it": "Calibri:italic",
})
BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
N, Ni = norm.cdf, norm.ppf
fmt = matplotlib.ticker.FuncFormatter(lambda v, p: f"{v:g}".replace(".", ","))


def wcdr(pd, rho, q=0.999):
    return N((Ni(pd) + np.sqrt(rho) * Ni(q)) / np.sqrt(1 - rho))


def rho_corp(pd):
    return 0.12 * (1 - np.exp(-50 * pd)) / (1 - np.exp(-50)) + 0.24 * (1 - (1 - np.exp(-50 * pd)) / (1 - np.exp(-50)))


pd = np.linspace(0.0003, 0.10, 600)

# ---------- 1. ábra: két panel ----------
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.9, 2.25))
for rho, col, lab in [(0.04, GREEN, "ρ = 0,04 (rulírozó lakossági)"), (0.15, ORANGE, "ρ = 0,15 (lakóingatlan-hitel)"),
                      (0.24, RED, "ρ = 0,24")]:
    ax1.plot(pd * 100, wcdr(pd, rho) * 100, color=col, lw=1.2, label=lab)
ax1.plot(pd * 100, wcdr(pd, rho_corp(pd)) * 100, color=BLUE, lw=1.4, ls="--", label="vállalati: ρ(PD) 0,24 → 0,12")
ax1.plot(pd * 100, pd * 100, color=GRAY, lw=0.8, ls=":", label="ρ = 0 (WCDR = PD)")
ax1.set_xlim(0, 10)
ax1.set_ylim(0, 60)
ax1.set_xlabel("PD (%)")
ax1.set_ylabel("WCDR, 1 év, 99,9% (%)")
ax1.legend(loc="upper left", frameon=False, fontsize=7)
ax1.xaxis.set_major_formatter(fmt)
ax1.set_title("(a) Legrosszabb esetbeli csődráta", loc="left", fontsize=8.5)

# (b) vállalati kitettség, alap IRB: LGD = 45%, M = 2,5 év, 1,06-os szorzóval
b = (0.11852 - 0.05478 * np.log(pd))**2
MA = 1 / (1 - 1.5 * b)
lgd = 0.45
K_ul = lgd * (wcdr(pd, rho_corp(pd)) - pd) * MA * 1.06
K_el = lgd * pd
ax2.plot(pd * 100, K_ul * 100, color=BLUE, lw=1.4, label="tőke = UL (WCDR − PD) · LGD · MA · 1,06")
ax2.plot(pd * 100, K_el * 100, color=GREEN, lw=1.2, ls=":", label="EL = PD · LGD")
ax2.axhline(8, color=GRAY, lw=0.9, ls="--", label="8% tőke = 100%-os kockázati súly")
ax2.set_xlim(0, 10)
ax2.set_ylim(0, 25)
ax2.set_xlabel("PD (%)")
ax2.set_ylabel("A kitettség (EAD) %-ában")
ax2.xaxis.set_major_formatter(fmt)
ax2b = ax2.twinx()
ax2b.set_ylim(0, 25 * 12.5)
ax2b.set_ylabel("Kockázati súly = 12,5 · tőke (%)", color=GRAY)
ax2b.grid(False)
ax2.legend(loc="upper left", frameon=False, fontsize=7)
ax2.set_title("(b) Vállalati kitettség, LGD = 45%, M = 2,5", loc="left", fontsize=8.5)
fig.tight_layout(w_pad=1.5)
fig.savefig("fig_wcdr_irb.pdf", bbox_inches="tight")
plt.close(fig)

# ---------- 3. ábra: Vasicek-féle csődráta-eloszlás; feltételes (PIT) PD a közös tényező függvényében ----------
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.9, 2.1))
PD0 = 0.01
x = np.linspace(1e-5, 0.25, 3000)
zx = Ni(x)
for rho, col in [(0.05, GREEN), (0.15, ORANGE), (0.24, RED)]:
    exc = 1 - N((np.sqrt(1 - rho) * zx - Ni(PD0)) / np.sqrt(rho))
    w = wcdr(PD0, rho)
    ax1.plot(x * 100, exc * 100, color=col, lw=1.2, label=f"ρ = {rho:.2f}".replace(".", ",") + f": WCDR = {w*100:.1f}%".replace(".", ","))
    ax1.plot([w * 100, w * 100], [0.001, 0.1], color=col, lw=0.8, ls="--")
ax1.axhline(0.1, color=GRAY, lw=0.8, ls=":")
ax1.text(20.5, 0.13, "0,1%", fontsize=7, color=GRAY)
ax1.set_yscale("log")
ax1.set_xlim(0, 25)
ax1.set_ylim(0.005, 100)
ax1.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, p: f"{v:g}".replace(".", ",")))
ax1.set_xlabel("Portfólió-csődráta egy év alatt, x (%)")
ax1.set_ylabel("P(csődráta > x) (%, log)")
ax1.legend(loc="upper right", frameon=False, fontsize=7)
ax1.set_title("(a) A csődráta eloszlásának farka, PD = 1%", loc="left", fontsize=8.5)

F = np.linspace(-3.6, 3, 400)
rho = 0.15
pdF = N((Ni(PD0) - np.sqrt(rho) * F) / np.sqrt(1 - rho))
ax2.plot(F, pdF * 100, color=BLUE, lw=1.4, label="PIT PD(F), ρ = 0,15")
ax2.axhline(PD0 * 100, color=GRAY, lw=0.9, ls=":", label="TTC PD = E[PD(F)] = 1%")
Fw = -Ni(0.999)
ax2.plot([Fw], [wcdr(PD0, rho) * 100], "o", color=RED, ms=4)
ax2.annotate(f"WCDR = PD(F = −3,09) = {wcdr(PD0, rho)*100:.1f}%".replace(".", ","), xy=(Fw, wcdr(PD0, rho) * 100),
             xytext=(-1.9, 11.3), fontsize=7, color=RED, arrowprops=dict(arrowstyle="->", color=RED, lw=0.7))
ax2.text(0.9, 3.0, "recesszió ←   F   → fellendülés", fontsize=7, color=GRAY, ha="center")
ax2.set_xlim(-3.6, 3)
ax2.set_ylim(0, 13)
ax2.set_xlabel("Közös (szisztematikus) tényező, F")
ax2.set_ylabel("Feltételes PD (%)")
ax2.xaxis.set_major_formatter(fmt)
ax2.legend(loc="center right", frameon=False, fontsize=7)
ax2.set_title("(b) TTC vs. PIT PD a Vasicek-modellben", loc="left", fontsize=8.5)
fig.tight_layout(w_pad=1.5)
fig.savefig("fig_vasicek_ttc.pdf", bbox_inches="tight")
plt.close(fig)

# ---------- 2. ábra: Merton-modell ----------
A0, sA, D, T, mu, r = 12.40, 0.2123, 10.0, 1.0, 0.10, 0.05
rng = np.random.default_rng(7)
n_steps = 250
t = np.linspace(0, T, n_steps + 1)
fig, ax = plt.subplots(figsize=(3.6, 2.35))
for k in range(7):
    z = rng.standard_normal(n_steps)
    path = A0 * np.exp(np.concatenate([[0], np.cumsum((mu - 0.5 * sA**2) * (T / n_steps) + sA * np.sqrt(T / n_steps) * z)]))
    col = RED if path[-1] < D else BLUE
    ax.plot(t, path, color=col, lw=0.7, alpha=0.85)
# várható pálya
ax.plot(t, A0 * np.exp(mu * t), color="black", lw=1.0, ls="--")
ax.axhline(D, color=RED, lw=1.1)
ax.text(0.02, 5.5, "vízszintes piros vonal: csődpont, D = 10", color=RED, fontsize=7.5)
# lejáratkori lognormális sűrűség oldalra fordítva
y = np.linspace(5, 22, 500)
m = np.log(A0) + (mu - 0.5 * sA**2) * T
s = sA * np.sqrt(T)
f = norm.pdf((np.log(y) - m) / s) / (y * s)
scale = 0.32 / f.max()
ax.plot(T + f * scale, y, color=GRAY, lw=1.0)
ax.fill_betweenx(y[y <= D], T, T + f[y <= D] * scale, color=RED, alpha=0.35, lw=0)
DD = (np.log(A0 / D) + (mu - 0.5 * sA**2) * T) / s
ax.annotate("", xy=(T + 0.03, D), xytext=(T + 0.03, np.exp(m)), arrowprops=dict(arrowstyle="<->", color="black", lw=0.8))
ax.text(T + 0.06, (D + np.exp(m)) / 2 + 0.4, f"DD = {DD:.2f} szórás".replace(".", ","), fontsize=7.5)
ax.text(T + 0.06, 7.0, f"EDF = N(−DD)\n= {N(-DD)*100:.1f}%".replace(".", ","), fontsize=7.5, color=RED)
ax.axvline(T, color=GRAY, lw=0.6)
ax.set_xlim(0, 1.42)
ax.set_ylim(5, 22)
ax.set_xticks([0, 0.25, 0.5, 0.75, 1.0])
ax.xaxis.set_major_formatter(fmt)
ax.set_xlabel("Idő (év)")
ax.set_ylabel("Eszközérték A")
ax.text(0.02, 20.6, r"$A_0$ = 12,40;  $\sigma_A$ = 21,23%;  $\mu$ = 10%", fontsize=7.5, color=GRAY)
fig.savefig("fig_merton.pdf", bbox_inches="tight")
plt.close(fig)
print("DD", DD, "EDF", N(-DD), "RW at 1%", 12.5 * lgd * (wcdr(0.01, rho_corp(0.01)) - 0.01) / (1 - 1.5 * (0.11852 - 0.05478 * np.log(0.01))**2) * 1.06)

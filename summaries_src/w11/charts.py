# 11. hét ábrái: (1) bázeli IRRBB-sokkok + a handout banki könyvi CF-jének EVE-változása,
#                (2) fordított stresszteszt: opciós portfólió értékváltozása (S, sigma) függvényében
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter
from scipy.stats import norm

BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "legend.fontsize": 7.2, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D9D9D9",
    "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
    "axes.spines.top": False, "axes.spines.right": False,
})


def comma(fmt):
    return FuncFormatter(lambda v, p: fmt.format(v).replace(".", ",").replace("-", "−"))


# ---------------------------------------------------------------- 1. ábra: IRRBB
# Handout 2. feladat: banki könyvi nettó CF (M EUR) és benchmark zérókupon-hozamok
t = np.array([0.5, 1, 1.5, 2, 2.5, 3.5, 4.5, 5.5, 6.5])
cf = np.array([-3.0, 5.0, 0.5, 6.0, 1.0, -5.0, -3.0, -2.0, 10.5])
T = np.array([0.25, 0.5, 1, 3, 5, 10])
R = np.array([1.0, 1.5, 2.0, 3.0, 3.5, 5.0]) / 100
z = np.interp(t, T, R)                       # lineáris interpoláció

# sokkparaméterek (bp) a szemináriumi példából (EUR): párhuzamos 225, rövid 350, hosszú 200
P, S, L = 225, 350, 200


def shocks(tt):
    sh = S * np.exp(-tt / 4)                 # rövid kamatsokk
    lo = L * (1 - np.exp(-tt / 4))           # hosszú kamatsokk
    return {
        "Párhuzamos fel": np.full_like(tt, P, dtype=float),
        "Párhuzamos le": np.full_like(tt, -P, dtype=float),
        "Rövid fel": sh, "Rövid le": -sh,
        "Meredekebb": -0.65 * np.abs(sh) + 0.9 * np.abs(lo),
        "Laposabb": 0.8 * np.abs(sh) - 0.6 * np.abs(lo),
    }


def pv(rates):
    return float(np.sum(cf / (1 + rates) ** t))   # éves kamatos kamat


base = pv(z)
sc_t = shocks(t)
dEVE = {k: pv(z + v / 1e4) - base for k, v in sc_t.items()}
print("PV bázis:", round(base, 4))
for k, v in dEVE.items():
    print(f"  {k:15s} {v:+.4f}")

cols = {"Párhuzamos fel": RED, "Párhuzamos le": BLUE, "Rövid fel": ORANGE,
        "Rövid le": GREEN, "Meredekebb": GRAY, "Laposabb": "#7F6084"}
styles = {"Párhuzamos fel": "-", "Párhuzamos le": "-", "Rövid fel": "--",
          "Rövid le": "--", "Meredekebb": "-.", "Laposabb": ":"}

fig, axs = plt.subplots(1, 3, figsize=(7.2, 1.95), gridspec_kw={"width_ratios": [1, 0.36, 1.05]})
axs[1].axis("off")
axs = [axs[0], axs[2], axs[1]]
ax = axs[0]
tt = np.linspace(0, 10, 300)
for k, v in shocks(tt).items():
    ax.plot(tt, v, color=cols[k], ls=styles[k], lw=1.1, label=k)
ax.axhline(0, color="black", lw=0.5)
ax.set_xlabel("Lejárat (év)")
ax.set_ylabel("Kamatsokk (bp)")
ax.set_title("(a) Bázeli IRRBB-sokkok (EUR)", loc="left")
ax.set_xlim(0, 10)
h, lb = ax.get_legend_handles_labels()
axs[2].legend(h, lb, ncol=1, frameon=False, loc="center left", bbox_to_anchor=(-0.08, 0.5),
              handlelength=2.2)
ax.set_ylim(-400, 400)

ax = axs[1]
names = list(dEVE.keys())
vals = [dEVE[k] for k in names]
bars = ax.bar(range(len(names)), vals, color=[RED if v < 0 else GREEN for v in vals], width=0.6)
for i, v in enumerate(vals):
    ax.text(i, v + (0.03 if v >= 0 else -0.03), f"{v:+.2f}".replace(".", ",").replace("-", "−"),
            ha="center", va="bottom" if v >= 0 else "top", fontsize=7)
ax.axhline(0, color="black", lw=0.5)
ax.set_xticks(range(len(names)))
short = {"Párhuzamos fel": "Párh.\nfel", "Párhuzamos le": "Párh.\nle", "Rövid fel": "Rövid\nfel",
         "Rövid le": "Rövid\nle", "Meredekebb": "Mere-\ndekebb", "Laposabb": "Lapo-\nsabb"}
ax.set_xticklabels([short[n] for n in names], fontsize=7)
ax.set_ylabel("ΔEVE (M EUR)")
ax.yaxis.set_major_formatter(comma("{:.1f}"))
ax.set_ylim(-1.0, 1.15)
ax.set_title(f"(b) ΔEVE (bázis PV = {base:.2f} M EUR)".replace(".", ","), loc="left")
ax.grid(axis="x", visible=False)
fig.tight_layout(w_pad=0.6)
fig.savefig("fig_irrbb.pdf", bbox_inches="tight")
fig.savefig("fig_irrbb.png", dpi=110, bbox_inches="tight")
plt.close(fig)

# ---------------------------------------------------------------- 2. ábra: fordított stresszteszt
pos = [(250, 50, 1.0), (-125, 60, 1.5), (-75, 40, 0.8), (-50, 55, 0.5)]   # ezer db, K, T
r = 0.03


def call(Sx, K, TT, s):
    d1 = (np.log(Sx / K) + (r + s * s / 2) * TT) / (s * np.sqrt(TT))
    d2 = d1 - s * np.sqrt(TT)
    return Sx * norm.cdf(d1) - K * np.exp(-r * TT) * norm.cdf(d2)


def V(Sx, s):
    return sum(n * call(Sx, K, TT, s) for n, K, TT in pos)   # ezer USD


V0 = V(50.0, 0.20)
Sg = np.linspace(40, 60, 401)
sg = np.linspace(0.10, 0.30, 401)
SS, GG = np.meshgrid(Sg, sg)
PL = V(SS, GG) - V0
i = np.unravel_index(PL.argmin(), PL.shape)
mask = GG >= 0.20 - 1e-12
j = np.unravel_index(np.where(mask, PL, np.inf).argmin(), PL.shape)
from scipy.optimize import minimize_scalar
o1 = minimize_scalar(lambda x: V(x, 0.10) - V0, bounds=(40, 60), method="bounded", options={"xatol": 1e-6})
o2 = minimize_scalar(lambda x: V(x, 0.20) - V0, bounds=(40, 60), method="bounded", options={"xatol": 1e-6})
print("pontos: sigma=10%:", round(o1.x, 3), round(o1.fun, 3), "| sigma=20%:", round(o2.x, 3), round(o2.fun, 3))
print("V0 =", round(V0, 2), "| legrosszabb:", SS[i], GG[i], round(PL[i], 2),
      "| sigma>=20%:", SS[j], GG[j], round(PL[j], 2))

fig, ax = plt.subplots(figsize=(3.45, 2.45))
lv = np.arange(-300, 351, 50)
cs = ax.contourf(SS, GG * 100, PL, levels=lv, cmap="RdYlGn", extend="both")
cl = ax.contour(SS, GG * 100, PL, levels=[0], colors="black", linewidths=0.7)
cb = fig.colorbar(cs, ax=ax, pad=0.02)
cb.set_label("Értékváltozás (ezer USD)", fontsize=7.5)
cb.ax.tick_params(labelsize=7)
cb.ax.yaxis.set_major_formatter(comma("{:.0f}"))
ax.plot(50, 20, "o", color="black", ms=4)
ax.annotate("kiinduló pont\n(50; 20%)", (50, 20), (51.5, 24.5), fontsize=7,
            arrowprops=dict(arrowstyle="->", lw=0.6))
ax.plot(o1.x, 10, "X", color=RED, ms=7, mec="white", mew=0.5, clip_on=False, zorder=5)
ax.annotate(f"legrosszabb: S = {o1.x:.2f}, σ = 10%\nveszteség: {-o1.fun:.1f}".replace(".", ","),
            (o1.x, 10), (40.6, 13.5), fontsize=7, color="black", bbox=dict(fc="white", ec="none", alpha=0.75, pad=0.8),
            arrowprops=dict(arrowstyle="->", lw=0.6))
ax.plot(o2.x, 20, "X", color=BLUE, ms=6, mec="white", mew=0.5, zorder=5)
ax.annotate(f"σ ≥ 20% esetén: S = {o2.x:.2f}\nveszteség: {-o2.fun:.1f}".replace(".", ","),
            (o2.x, 20), (40.6, 26.2), fontsize=7, color="black", bbox=dict(fc="white", ec="none", alpha=0.75, pad=0.8),
            arrowprops=dict(arrowstyle="->", lw=0.6))
ax.set_xlabel("Alaptermék árfolyama, S (USD)")
ax.set_ylabel("Volatilitás, σ (%)")
ax.set_yticks([10, 15, 20, 25, 30])
ax.grid(False)
fig.tight_layout()
fig.savefig("fig_reverse.pdf", bbox_inches="tight")
fig.savefig("fig_reverse.png", dpi=110, bbox_inches="tight")
plt.close(fig)

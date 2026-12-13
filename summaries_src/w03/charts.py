# 3. hét ábrái: árfolyam-hozam görbe (duration, konvexitás), cash-flow mapping (alfa), relatív VaR vs D*
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

KEK, PIROS, ZOLD, NARANCS, SZURKE = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8, "axes.titlesize": 8.5, "axes.labelsize": 8,
    "legend.fontsize": 7, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D0D0D0",
    "axes.linewidth": 0.6, "axes.edgecolor": SZURKE, "figure.facecolor": "white",
    "axes.formatter.use_locale": False,
})


def vesszo(ax, fmt_x="{:.0f}", fmt_y="{:.0f}"):
    """Tizedesvessző a tengelyfeliratokon."""
    from matplotlib.ticker import FuncFormatter
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, p: fmt_x.format(v).replace(".", ",")))
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, p: fmt_y.format(v).replace(".", ",")))


W, H = 2.35, 1.85

# --- 1. ábra: 10 éves elemi kötvény (névérték 100), y0 = 6% folytonos hozam -----------------------
T, y0 = 10.0, 0.06
B0 = 100 * np.exp(-y0 * T)
D, C = T, T ** 2          # elemi kötvény: D = T, C = T^2 (folytonos hozam)
ys = np.linspace(0.0, 0.14, 200)
dy = ys - y0
fig, ax = plt.subplots(figsize=(W, H))
ax.plot(ys * 100, 100 * np.exp(-ys * T), color=KEK, lw=1.4, label="Pontos árfolyam")
ax.plot(ys * 100, B0 * (1 - D * dy), color=PIROS, lw=1.0, ls="--", label="Duration (érintő)")
ax.plot(ys * 100, B0 * (1 - D * dy + 0.5 * C * dy ** 2), color=ZOLD, lw=1.1, ls=":",
        label="Duration + konvexitás")
ax.plot([y0 * 100], [B0], "o", color=SZURKE, ms=3)
ax.annotate("$y_0$ = 6%, B = 54,9\nD = 10, C = 100", xy=(6, B0), xytext=(7.3, 78),
            fontsize=6.8, color=SZURKE, arrowprops=dict(arrowstyle="-", color=SZURKE, lw=0.5))
ax.set_xlabel("Hozam, y (%, folytonos)")
ax.set_ylabel("Kötvényárfolyam, B")
ax.set_xlim(0, 14)
ax.set_ylim(0, 105)
ax.set_xticks([0, 2, 4, 6, 8, 10, 12, 14])
ax.legend(loc="lower left", frameon=False, handlelength=2.2)
vesszo(ax)
fig.savefig("fig_arfolyam_hozam.pdf", bbox_inches="tight")
plt.close(fig)

# --- 2. ábra: cash-flow mapping, Hull 6,5 éves példa ----------------------------------------------
s1, s2, rho = 0.50, 0.58, 0.6
st = s1 + (6.5 - 5) / 2 * (s2 - s1)
al = np.linspace(-0.25, 1.45, 300)
sd = np.sqrt(al ** 2 * s1 ** 2 + (1 - al) ** 2 * s2 ** 2 + 2 * rho * al * (1 - al) * s1 * s2)
a = s1 ** 2 + s2 ** 2 - 2 * rho * s1 * s2
b = 2 * rho * s1 * s2 - 2 * s2 ** 2
cc = s2 ** 2 - st ** 2
r1 = (-b - np.sqrt(b * b - 4 * a * cc)) / (2 * a)
r2 = (-b + np.sqrt(b * b - 4 * a * cc)) / (2 * a)
fig, ax = plt.subplots(figsize=(W, H))
ax.axvspan(0, 1, color=KEK, alpha=0.07, lw=0)
ax.plot(al, sd, color=KEK, lw=1.4, label=r"$\sigma(\alpha)$: leképezett pozíció")
ax.axhline(st, color=PIROS, lw=1.0, ls="--", label="cél: σ(6,5 év) = 0,56%")
ax.plot([r1], [st], "o", color=ZOLD, ms=4, zorder=5)
ax.plot([r2], [st], "o", mfc="white", mec=SZURKE, ms=4, zorder=5)
ax.annotate(r"$\alpha$=0,074" + "\n(elfogadott gyök)", xy=(r1, st), xytext=(-0.2, 0.458), fontsize=6.8,
            color=ZOLD, arrowprops=dict(arrowstyle="-", color=ZOLD, lw=0.5))
ax.annotate(r"$\alpha$=1,288" + "\n(elvetett)", xy=(r2, st), xytext=(1.0, 0.585), fontsize=6.8,
            color=SZURKE, arrowprops=dict(arrowstyle="-", color=SZURKE, lw=0.5))
ax.set_xlabel(r"$\alpha$ (a PV 5 éves csúcspontra jutó hányada)")
ax.set_ylabel("Napi árfolyam-volatilitás (%)")
ax.set_xlim(-0.25, 1.45)
ax.set_ylim(0.44, 0.66)
ax.legend(loc="upper center", frameon=False, ncol=1, bbox_to_anchor=(0.5, 1.02))
vesszo(ax, "{:.1f}", "{:.2f}")
fig.savefig("fig_cf_mapping.pdf", bbox_inches="tight")
plt.close(fig)

# --- 3. ábra: relatív éves VaR (95%) a mód. átlagidő függvényében (szeminárium 2. feladat) ------------
Ds = np.array([0.93, 1.78, 2.59, 3.99, 5.21, 6.71, 11.26])
sg = np.array([1.17, 1.24, 1.24, 1.18, 1.12, 1.05, 0.94])
fig, ax = plt.subplots(figsize=(W, H))
xx = np.linspace(0, 12, 50)
ax.plot(xx, 1.645 * xx * 1.17, color=SZURKE, lw=1.0, ls="--", label=r"állandó szórás (1,17%/év)")
ax.plot(Ds, 1.645 * Ds * sg, "o-", color=KEK, lw=1.3, ms=3, label="lejárattól függő szórás")
for d, v, m in zip(Ds, 1.645 * Ds * sg, [1, 2, 3, 5, 7, 10, 30]):
    if m in (2, 5, 10, 30):
        dx = -1.3 if m == 30 else 0.3
        ax.annotate(f"{m} év", xy=(d, v), xytext=(d + dx, v - 2.4), fontsize=6.5, color=KEK)
ax.set_xlabel(r"Módosított átlagidő, $D^*$ (év)")
ax.set_ylabel("Éves relatív VaR, 95% (%)")
ax.set_xlim(0, 12)
ax.set_ylim(0, 23)
ax.set_xticks([0, 2, 4, 6, 8, 10, 12])
ax.legend(loc="upper left", frameon=False)
vesszo(ax)
fig.savefig("fig_var_dstar.pdf", bbox_inches="tight")
plt.close(fig)
print("kesz", r1, r2)

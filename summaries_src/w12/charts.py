# 12. hét ábrája: mag-periféria szerkezet egy 12 csúcsú játékhálózaton
# (a) hálózat, (b) szomszédsági mátrix az ideális blokkszerkezettel és a hibákkal,
# (c) folytonos (szimmetrikus) magsági mutató: numerikus minimalizálás vs. sajátvektoros közelítés
import itertools
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
from matplotlib.lines import Line2D
from scipy.optimize import minimize

BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "legend.fontsize": 7.2, "xtick.labelsize": 7, "ytick.labelsize": 7,
    "axes.grid": False, "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
})

# ---------------------------------------------------------------- játékhálózat (irányítatlan)
n = 12
core = [0, 1, 2, 3]
edges = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3),                 # mag-mag; (2,3) hiányzik
         (4, 0), (5, 0), (5, 1), (6, 1), (7, 1), (7, 2), (8, 2), (9, 2), (9, 3),
         (10, 3), (11, 3), (11, 0),                                # mag-periféria
         (6, 7)]                                                   # periféria-periféria
A = np.zeros((n, n), int)
for i, j in edges:
    A[i, j] = A[j, i] = 1

# diszkrét modell: hibák = hiányzó mag-mag + meglévő periféria-periféria kapcsolatok (kimerítő keresés)
res = []
for mask in range(1 << n):
    C = [i for i in range(n) if mask >> i & 1]
    P = [i for i in range(n) if not mask >> i & 1]
    e = sum(1 - A[i, j] for i, j in itertools.combinations(C, 2)) + \
        sum(A[i, j] for i, j in itertools.combinations(P, 2))
    res.append((int(e), len(C), tuple(c + 1 for c in C)))
res.sort()
print("legjobb partíciók (hiba, magméret, mag):", res[:3])

# folytonos szimmetrikus modell: min sum_{i!=j} (a_ij - c_i c_j)^2, 0 <= c_i <= 1
# (a szemináriumi megoldás, CP-megoldás.xlsx, Solverrel 0 és 1 közé korlátozza a magsági mutatót)
off = ~np.eye(n, dtype=bool)
obj = lambda c: (((A - np.outer(c, c)) ** 2)[off]).sum()
opt = minimize(obj, np.full(n, 0.5), method="L-BFGS-B", bounds=[(0, 1)] * n)
c_num = opt.x
w, v = np.linalg.eigh(A.astype(float))
c_eig = np.abs(v[:, -1]) * np.sqrt(w[-1])                         # sqrt(lambda_1) * v_1
print("c (numerikus):", np.round(c_num, 2), "SSE =", round(opt.fun, 2))
print("c (sajátvektor):", np.round(c_eig, 2), "SSE =", round(obj(c_eig), 2))
print("fokszám:", A.sum(1))

fig, axs = plt.subplots(1, 3, figsize=(7.2, 2.45), gridspec_kw={"width_ratios": [1, 1, 1.15]})

# (a) hálózat
ax = axs[0]
ang = {0: 45, 1: 135, 2: 225, 3: 315, 4: 20, 5: 90, 6: 128, 7: 165, 8: 205, 9: 270, 10: 315, 11: 355}
pos = {}
for k, a in ang.items():
    rad = 0.5 if k in core else 1.25
    pos[k] = (rad * np.cos(np.radians(a)), rad * np.sin(np.radians(a)))
for i, j in edges:
    x = [pos[i][0], pos[j][0]]
    y = [pos[i][1], pos[j][1]]
    if i in core and j in core:
        ax.plot(x, y, color=BLUE, lw=1.6, zorder=1)
    elif i in core or j in core:
        ax.plot(x, y, color=GRAY, lw=0.8, zorder=1)
    else:
        ax.plot(x, y, color=RED, lw=1.2, ls="--", zorder=1)
ax.plot([pos[2][0], pos[3][0]], [pos[2][1], pos[3][1]], color=RED, lw=1.2, ls=":", zorder=1)
for k, (x, y) in pos.items():
    ax.scatter(x, y, s=150 if k in core else 95, color=BLUE if k in core else "white",
               edgecolor=BLUE if k in core else GRAY, lw=1, zorder=2)
    ax.text(x, y, str(k + 1), ha="center", va="center", fontsize=6.8,
            color="white" if k in core else "black", zorder=3)
ax.set_xlim(-1.5, 1.5)
ax.set_ylim(-1.5, 1.5)
ax.set_aspect("equal")
ax.axis("off")
ax.set_title("(a) Hálózat: mag (kék) és periféria", loc="left")
hl = [Line2D([], [], color=RED, ls="--", lw=1.2), Line2D([], [], color=RED, ls=":", lw=1.2)]
ax.legend(hl, ["P–P él (hiba)", "hiányzó M–M él (hiba)"], loc="lower center",
          bbox_to_anchor=(0.5, -0.2), ncol=1, frameon=False, handlelength=2)

# (b) szomszédsági mátrix + ideális blokkok
ax = axs[1]
k = len(core)
ax.add_patch(Rectangle((-0.5, -0.5), k, k, color="#DCE6F5", zorder=0))
ax.add_patch(Rectangle((k - 0.5, -0.5), n - k, k, color="#EFEFEF", zorder=0))
ax.add_patch(Rectangle((-0.5, k - 0.5), k, n - k, color="#EFEFEF", zorder=0))
for i in range(n):
    for j in range(n):
        if i == j:
            continue
        both_core = i in core and j in core
        both_per = i not in core and j not in core
        if A[i, j]:
            col = RED if both_per else BLUE
            ax.add_patch(Rectangle((j - 0.42, i - 0.42), 0.84, 0.84, color=col, zorder=2))
        elif both_core:
            ax.add_patch(Rectangle((j - 0.38, i - 0.38), 0.76, 0.76, fill=False, ec=RED, lw=1.0, zorder=2))
ax.axhline(k - 0.5, color="black", lw=0.8)
ax.axvline(k - 0.5, color="black", lw=0.8)
ax.set_xlim(-0.5, n - 0.5)
ax.set_ylim(n - 0.5, -0.5)
ax.set_xticks(range(n))
ax.set_xticklabels([str(i + 1) for i in range(n)])
ax.set_yticks(range(n))
ax.set_yticklabels([str(i + 1) for i in range(n)])
ax.tick_params(length=0, pad=1.5)
ax.set_aspect("equal")
ax.text(7.5, 10.3, "P–P blokk\n(ideálisan üres)", ha="center", va="center", fontsize=6.8, color=GRAY,
        zorder=1)
for t, xx in (("M", 1.5), ("P", 7.5)):
    col = BLUE if t == "M" else GRAY
    ax.text(xx, -1.0, t, ha="center", va="bottom", fontsize=7.5, fontweight="bold", color=col)
    ax.text(-1.5, xx, t, ha="right", va="center", fontsize=7.5, fontweight="bold", color=col)
ax.set_title("(b) Szomszédsági mátrix", loc="left", pad=12)

# (c) folytonos magsági mutató
ax = axs[2]
x = np.arange(n)
ax.bar(x, c_num, color=[BLUE if i in core else "#BFBFBF" for i in range(n)], width=0.65,
       label=r"numerikus min. ($0\leq c_i\leq 1$)")
ax.plot(x, c_eig, "o", ms=3.5, color=ORANGE, label=r"$\sqrt{\lambda_1}\,v_1$ (sajátvektor)")
ax.set_xticks(x)
ax.set_xticklabels([str(i + 1) for i in range(n)])
ax.set_xlabel("Csúcs (bank)")
ax.set_ylabel("Magsági mutató, $c_i$")
ax.grid(axis="y", lw=0.4, color="#D9D9D9")
ax.set_axisbelow(True)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.yaxis.set_major_formatter(plt.FuncFormatter(lambda v, p: f"{v:.1f}".replace(".", ",")))
ax.legend(frameon=False, loc="upper right")
ax.set_ylim(0, 1.55)
ax.set_title("(c) Folytonos modell: $c_i$", loc="left")

fig.tight_layout(w_pad=0.8)
fig.savefig("fig_core_periphery.pdf", bbox_inches="tight")
fig.savefig("fig_core_periphery.png", dpi=110, bbox_inches="tight")
plt.close(fig)

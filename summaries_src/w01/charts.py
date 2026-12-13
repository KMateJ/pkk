# 1. hét ábrái: veszteségeloszlás VaR/ES, azonos VaR eltérő ES, GBM pályák, spektrál súlyok
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy.stats import norm

BLUE, RED, GREEN, ORANGE, GRAY = "#4472C4", "#C00000", "#70AD47", "#ED7D31", "#595959"
plt.rcParams.update({
    "font.family": "Calibri", "font.size": 8.5, "axes.titlesize": 9, "axes.labelsize": 8.5,
    "legend.fontsize": 7.5, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5,
    "axes.grid": True, "grid.linewidth": 0.4, "grid.color": "#D9D9D9",
    "axes.linewidth": 0.6, "figure.facecolor": "white", "axes.facecolor": "white",
    "axes.formatter.use_locale": False, "axes.spines.top": False, "axes.spines.right": False,
})

def comma(ax, fmt="{:.0f}", axis="both"):
    from matplotlib.ticker import FuncFormatter
    f = FuncFormatter(lambda v, p: fmt.format(v).replace(".", ","))
    if axis in ("x", "both"):
        ax.xaxis.set_major_formatter(f)
    if axis in ("y", "both"):
        ax.yaxis.set_major_formatter(f)

# ---------------- 1. ábra: (a) normális veszteség, VaR és ES; (b) azonos VaR, eltérő ES
alpha = 0.99
Y = norm.ppf(alpha)
es_n = norm.pdf(Y) / (1 - alpha)

fig, axs = plt.subplots(1, 2, figsize=(7.0, 2.25))
x = np.linspace(-4, 4, 800)
ax = axs[0]
ax.plot(x, norm.pdf(x), color=BLUE, lw=1.2)
xt = x[x >= Y]
ax.fill_between(xt, norm.pdf(xt), color=RED, alpha=0.35, lw=0)
ax.axvline(Y, color=RED, lw=1)
ax.axvline(es_n, color=ORANGE, lw=1, ls="--")
ax.annotate(f"VaR = {Y:.3f}".replace(".", ","), xy=(Y, 0.30), xytext=(0.55, 0.33), fontsize=7.5,
            color=RED, arrowprops=dict(arrowstyle="->", color=RED, lw=0.6))
ax.annotate(f"ES = {es_n:.3f}".replace(".", ","), xy=(es_n, 0.20), xytext=(2.85, 0.25), fontsize=7.5,
            color=ORANGE, arrowprops=dict(arrowstyle="->", color=ORANGE, lw=0.6))
ax.text(2.95, 0.045, "1%", color=RED, fontsize=7.5)
ax.set_xlabel("Veszteség (szórásegységben; nyereség = negatív veszteség)")
ax.set_ylabel("Sűrűségfüggvény")
ax.set_title("(a) N(0,1) veszteség, 99%-os VaR és ES")
ax.set_ylim(0, 0.43)
comma(ax, "{:.1f}", "y")

# (b) két veszteségeloszlás azonos 99%-os VaR-ral
ax = axs[1]
p_tail, m_tail, s_tail = 0.009, 8.0, 0.30         # ritka, nagy veszteség (0,9%)
s_main = Y / norm.ppf(1 - (0.01 - p_tail) / (1 - p_tail))  # törzs szórása: P(L>VaR) összesen 1%
xb = np.linspace(-4, 10, 1400)
fA = norm.pdf(xb)
fB = (1 - p_tail) * norm.pdf(xb, 0, s_main) + p_tail * norm.pdf(xb, m_tail, s_tail)
# ES numerikusan
from scipy.integrate import quad
esA = es_n
tail_B = quad(lambda z: z * ((1 - p_tail) * norm.pdf(z, 0, s_main) + p_tail * norm.pdf(z, m_tail, s_tail)), Y, 20)[0]
esB = tail_B / 0.01
ax.plot(xb, fA, color=BLUE, lw=1.1, label=f"A: normális (ES = {esA:.2f})".replace(".", ","))
ax.plot(xb, fB, color=GREEN, lw=1.1, label=f"B: ritka nagy veszteség (ES = {esB:.2f})".replace(".", ","))
ax.axvline(Y, color=RED, lw=1)
ax.text(Y + 0.2, 0.30, "közös\n99%-os VaR", color=RED, fontsize=7.5)
ax.annotate("0,9% eséllyel\nnagy veszteség", xy=(8.0, 0.014), xytext=(6.3, 0.16), fontsize=7.5, color=GREEN,
            arrowprops=dict(arrowstyle="->", color=GREEN, lw=0.6))
ax.set_xlabel("Veszteség")
ax.set_title("(b) Azonos VaR, eltérő ES")
ax.set_ylim(0, 0.56)
ax.legend(loc="upper right", frameon=False)
comma(ax, "{:.1f}", "y")
fig.tight_layout(w_pad=1.5)
fig.savefig("fig_var_es.pdf", bbox_inches="tight")
print("ES A, ES B, s_main:", esA, esB, s_main)

# ---------------- 2. ábra: GBM pályák, várható érték és 1%-os kvantilis
rng = np.random.default_rng(7)
S0, mu, sig, T, n = 100.0, 0.10, 0.30, 1.0, 252
dt = T / n
t = np.linspace(0, T, n + 1)
fig, ax = plt.subplots(figsize=(3.45, 2.35))
for k in range(25):
    eps = rng.standard_normal(n)
    y = np.concatenate([[0], np.cumsum((mu - sig**2 / 2) * dt + sig * np.sqrt(dt) * eps)])
    ax.plot(t, S0 * np.exp(y), color=GRAY, lw=0.4, alpha=0.55)
ax.plot(t, S0 * np.exp(mu * t), color=BLUE, lw=1.4, label=r"$E(S_t)=S_0e^{\mu t}$")
q01 = S0 * np.exp((mu - sig**2 / 2) * t + norm.ppf(0.01) * sig * np.sqrt(t))
q99 = S0 * np.exp((mu - sig**2 / 2) * t + norm.ppf(0.99) * sig * np.sqrt(t))
ax.plot(t, q01, color=RED, lw=1.3, label="1%-os kvantilis")
ax.plot(t, q99, color=RED, lw=0.8, ls="--", label="99%-os kvantilis")
ax.annotate("", xy=(1.0, q01[-1]), xytext=(1.0, S0), arrowprops=dict(arrowstyle="<->", color=ORANGE, lw=0.9))
ax.text(0.97, 36, f"VaR(1 év, 99%) = $S_0$ − 1%-os kvantilis ≈ {S0 - q01[-1]:.1f}".replace(".", ","), color=ORANGE,
        fontsize=7, ha="right", bbox=dict(facecolor="white", edgecolor="none", pad=1))
ax.set_ylim(28, 245)
ax.axhline(S0, color="black", lw=0.5)
ax.set_xlabel("Idő (év)")
ax.set_ylabel("Árfolyam")
ax.set_title(r"GBM: $S_0=100,\ \mu=10\%,\ \sigma=30\%$")
ax.legend(loc="upper left", frameon=False)
ax.set_xlim(0, 1.02)
comma(ax, "{:.1f}", "x")
fig.tight_layout()
fig.savefig("fig_gbm.pdf", bbox_inches="tight")
print("1% kvantilis T=1:", q01[-1])

# ---------------- 3. ábra: spektrál súlyfüggvények
fig, ax = plt.subplots(figsize=(3.45, 2.35))
q = np.linspace(0, 1, 1001)
X = 0.90
w_es = np.where(q >= X, 1 / (1 - X), 0.0)
ax.plot(q, w_es, color=BLUE, lw=1.3, label="ES (X = 90%)")
for g, c in ((0.15, GREEN), (0.05, ORANGE)):
    w = np.exp(-(1 - q) / g) / (g * (1 - np.exp(-1 / g)))
    ax.plot(q, w, color=c, lw=1.2, label=f"exponenciális spektrál, γ = {g:.2f}".replace(".", ","))
ax.annotate("", xy=(X, 19.5), xytext=(X, 0), arrowprops=dict(arrowstyle="-|>", color=RED, lw=1.2))
ax.text(X - 0.03, 11.5, "VaR: teljes súly\na 90%-os kvantilisen", color=RED, fontsize=7, ha="right")
ax.set_xlabel("Veszteségeloszlás kvantilise (q)")
ax.set_ylabel("Súly w(q)")
ax.set_title("Spektrál mértékek súlyai")
ax.set_ylim(0, 21)
ax.legend(loc="upper left", frameon=False)
comma(ax, "{:.1f}", "x")
fig.tight_layout()
fig.savefig("fig_spektral.pdf", bbox_inches="tight")

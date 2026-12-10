"""Mix one video's soundtrack: narration and sound effects, with music only if the
job asks for it (the published videos have none: Maria's choice).

    python -I marketing/audio.py job.json out.wav

The music is original and has a beat: recorded strings, upright piano, marimba,
double bass and drums from VSCO 2 CE and VCSL, both CC0, through the Lemo-Opuscar
sampler (MIT). Effects are made here. job.json holds the
duration, mood, seed, narration files with their start times, and the on-screen
events (a card arriving, a strike-through, a stamp) that get an effect.

Writes out.wav (48 kHz stereo, 16 bit) and out.wav.json with measured levels:
about -14.5 LUFS, which is what TikTok and Instagram play at, peaks under -1 dB.
"""
import json, os, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.join(job_lib := os.environ.get("LEMO_OPUSCAR_HOME", os.path.expanduser("~/lemo-opuscar")), "core", "audio"))
import sampler as S
from scipy.signal import butter, sosfilt, resample_poly, lfilter

SR = 48000
job = json.load(open(sys.argv[1], encoding="utf-8"))
OUT = sys.argv[2]
N = int(round(job["duration"] * SR))
rng = np.random.default_rng(job.get("seed", 1))


def tt(d): return np.arange(int(d * SR)) / SR
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f): return sosfilt(butter(2, f, "low", fs=SR, output="sos"), x)
def hp(x, f): return sosfilt(butter(2, f, "high", fs=SR, output="sos"), x)
def noise(d): return rng.standard_normal(int(d * SR))
def peak(x, p=1.0): m = np.abs(x).max(); return x * (p / m) if m > 0 else x
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def fade(x, a=.003, r=.01):
    x = x.copy(); na, nr = int(a * SR), int(r * SR)
    if na and len(x) > na: x[:na] *= np.linspace(0, 1, na)
    if nr and len(x) > nr: x[-nr:] *= np.linspace(1, 0, nr)
    return x


def put(buf, x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[0] or i < 0: return
    x = x[: buf.shape[0] - i]
    buf[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.414


# ------------------------------------------------------------------ music
PROG = {  # bpm, then bass note + chord tones (MIDI) per bar
    "steady":  (112, [(45, [57, 60, 64, 69]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 67])]),
    "bright":  (122, [(48, [60, 64, 67, 72]), (45, [60, 64, 69, 72]), (41, [60, 65, 69, 72]), (43, [59, 62, 67, 71])]),
    "calm":    (92,  [(41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (50, [57, 62, 65, 69]), (46, [58, 62, 65, 70])]),
    "story":   (108, [(45, [57, 60, 64, 69]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 67])]),
    "mystery": (102, [(38, [62, 65, 69, 74]), (46, [62, 65, 70, 74]), (43, [62, 67, 70, 74]), (45, [61, 64, 69, 73])]),
}
_ref, _hits = {}, {}

def voiced(inst, p, d, v):
    """A recorded note, levelled: the sample libraries differ by 20 dB between instruments."""
    if inst not in _ref: _ref[inst] = max(1e-4, float(np.abs(S.note(inst, p, .6, vel=.65)).max()))
    x = np.asarray(S.note(inst, p, d, vel=float(np.clip(v, .15, .95))), dtype=float); m = np.abs(x).max()
    return x / max(m, 1e-6) * min(1.3, (m / _ref[inst])) * (.55 + .45 * v)

def drum(inst, var=None, v=.7, dur=None):
    x = np.asarray(S.hit(inst, var, vel=float(np.clip(v, .15, .95)), dur=dur) if var else S.hit(inst, vel=float(np.clip(v, .15, .95)), dur=dur), dtype=float)
    return x / max(1e-6, np.abs(x).max()) * (.45 + .55 * v)

def kick():
    t = tt(.26); f = 48 + 110 * np.exp(-t * 38)
    return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12) + .25 * lp(noise(.26), 2500) * np.exp(-t * 150), .0008, .03)

def music():
    """A driving bed on recorded instruments. The bar line is placed so the drop
    lands exactly on the scene at about 55% of the video: drums leave for the bar
    before it and come back on it."""
    mood = job["mood"]; bpm, prog = PROG[mood]; beat = 60 / bpm; bar = 4 * beat; six = beat / 4; dur = N / SR
    S.seed(int(job.get("seed", 1))); tr = int(rng.integers(-2, 3)); mel, dr = np.zeros((N, 2)), np.zeros((N, 2))
    sc = job.get("scenes") or [0]; k = min(len(sc) - 1, int(np.ceil(.55 * len(sc)))); drop = sc[k]; end = dur - 1.5
    t00 = drop - np.ceil(drop / bar) * bar; K = kick(); light = mood == "calm"
    def n(t, inst, p, d, v, g, pan=0.0):
        t = t + float(rng.normal(0, .006))
        if 0 <= t < end: put(mel, voiced(inst, p + tr, d, v * rng.uniform(.88, 1.1)), t, g, pan)
    def h(t, x, g, pan=0.0):
        t = t + float(rng.normal(0, .004))
        if 0 <= t < end: put(dr, x, t, g * rng.uniform(.88, 1.1), pan)
    HATS = [drum("hihat", "closed", v, .12) for v in (.35, .5, .65)]; SHK = [drum("shaker", v2, .5, .2) for v2 in ("down", "up")]
    CLAP = [drum("claps", "group", .7, .5) for _ in range(3)]; SN = [drum("snare", "on", v, .4) for v in (.55, .7)]
    CJ = {v2: drum("cajon", v2, .7, .4) for v2 in ("bass", "slap", "tone")}; WB = [drum("woodblock", v2, .6, .25) for v2 in ("a", "b", "c")]
    for b in range(int(np.ceil((dur - t00) / bar)) + 1):
        t = t00 + b * bar; root, ch = prog[b % 4]; e = .55 + .45 * np.clip(t / max(1, drop), 0, 1); after = t >= drop - .01
        brk = (drop - bar - .01) <= t < drop - .01; g = 1.12 if after else e
        lowroot = root - 12 if root > 43 else root
        # ---- pitched
        if mood in ("story", "calm"):
            pat = [0, 0, 7, 0, 12, 0, 7, 0]
            for s in range(8): n(t + s * beat / 2, "cellos_spic" if not light else "upright", (root if not light else ch[[0, 2, 1, 3, 2, 1, 3, 2][s]] + 12), .35 if not light else 1.1, .55 + .15 * (s % 4 == 0), (.30 if not light else .24) * g, -.2) if light else n(t + s * beat / 2, "cellos_spic", root + pat[s] - (12 if root + pat[s] > 60 else 0), .35, .5 + .2 * (s % 4 == 0), .30 * g, -.2)
            if light: n(t, "cellos", root, bar, .45, .20 * g, -.25)
            for s in (0, 6, 11) if not light else ():
                for j, c in enumerate(ch[:3]): n(t + s * six + j * .008, "upright", c, .9, .55, .16 * g, .15)
            if not light and (after or e > .8):
                for s in range(16): n(t + s * six, "violins_spic", ch[(s * 3) % 4] + 12, .22, .4 + .2 * (s % 4 == 0), .13 * g, .35)
        elif mood == "steady":
            for s in (0, 3, 6, 10, 12):
                for j, c in enumerate(ch[:3]): n(t + s * six + j * .006, "upright", c, .55, .6 if s in (0, 6) else .45, .17 * g, .12)
            for s, p in ((0, 0), (3, 0), (6, 7), (8, 0), (11, 12), (14, 7)): n(t + s * six, "contrabass_pizz", lowroot + (p if lowroot + p < 52 else 0), .5, .65, .36 * g, 0)
            if after:
                for s in range(8): n(t + s * beat / 2, "violins_pizz", ch[(s * 2 + 1) % 4] + 12, .3, .5, .15 * g, .35)
        elif mood == "bright":
            for s, i in ((0, 0), (2, 2), (3, 1), (6, 3), (8, 2), (10, 1), (11, 3), (14, 2)): n(t + s * six, "marimba", ch[i] + (12 if s in (6, 14) else 0), .5, .62, .27 * g, .2)
            for s, p in ((0, 0), (3, 0), (6, 0), (8, 7), (10, 0), (14, 12)): n(t + s * six, "contrabass_pizz", lowroot + (p if lowroot + p < 52 else 0), .4, .65, .34 * g, 0)
            if after:
                for s in (4, 12): n(t + s * six, "glockenspiel", ch[2] + 24, .8, .45, .10 * g, -.3)
        else:
            for s, p in ((0, 0), (2, 0), (3, 7), (6, 0), (8, 12), (10, 7), (12, 3), (14, 0)): n(t + s * six, "contrabass_pizz", lowroot + (p if lowroot + p < 52 else p - 12), .4, .6, .34 * g, 0)
            for s, i in ((3, 2), (6, 3), (11, 1), (14, 2)): n(t + s * six, "violins_pizz", ch[i], .4, .55, .20 * g, .3)
            if after:
                for s in range(8): n(t + s * beat / 2, "cellos_spic", root, .3, .5, .20 * g, -.3)
        # ---- drums
        if brk:
            for s in (8, 10, 12, 13, 14, 15): h(t + s * six, SN[0], .10 + .015 * s, .05)
            continue
        dg = (.65 if light else 1.0) * g
        kicks = {"story": (0, 6, 8, 14) if after else (0, 8), "steady": (0, 3, 8, 11), "bright": (0, 4, 8, 12), "calm": (0, 8), "mystery": (0, 7, 10)}[mood]
        for s in kicks: h(t + s * six, K, .40 * dg)
        if mood in ("story", "steady", "calm"):
            for s in (3, 11): h(t + s * six, CJ["tone"], .10 * dg, -.15)
        if t >= bar * .9 - .01 or after or mood in ("bright", "steady"):
            for s in (4, 12): h(t + s * six, CLAP[int(rng.integers(3))] if mood in ("bright", "story") else CJ["slap"], .24 * dg, .08)
            if after and not light:
                for s in (4, 12): h(t + s * six, SN[1], .15 * dg, -.05)
        for s in range(0, 16, 2 if not (after and mood in ("bright", "story")) else 1): h(t + s * six, HATS[2 if s % 8 == 4 else (1 if s % 4 == 0 else 0)], (.09 if s % 4 else .12) * dg, -.25)
        if mood in ("steady", "bright", "calm"):
            for s in range(0, 16, 2): h(t + s * six, SHK[(s // 2) % 2], .07 * dg, .3)
        if mood == "mystery":
            for s in (2, 5, 9, 13): h(t + s * six, WB[int(rng.integers(3))], .10 * dg, .3)
    cr = drum("crash", None, .6, 2.6); put(dr, cr, max(0, drop), .16, .1)
    buf = np.asarray(S.room(mel, size=.28, mix=.14))[:N] if len(mel) else mel
    if len(buf) < N: buf = np.vstack([buf, np.zeros((N - len(buf), 2))])
    buf = buf / (rms0(buf) + 1e-9) * .09 + dr / (rms0(dr) + 1e-9) * (.055 if light else .085)
    for c in (0, 1): buf[:, c] = hp(buf[:, c], 38)
    f = np.ones(N); f[: int(.04 * SR)] = np.linspace(0, 1, int(.04 * SR)); kk = int(1.2 * SR); f[-kk:] = np.linspace(1, 0, kk) ** 1.5
    return buf * f[:, None]

def rms0(x): return np.sqrt((x ** 2).mean() + 1e-12)


# ---------------------------------------------------------------- effects
def sweep(d, lo, hi, up=True):
    x, n0 = noise(d), int(d * SR); t = np.arange(n0) / n0; out = np.zeros(n0)
    cs = np.geomspace(lo, hi, 7) if up else np.geomspace(hi, lo, 7)
    for i, c in enumerate(cs): out += bp(x, c * .72, c * 1.38) * np.exp(-((t - (i + .5) / 7) ** 2) / .018)
    return out
def whoosh(d=.44): x = sweep(d, 350, 5200, True); return fade(peak(x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.4), .002, .03)
def riser(d=1.1): x = sweep(d, 250, 6500, True); t = np.linspace(0, 1, len(x)); return fade(peak(x * t ** 2.2), .01, .01)
def pop(f): t = tt(.11); return fade(np.sin(2 * np.pi * (f * t + 1.3 * f * (1 - np.exp(-t * 70)) / 70)) * np.exp(-t * 32), .001, .02)
def click(): return fade(peak(hp(noise(.04), 1500) * np.exp(-tt(.04) * 150)), .0005, .006)
def boom(): t = tt(.75); return peak(np.sin(2 * np.pi * np.cumsum(40 + 95 * np.exp(-t * 26)) / SR) * np.exp(-t * 5.2) + .5 * lp(noise(.75), 1200) * np.exp(-t * 20))
def bell(ms, gap=.075, d=.9):
    out = np.zeros(int((d + gap * len(ms)) * SR))
    for i, m in enumerate(ms):
        t = tt(d); x = np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 5.5) + .35 * np.sin(2 * np.pi * hz(m) * 2.76 * t) * np.exp(-t * 11); j = int(i * gap * SR); out[j:j + len(x)] += x
    return fade(peak(out), .001, .1)
def thunk(): t = tt(.22); return peak(np.sin(2 * np.pi * np.cumsum(90 + 60 * np.exp(-t * 40)) / SR) * np.exp(-t * 20) + .3 * lp(noise(.22), 1000) * np.exp(-t * 45))
def nope():
    out = np.zeros(int(.5 * SR))
    for i, f in enumerate((233, 175)): t = tt(.2); x = lp(np.sign(np.sin(2 * np.pi * f * t)) + np.sign(np.sin(2 * np.pi * f * 1.007 * t)), 1400) * np.minimum(1, t / .005) * np.exp(-t * 6); j = int(i * .2 * SR); out[j:j + len(x)] += x
    return fade(peak(out), .002, .04)
def paper(): d = rng.uniform(.03, .06); return fade(peak(bp(noise(d), 1400, 6000) * np.exp(-tt(d) * 55)), .001, .008)
def pen(d=.34): t = tt(d); return peak(bp(noise(d), 1800, 5600) * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .08) * np.linspace(.6, 1, len(t)) * (.7 + .3 * np.sin(2 * np.pi * 28 * t)))
def key(): d = .04; return fade(peak(hp(noise(d), 1600) * np.exp(-tt(d) * 150) + .5 * np.sin(2 * np.pi * (170 + 50 * rng.random()) * tt(d)) * np.exp(-tt(d) * 85)), .0005, .006)
def notify(): return np.concatenate([fade(np.sin(2 * np.pi * hz(m) * tt(.1)) * np.exp(-tt(.1) * 16) + .3 * np.sin(2 * np.pi * 2 * hz(m) * tt(.1)) * np.exp(-tt(.1) * 22), .003, .03) for m in (79, 76)])
def buzz(d=.28): t = tt(d); return fade(peak(lp(np.sin(2 * np.pi * 158 * t) + .5 * np.sin(2 * np.pi * 316 * t) + .25 * noise(d), 900) * (.8 + .2 * np.sin(2 * np.pi * 27 * t))), .02, .05)
def stamp_(): return peak(np.concatenate([thunk() * 1.0, np.zeros(int(.1 * SR))]) + np.concatenate([.7 * lp(noise(.12), 2500) * np.exp(-tt(.12) * 60), np.zeros(int(.2 * SR))])[:len(thunk()) + int(.1 * SR)])
def clock(hi=False): f = 2500 if hi else 1900; return fade(peak(bp(noise(.03), 2200, 5600) * np.exp(-tt(.03) * 200) + .5 * np.sin(2 * np.pi * f * tt(.03)) * np.exp(-tt(.03) * 150)), .0005, .006)
def alarm(): return np.concatenate([fade(np.sin(2 * np.pi * 880 * tt(.11)) * np.minimum(1, tt(.11) / .004), .002, .02) for _ in range(3)])

def effects():
    buf = np.zeros((N, 2)); n_ = 0; scale = [60, 62, 64, 67, 69, 72, 74, 76]; last = -9.0
    WH = [whoosh() for _ in range(3)]; B = boom()
    evs = sorted(job["events"], key=lambda e: e["t"])
    for e in evs:
        t, k = e["t"], e["type"]
        if job["mood"] == "calm" and k in ("hook", "punch", "bad"): continue   # no hits on the gentle ones
        if k == "hook": put(buf, B, t, .34); put(buf, riser(.5), max(0, t), .06)
        elif k == "whoosh": put(buf, WH[n_ % 3], max(0, t - .36), .14, (-.4, .4, 0)[n_ % 3]); n_ += 1
        elif k == "punch": put(buf, B, t, .18); put(buf, click(), t, .10)
        elif k == "pop":
            if t - last > .05: put(buf, pop(420 * 2 ** ((scale[(n_ + int(t * 3)) % 8] - 60) / 12)), t, .20, rng.uniform(-.25, .25)); last = t
        elif k == "bar": put(buf, pop(330 * 2 ** (e.get("n", 0) / 12 * 2)), t, .18, -.1)
        elif k == "good": put(buf, bell([76, 83]), t, .16, .1)
        elif k == "bad": put(buf, nope(), t, .13, -.1)
        elif k == "mid": put(buf, pop(350), t, .16); put(buf, click(), t, .08)
        elif k == "reveal": put(buf, WH[1], max(0, t - .15), .16); put(buf, bell([72, 76, 79], .06, 1.1), t + .1, .12)
        elif k == "msg": put(buf, notify(), t, .13)
        elif k == "chip": put(buf, pop(780 if e.get("good") else 430), t, .19 if e.get("good") else .11, rng.uniform(-.3, .3))
        elif k == "mail": put(buf, buzz(), t, .12, rng.uniform(-.1, .1)); put(buf, notify(), t + .05, .11)
        elif k == "key": put(buf, key(), t + rng.normal(0, .006), rng.uniform(.07, .12), rng.uniform(-.15, .15))
        elif k == "strike": put(buf, pen(), t, .22)
        elif k == "mark": put(buf, pen(.42), t, .16)
        elif k == "flag": put(buf, pop(300), t, .20); put(buf, thunk(), t, .16)
        elif k == "stamp": put(buf, stamp_(), t, .55); put(buf, B, t, .22)
        elif k == "files":
            for i in range(0, e["n"], max(1, e["n"] // 40)): put(buf, paper(), t + i * e["step"] + rng.normal(0, .005), rng.uniform(.06, .12), rng.uniform(-.5, .5))
            put(buf, riser(max(.5, e["n"] * e["step"])), t, .10)
        elif k == "count":
            for p in np.linspace(0, 1, 26): put(buf, clock(p > .7), t + e["dur"] * (1 - (1 - p) ** (1 / 2.2)), .055 + .05 * p)
            put(buf, riser(e["dur"]), t, .09)
        elif k == "ding": put(buf, bell([72, 76, 79, 84], .055, 1.1), t, .17); put(buf, B, t, .12)
        elif k == "timer": put(buf, clock(e["left"] <= 5), t, .20 if e["left"] <= 5 else .13); put(buf, thunk(), t, .12 if e["left"] <= 10 else .05)
        elif k == "buzzer": put(buf, alarm(), t, .15)
        elif k == "cta": put(buf, WH[2], max(0, t - .34), .17); put(buf, bell([67, 72, 76, 79], .05, .7), max(0, t - .22), .12)
    return buf


# -------------------------------------------------------------- narration
def narration():
    x = np.zeros(N)
    for v in job["voice"]:
        a, sr = sf.read(v["file"]); a = a if a.ndim == 1 else a.mean(1)
        a = resample_poly(a, SR, sr) if sr != SR else a
        i = int(v["t"] * SR); a = a[: max(0, N - i)]; x[i:i + len(a)] += a
    x = hp(x, 70)
    env = np.sqrt(np.maximum(lfilter([1 - np.exp(-1 / (.012 * SR))], [1, -np.exp(-1 / (.012 * SR))], x ** 2), 1e-12))
    thr = np.percentile(env[env > 1e-3], 60) if (env > 1e-3).any() else 1
    g = np.where(env > thr, (thr / np.maximum(env, 1e-9)) ** .30, 1.0)  # light: keep the louds and quiets of speech
    k = np.exp(-1 / (.05 * SR)); g = lfilter([1 - k], [1, -k], g)
    x = x * g
    ir = np.zeros(int(.16 * SR)); r2 = np.random.default_rng(5)
    for ms, g0 in ((11, .20), (19, .16), (31, .12), (47, .08), (71, .05)): ir[int(ms / 1000 * SR)] = g0 * r2.choice([-1, 1])
    from scipy.signal import fftconvolve
    return x + .35 * lp(fftconvolve(x, ir)[:N], 5000) if job.get("music", True) else x   # a small room behind music, none without


def lufs(x):
    b1, a1 = np.array([1.53512485958697, -2.69169618940638, 1.19839281085285]), np.array([1, -1.69065929318241, .73248077421585])
    b2, a2 = np.array([1., -2., 1.]), np.array([1, -1.99004745483398, .99007225036621])
    y = lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0); w, h = int(.4 * SR), int(.1 * SR)
    z = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, len(y) - w, h)]); L = -.691 + 10 * np.log10(z + 1e-12)
    z = z[L > -70]; L = L[L > -70]; r = -.691 + 10 * np.log10(z.mean()) - 10; return -.691 + 10 * np.log10(z[L > r].mean())

def truepeak(x): return 20 * np.log10(max(np.abs(resample_poly(x[:, c], 4, 1)).max() for c in (0, 1)) + 1e-9)

def limit(x, ceil):
    """Look-ahead limiter: 4 ms, so peaks are turned down rather than clipped."""
    m = np.abs(x).max(1); w = int(.004 * SR); n = len(m)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    g = np.minimum(1, ceil / np.maximum(maximum_filter1d(m, 2 * w + 1), 1e-9)); return x * uniform_filter1d(g, w)[:, None]


# no music: only the voice and the effects, nothing behind them, not even a room
MUSIC = job.get("music", True)
voice, mus, fx = narration(), (music() if MUSIC else np.zeros((N, 2))), effects() * (2.0 if MUSIC else 1.6) * (.55 if job["mood"] == "calm" else 1)
act = lfilter([1 - np.exp(-1 / (.02 * SR))], [1, -np.exp(-1 / (.02 * SR))], np.abs(voice)) > .008
duck = np.where(act, 10 ** (-6 / 20), 1.0)
for tau in (.09, .20): k = np.exp(-1 / (tau * SR)); duck = lfilter([1 - k], [1, -k], duck[::-1])[::-1] if tau == .09 else lfilter([1 - k], [1, -k], duck)
rms = lambda x: np.sqrt((x ** 2).mean() + 1e-12)
vr = rms(voice[act]) if act.any() else .05
voice = voice * (.11 / vr)
mus = mus * (.11 * 10 ** (-4.5 / 20) / rms(mus)) * duck[:, None]
fx = fx * (1 - .30 * (1 - duck) / (1 - 10 ** (-6 / 20)))[:, None]
mix = np.repeat(voice[:, None], 2, 1) + mus + fx
for _ in range(3):
    mix = mix * 10 ** ((-14.5 - lufs(mix)) / 20); mix = limit(mix, 10 ** (-1.6 / 20))
sf.write(OUT, mix, SR, subtype="PCM_16")
# how loud each effect is against everything else in the quarter second after it
rest = np.repeat(voice[:, None], 2, 1) + mus; fxr = []
for e in job["events"]:
    i = int(e["t"] * SR); j = min(N, i + SR // 4)
    if j - i > 2000: fxr.append(20 * np.log10(rms(fx[i:j]) / rms(rest[i:j])))
fxr = round(float(np.median(fxr)), 1) if fxr else None
json.dump({"lufs": round(float(lufs(mix)), 2), "truepeak_db": round(float(truepeak(mix)), 2), "voice_over_music_db": round(float(20 * np.log10(rms(voice[act]) / rms(mus[act].mean(1)))), 1) if act.any() and MUSIC else None,
           "speech_s": round(float(act.mean() * N / SR), 1), "seconds": round(N / SR, 3), "effects": len(job["events"]), "fx_vs_rest_db": fxr, "bpm": PROG[job["mood"]][0]}, open(OUT + ".json", "w"))
print(open(OUT + ".json").read())

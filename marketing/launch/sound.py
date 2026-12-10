"""The soundtrack for "Meet HireLens": narration and sound effects. No music, and no room
behind anything, like the other videos.

    <lemo-opuscar>/.venv/Scripts/python -I marketing/launch/sound.py <vo dir> <out.wav>
    ... --music      adds the original score back

Effects are made here and only follow something on screen: keys, the logos popping in, a click,
a pen, the dots, the letters lifting. Each cut lands on a soft hit, where the reference has one,
after a short rush of air that is over before the line starts.

The score (--music) is recorded instruments from VSCO 2 CE and VCSL (both CC0) through the
Lemo-Opuscar sampler (MIT), 116.25 bpm, with bar lines on 0.00, 8.24 and 28.89 s.
"""
import json, os, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.join(os.environ.get("LEMO_OPUSCAR_HOME", os.path.expanduser("~/lemo-opuscar")), "core", "audio"))
MUSIC = "--music" in sys.argv
if MUSIC: import sampler as S
from scipy.signal import butter, sosfilt, resample_poly

VO, OUT = sys.argv[1], sys.argv[2]
SR, DUR = 48000, 35.1333
N = int(DUR * SR)
rng = np.random.default_rng(7)
if MUSIC: S.seed(7)
BEAT = 60 / 116.25; BAR = 4 * BEAT; SIX = BEAT / 4; T0 = 8.239 - 4 * BAR

tt = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f): return sosfilt(butter(2, f, "low", fs=SR, output="sos"), x)
def hp(x, f): return sosfilt(butter(2, f, "high", fs=SR, output="sos"), x)
def pk(x): return x / max(1e-6, np.abs(x).max())
def fade(x, a=.002, r=.01):
    x = np.asarray(x, float).copy(); na, nr = int(a * SR), int(r * SR); x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x
def put(buf, x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N: return
    if i < 0: x = x[-i:]; i = 0
    x = x[: N - i]
    buf[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.414

_ref = {}
def voiced(inst, p, d, v):
    """A recorded note, levelled: the libraries differ by 20 dB between instruments."""
    if inst not in _ref: _ref[inst] = max(1e-4, float(np.abs(S.note(inst, 60 if inst != "contrabass_pizz" else 40, .6, vel=.65)).max()))
    x = np.asarray(S.note(inst, p, d, vel=float(np.clip(v, .15, .95))), float); m = np.abs(x).max()
    return x / max(m, 1e-6) * min(1.3, m / _ref[inst]) * (.55 + .45 * v)
def drum(inst, var=None, v=.7, d=None):
    x = np.asarray(S.hit(inst, var, vel=v, dur=d) if var else S.hit(inst, vel=v, dur=d), float)
    return pk(x) * (.45 + .55 * v)
def kick():
    t = tt(.26); f = 47 + 105 * np.exp(-t * 38)
    return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12) + .22 * lp(rng.standard_normal(len(t)), 2200) * np.exp(-t * 150), .0008, .03)

mel, pad, drm, fx = (np.zeros((N, 2)) for _ in range(4))
def n(t, inst, p, d, v, g, pan=0.0, hum=.005): put(mel, voiced(inst, p, d, v * rng.uniform(.9, 1.08)), t + rng.normal(0, hum), g, pan)
def h(t, x, g, pan=0.0): put(drm, x, t + rng.normal(0, .003), g * rng.uniform(.9, 1.1), pan)

def score():
    # C6/9 · Am7 · Fmaj7 · G: bright, unhurried
    CH = [(36, [60, 64, 67, 74]), (33, [60, 64, 67, 69]), (41, [60, 65, 69, 72]), (43, [59, 62, 67, 71])]
    K = kick(); HATS = [drum("hihat", "closed", v, .12) for v in (.35, .5, .65)]; SHK = [drum("shaker", "down", .5, .2), drum("shaker", "up", .5, .2)]
    CLAP = [drum("claps", "group", .65, .5) for _ in range(3)]; SN = drum("snare", "on", .5, .35)
    ARP = [(0, 0), (2, 2), (3, 1), (6, 3), (8, 2), (10, 1), (11, 3), (14, 2)]

    def section(t):
        """(marimba, bass, piano, shaker, hats, claps, kick, pizz): how much of each plays at t"""
        if t < 3.55: return (.0, .0, .75, .0, .0, .0, .0, .0)
        if t < 5.6:  return (.8, .6, .0, .7, .3, .0, .45, .8)
        if t < 8.1:  return (1, .9, .5, 1, .6, .6, .8, .6)
        if t < 12.6: return (1, 1, .75, 1, .8, 1, 1, .6)
        if t < 16.0: return (.6, 1, .6, 1, .5, .4, .7, .6)
        if t < 19.6: return (.9, 1, .6, 1, .8, .8, 1, .7)
        if t < 23.4: return (1, 1, .8, 1, 1, 1, 1, .7)
        if t < 28.8: return (.6, .9, 1, 1, .6, .7, .9, .3)
        if t < 32.4: return (.9, 1, .8, 1, 1, 1, 1, .8)
        return (0,) * 8

    for b in range(20):
        t = T0 + b * BAR; root, ch = CH[b % 4]
        for s in range(16):
            u = t + s * SIX
            if u < -.05 or u > 32.42: continue
            ma, ba, pi, sh, ha, cl, ki, pz = section(u)
            for s2, i in ARP:
                if s2 == s and ma: n(u, "marimba", ch[i] + (12 if s in (6, 14) else 0), .5, .58, .27 * ma, .2)
            if ba and s in (0, 3, 8, 11, 14): n(u, "contrabass_pizz", root + (12 if root < 36 else 0) + (7 if s == 11 and root < 40 else 0), .45, .62, .36 * ba)
            if pi and s in (0, 6, 12):
                for j, c in enumerate(ch): n(u + j * .007, "upright", c, 1.1 if s == 0 else .6, .5 if s == 0 else .38, .13 * pi, .1)
            if pz and s in (2, 5, 10, 13): n(u, "violins_pizz", ch[(s * 3) % 4] + 12, .35, .5, .16 * pz, -.35)
            if sh and s % 2 == 0: h(u, SHK[(s // 2) % 2], .07 * sh, .3)
            if ha and s % 2 == 0: h(u, HATS[2 if s % 8 == 4 else 0], .085 * ha, -.25)
            if cl and s in (4, 12): h(u, CLAP[int(rng.integers(3))], .22 * cl, .08)
            if ki and s in ((0, 8) if ki < .7 else (0, 6, 8)): h(u, K, (.42 if s != 6 else .25) * ki)
        if -.1 < t < 32: # a quiet string bed under everything
            d = min(BAR * 1.04, 32.5 - t)
            g = .050 if t < 3.5 or 12.6 < t < 16 or 23.2 < t < 28.8 else .028
            for c in (ch[0], ch[2]): put(pad, np.asarray(S.note("violas", c, d, vel=.35, attack=.25), float) / .12, t, g, -.2 if c == ch[0] else .25)
            put(pad, np.asarray(S.note("cellos", root + 12 if root < 40 else root, d, vel=.35, attack=.25), float) / .12, t, g * .8)

    # --- what the picture does, played
    put(drm, drum("crash", None, .5, 2.4), 8.239, .10, .1); put(drm, drum("crash", None, .5, 2.4), 28.89, .10, -.1)
    for i, s in enumerate((10, 12, 13, 14, 15)): h(T0 + 3 * BAR + s * SIX, SN, .06 + .012 * i, .05); h(T0 + 13 * BAR + s * SIX, SN, .06 + .012 * i, .05)
    for i, p in enumerate((72, 76, 79, 84)): n(.38 + i * .055, "glockenspiel", p, 1.2, .4, .10, -.2 + .15 * i)   # the mark draws itself
    for i, p in enumerate((67, 72, 76)): n(3.64 + i * .06, "marimba", p, .5, .6, .26, 0)                           # the mascot arrives
    for i, p in enumerate((55, 60, 64, 67, 72, 76)): n(5.36 + i * .033, "marimba", p, .6, .6, .22, -.2 + .1 * i)     # the bubble opens
    for i, p in enumerate((67, 71, 74, 79)): n(16.06 + i * .06, "marimba", p, .5, .6, .30, -.3 + .2 * i)             # the dots open
    for i, p in enumerate((60, 64, 67, 72, 76, 79, 84, 88)): n(17.06 + i * .035, "marimba", p, .5, .55, .24, -.4 + .1 * i)   # the ring fills
    for i, p in enumerate((72, 74, 76)): n(19.98 + i * .06, "marimba", p, .4, .6, .26, .3)                           # faces
    for i, p in enumerate((67, 69, 72, 76)): n(20.47 + i * .075, "marimba", p, .4, .6, .26, -.3)
    for t, p in ((23.5, 79), (25.14, 81), (26.46, 84)): n(t, "glockenspiel", p, 1.6, .42, .11, .2); n(t, "upright", p - 12, 1.4, .4, .14, .1)   # cards
    for i, p in enumerate((67, 69, 71, 72, 74, 76, 79, 81, 84)): n(30.2 + i * .082, "marimba", p, .4, .6, .30, -.3 + .08 * i)   # the letters lift
    for j, c in enumerate((48, 60, 64, 67, 72, 76)): n(32.5 + j * .012, "upright", c, 2.6, .62, .20, -.1 + .05 * j)    # the last chord
    n(32.5, "contrabass_pizz", 36, 1.6, .7, .40); n(32.52, "glockenspiel", 84, 2.2, .4, .10, .2); h(32.5, K, .42)
    for c in (60, 67): put(pad, np.asarray(S.note("violas", c, 2.1, vel=.4, attack=.05), float) / .12, 32.5, .05)

if MUSIC: score()

# --- effects: only what is visible
def key(v=1): d = .045; return fade(pk(hp(rng.standard_normal(int(d * SR)), 1500) * np.exp(-tt(d) * 150) + .55 * np.sin(2 * np.pi * (165 + 50 * rng.random()) * tt(d)) * np.exp(-tt(d) * 80)), .0005, .006) * v
def click(): return fade(pk(hp(rng.standard_normal(int(.04 * SR)), 1400) * np.exp(-tt(.04) * 150)), .0005, .006)
def pop(f): t = tt(.11); return fade(np.sin(2 * np.pi * (f * t + 1.3 * f * (1 - np.exp(-t * 70)) / 70)) * np.exp(-t * 32), .001, .02)
def pen(d): t = tt(d); return pk(bp(rng.standard_normal(len(t)), 1500, 5200) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .09) * (.7 + .3 * np.sin(2 * np.pi * 24 * t)))
for i in range(13): put(fx, key(), .06 + i * .068, .13, -.15 + .025 * i)
for i in range(6, 13): put(fx, key(), 32.2 + i * .066, .12, -.1 + .02 * i)
for t in (2.16,): put(fx, pop(520), t, .10, .4)
put(fx, click(), 5.32, .22); put(fx, click(), 5.385, .12)
for t, pan in ((8.74, .45), (10.59, -.45), (11.89, .45)): put(fx, pop(430), t, .13, pan)
for t, pan in ((8.83, .45), (10.66, -.45), (11.99, .45)): put(fx, pop(640), t, .13, pan)
put(fx, pen(.38), 10.60, .05, .3); put(fx, pen(.24), 11.0, .05, .3)
put(fx, pen(2.1), 12.97, .030)
def sweep(d, lo, hi):
    x = rng.standard_normal(int(d * SR)); t = np.arange(len(x)) / len(x); out = np.zeros(len(x)); cs = np.geomspace(lo, hi, 7)
    for i, c in enumerate(cs): out += bp(x, c * .72, c * 1.38) * np.exp(-((t - (i + .5) / 7) ** 2) / .018)
    return out
def rush(d): x = sweep(d, 300, 4200); t = np.linspace(0, 1, len(x)); return fade(pk(x * t ** 1.8 * (1 - t ** 14)), .01, .02)
def hit(): t = tt(.7); return pk(np.sin(2 * np.pi * np.cumsum(40 + 78 * np.exp(-t * 24)) / SR) * np.exp(-t * 5.6) + .22 * lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 26))
def swish(d=.2): x = sweep(d, 900, 5200); return fade(pk(x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5), .004, .03)
put(fx, hit(), .02, .42)
for t, d, gr, gh in ((1.50, .28, .045, .22), (3.60, .40, .10, .34), (5.47, .22, .09, .38), (8.23, .45, .10, .36), (10.58, .3, .055, .24), (11.88, .22, .045, .22), (12.88, .25, .055, .26), (13.97, .26, .08, .34), (16.05, .5, .09, .28), (17.05, .18, .05, .26), (19.80, .3, .085, .34), (23.47, .55, .11, .36), (28.92, .42, .10, .36), (32.53, .42, .10, .36)):
    put(fx, rush(d), t - d, gr); put(fx, hit(), t, gh)
for t in (24.80, 26.14): put(fx, swish(.34), t - .17, .075); put(fx, hit(), t + .12, .18)
for t in (30.08, 31.48): put(fx, hit(), t, .20); put(fx, click(), t, .18)
for i in range(10): put(fx, pop(400 + 34 * (i % 5)), .28 + (i % 5) * .075 + (.04 if i > 4 else 0), .055, -.6 if i < 5 else .6)      # the employers' tiles pop in
for t in (5.46, 5.57, 5.67): put(fx, pop(360 + 1200 * (t - 5.4)), t, .09, (t - 5.57) * 5)       # the windows open
for i in range(4): put(fx, pop(480 + 70 * i), 8.50 + .16 * i, .05, -.3)              # the X-Ray rows
for i, t in enumerate((20.0, 20.06, 20.12, 20.47, 20.55, 20.62, 20.70)): put(fx, pop(500 + 60 * i), t, .06, .35)
for t in (20.28, 20.53): put(fx, swish(.14), t, .045, .4)
for t in (21.45, 22.2, 22.65, 23.05): put(fx, click(), t, .16, -.4)
if not MUSIC: # moments the score used to carry
    for t, f in ((3.63, 300), (3.70, 380)): put(fx, pop(f), t, .09)                          # the mascot arrives
    for i in range(4): put(fx, pop(430 + 60 * i), 16.07 + .055 * i, .10, -.3 + .2 * i)       # the dots open
    for i in range(4): put(fx, pop(520 + 50 * i), 17.06 + .066 * i, .09, .3 - .2 * i)        # the ring fills, four at a time
    for t in (17.07, 17.14, 17.21, 17.37, 17.50, 17.59, 17.71, 17.89, 18.05, 18.13): put(fx, click(), t, .05)   # its words
    for t in (16.09, 16.19, 16.35, 16.45): put(fx, click(), t, .06)
    for t in (25.20, 26.45): put(fx, pop(360), t, .09)                                        # a card settles
    put(fx, swish(.4), 28.95, .06)                                                            # the widgets unfold
    for i in range(9): put(fx, pop(420 + 42 * i), 30.2 + i * .082, .085, -.4 + .1 * i)       # the letters lift, one by one
    put(fx, pen(2.1), 12.97, .022)

rms = lambda x: np.sqrt((x ** 2).mean() + 1e-12)
music = np.zeros((N, 2))
if MUSIC:
    room = np.asarray(S.room(mel, size=.28, mix=.15))[:N]
    if len(room) < N: room = np.vstack([room, np.zeros((N - len(room), 2))])
    pr = np.asarray(S.room(pad, size=.5, mix=.3))[:N]
    if len(pr) < N: pr = np.vstack([pr, np.zeros((N - len(pr), 2))])
    music = room / rms(room) * .088 + drm / rms(drm) * .084 + pr / rms(pr) * .030
    for c in (0, 1): music[:, c] = hp(music[:, c], 36)

# --- narration
CUES = {"01": .38, "02": 1.46, "03": 3.94, "04": 5.72, "05": 10.80, "06": 13.16, "07": 16.18, "08": 20.0, "09": 23.80, "10a": 29.06, "10b": 30.14, "10c": 31.54, "11": 32.68}
vo = np.zeros(N); end = {}
for k, t in CUES.items():
    x, sr = sf.read(os.path.join(VO, k + ".wav")); x = x if x.ndim == 1 else x.mean(1)
    x = resample_poly(x, 2, 1) if sr == 24000 else x
    x = x / rms(x[np.abs(x) > .02 * np.abs(x).max()]) * .115          # each line at the same level
    x = hp(x, 75); x = x + .16 * bp(x, 2600, 5200) - .10 * bp(x, 180, 320)
    i = int(t * SR); vo[i:i + len(x)] += x[: N - i]; end[k] = round(t + len(x) / SR, 2)
print(json.dumps(end))
over = [(a, b) for a, b in zip(list(CUES)[:-1], list(CUES)[1:]) if end[a] > CUES[b]]
if over: sys.exit(f"narration overlaps: {over}")
# gentle compression of the voice; everything else steps back while it speaks
env = np.sqrt(lp(vo ** 2, 18).clip(0)); vo = vo * np.minimum(1, (.11 / np.maximum(env, .11)) ** .45)
duck = lp(np.roll((env > .012).astype(float), -int(.11 * SR)), 3.2).clip(0, 1); music *= (1 - .60 * duck)[:, None]
fx *= (1 - .50 * duck)[:, None] * (1 if MUSIC else 1.3)   # alone, the effects can be a little louder
f = np.ones(N); kk = int(1.5 * SR); f[-kk:] = np.linspace(1, 0, kk) ** 1.4; music *= f[:, None]
mix = music * .95 + fx + np.stack([vo, vo], 1) * 1.42

def loud(x):
    """integrated loudness, BS.1770 (K-weighting, gated)"""
    from scipy.signal import lfilter
    y = np.empty_like(x)
    for c in (0, 1):
        a = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x[:, c])
        y[:, c] = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], a)
    w, s = int(.4 * SR), int(.1 * SR)
    p = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, N - w, s)]); L = -.691 + 10 * np.log10(p + 1e-12)
    g = p[L > -70]; r = -.691 + 10 * np.log10(g.mean()) - 10; g = p[L > max(-70, r)]
    return -.691 + 10 * np.log10(g.mean())
for _ in range(4):
    mix *= 10 ** ((-14.5 - loud(mix)) / 20)
    mix = np.where(np.abs(mix) > .70, np.sign(mix) * (.70 + .19 * np.tanh((np.abs(mix) - .70) / .19)), mix)
print(f"{loud(mix):.1f} LUFS, peak {20 * np.log10(np.abs(mix).max()):.1f} dB; voice {loud(np.stack([vo, vo], 1) * 1.42):.1f}, effects {loud(fx):.1f}, music " + (f"{loud(music):.1f}" if MUSIC else "none"))
sf.write(OUT, mix, SR, subtype="PCM_16")

"""Synthesised soundtrack for the Rentife ads (no samples, no licensing). Usage: python3 audio.py 1|2 out.wav"""
import sys, wave
import numpy as np

SR = 44100
V = sys.argv[1]; OUT = sys.argv[2]
DUR = 27.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N or j <= i: return
    s = sig[: j - i] * gain
    L[i:j] += s * (1 - max(0, pan)); R[i:j] += s * (1 + min(0, pan))

def env(n, a=0.005, d=0.2, curve=4.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-curve * np.maximum(0, t - a) / max(d, 1e-4))
    return e

def lowpass(x, k):  # simple moving-average lowpass, k samples
    if k <= 1: return x
    c = np.cumsum(np.insert(x, 0, 0)); y = (c[k:] - c[:-k]) / k
    return np.concatenate([y, np.zeros(k - 1)])

def kick(gain=1.0):
    n = int(.42 * SR); t = np.arange(n) / SR
    f = 48 + 110 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env(n, .001, .32, 3.2) * gain

def boom():  # big drop hit
    n = int(1.8 * SR); t = np.arange(n) / SR
    f = 36 + 90 * np.exp(-t * 9)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.8)
    noise = lowpass(rng.standard_normal(n), 6) * np.exp(-t * 6) * .35
    return np.tanh((s + noise) * 1.6)

def hat(gain=.12):
    n = int(.06 * SR); x = rng.standard_normal(n); x = x - lowpass(x, 3)
    return x * env(n, .0005, .03, 5) * gain

def clap(gain=.35):
    n = int(.25 * SR); x = rng.standard_normal(n); x = x - lowpass(x, 12)
    e = np.zeros(n)
    for o in (0, .012, .024): k = int(o * SR); e[k:] += env(n - k, .0005, .08, 6)
    return x * e * gain

def buzz(dur=.22, gain=.45):  # phone vibration
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sign(np.sin(2 * np.pi * 170 * t)) * .6 + np.sin(2 * np.pi * 85 * t) * .4
    am = .5 + .5 * np.sign(np.sin(2 * np.pi * 28 * t))
    return lowpass(s, 8) * am * env(n, .005, dur, 1.5) * gain

def thud(gain=.5):  # text slam
    n = int(.35 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (60 + 80 * np.exp(-t * 25)) * t) * env(n, .001, .2, 4)
    click = rng.standard_normal(n) * env(n, .0005, .01, 8) * .3
    return (s + click) * gain

def blip(freq=880, gain=.18, dur=.12):
    n = int(dur * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * t) * env(n, .002, dur * .6, 5) * gain

def chime(base=1046.5, gain=.22):  # payment received: bright two-note bell
    out = np.zeros(int(.9 * SR))
    for k, (f, d) in enumerate([(base, 0), (base * 1.5, .07)]):
        n = len(out) - int(d * SR); t = np.arange(n) / SR
        s = (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.01 * t) + .15 * np.sin(2 * np.pi * f * 3.98 * t)) * env(n, .002, .5, 4)
        out[int(d * SR):] += s
    return out * gain

def whoosh(dur=.45, gain=.35, up=True):
    n = int(dur * SR); x = rng.standard_normal(n); t = np.linspace(0, 1, n)
    out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        p = t[i] if up else 1 - t[i]; k = int(2 + 40 * (1 - p))
        out[i:i + seg] = lowpass(x[i:i + seg + 64], k)[: len(out[i:i + seg])]
    shape = np.sin(np.pi * t) ** 2
    return out * shape * gain

def riser(dur, gain=.25):
    n = int(dur * SR); t = np.linspace(0, 1, n); x = rng.standard_normal(n)
    out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        k = int(2 + 60 * (1 - t[i]) ** 2); out[i:i + seg] = lowpass(x[i:i + seg + 128], k)[: len(out[i:i + seg])]
    tone = np.sin(2 * np.pi * np.cumsum(200 + 900 * t ** 2) / SR) * .25
    return (out + tone) * (t ** 1.6) * gain

def pad(chord, dur, gain=.07):  # soft detuned chord
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in chord:
        for d in (-.4, 0, .4):
            s += np.sin(2 * np.pi * (f + d) * t + rng.random() * 6)
    e = np.minimum(1, t / .3) * np.minimum(1, (dur - t) / .4)
    return s * e * gain / len(chord)

def bassnote(f, dur, gain=.28):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * 2 * f * t)
    return np.tanh(s * 1.5) * env(n, .005, dur * .8, 2.5) * gain

# A-minor pop progression: Am – F – C – G (one chord per 2 s at 120 bpm)
PROG = [([220, 261.6, 329.6], 55), ([174.6, 220, 261.6], 43.65), ([261.6, 329.6, 392], 65.4), ([196, 246.9, 293.7], 49)]

def music(t0, t1, pads=True):
    beat = .5; t = t0; b = 0
    while t < t1 - 1e-6:
        add(kick(.9), t)
        if b % 2 == 1: add(clap(.28), t)
        add(hat(.10), t + beat / 2, pan=.3)
        chord, root = PROG[(b // 4) % 4]
        add(bassnote(root, .24), t); add(bassnote(root, .2, .2), t + .25)
        if pads and b % 4 == 0: add(pad(chord, min(2.0, t1 - t)), t)
        t += beat; b += 1

if V == "1":
    add(pad([110, 130.8, 164.8], 7.0, .05), 0)                        # tense drone under the hook
    for i in range(14): add(buzz(), .55 + i * .24, .4 + .02 * i, pan=(-.3 if i % 2 else .3))
    for a in (.15, 1.25, 2.25): add(thud(.55), a)
    add(riser(3.0, .3), 4.0)
    for a in (4.05, 5.6): add(thud(.6), a)
    for i in range(6): add(blip(700 + i * 60, .14), 4.25 + i * .28)
    add(boom(), 7.0, .9); add(whoosh(.5, .3), 6.6)
    music(8.4, 23.2)
    for k in range(30): add(blip(660 + (k % 8) * 55, .07, .08), 8.4 + .9 + k * .16 + .32, pan=(k % 3 - 1) * .4)
    add(chime(1046.5, .28), 14.4)
    for a in (15.6, 19.6): add(whoosh(.45, .35), a - .2)
    for a in (15.75, 16.65, 17.55, 19.7, 21.1): add(thud(.45), a)
    add(boom(), 23.2, .7); add(pad([220, 261.6, 329.6, 440], 3.8, .09), 23.2)
    add(chime(1318.5, .3), 24.55)
else:
    add(whoosh(.5, .4), 0.0)
    add(pad([146.8, 174.6, 220], 8.0, .05), 0)
    for a in (.9, 2.1): add(thud(.6), a)
    for i in range(4): add(blip(988, .2, .1), 4.45 + i * .5, pan=-.2)
    for i in range(3): add(blip(1318, .05, .05), 6.5 + i * .12)
    add(whoosh(.3, .25), 6.9)
    add(riser(2.6, .3), 5.4)
    add(boom(), 8.0, .9)
    music(9.4, 23.4)
    for i in range(5): add(chime(1046.5 + i * 60, .22), 9.4 + 1.0 + i * .55)
    add(blip(520, .2, .1), 13.8); add(blip(1200, .25, .06), 15.25); add(chime(1568, .25), 15.3)
    add(whoosh(.45, .35), 17.2)
    for i in range(4): add(blip(880 + i * 110, .12, .08), 17.4 + .9 + i * .45)
    for i in range(5): add(thud(.5), 21.25 + i * .28)
    add(boom(), 23.4, .7); add(pad([220, 261.6, 329.6, 440], 3.6, .09), 23.4)
    add(chime(1318.5, .3), 24.55)

# master: fade out, normalise, gentle saturation
fade = np.ones(N); k = int(1.2 * SR); fade[-k:] = np.linspace(1, 0, k)
mix = np.stack([L, R], 1) * fade[:, None]
mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 1.4) * .89
with wave.open(OUT, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("wrote", OUT)

# Original calm ambient bed: slow warm pads + sparse soft bell, 122.4 s, fades in/out.
import numpy as np, wave
SR = 44100; DUR = 122.4; N = int(SR * DUR); t = np.arange(N) / SR
rng = np.random.default_rng(7)
def note(m): return 440.0 * 2 ** ((m - 69) / 12)
# I - vi - IV - V-ish in D major, 8 s per chord, voiced warm and low
prog = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]]
CH = 8.0
out = np.zeros(N)
def env_pad(n):  # slow swell
    x = np.linspace(0, 1, n); return np.sin(np.pi * x) ** 1.6
for k in range(int(DUR // CH) + 2):
    start = int((k * CH - 1.5) * SR); length = int((CH + 3.0) * SR)
    s0, s1 = max(start, 0), min(start + length, N)
    if s1 <= s0: continue
    tt = (np.arange(s0, s1) - start) / SR; e = env_pad(length)[s0 - start:s1 - start]
    for m in prog[k % 4]:
        f = note(m)
        for det in (-0.12, 0.12):  # gentle chorus
            ph = rng.uniform(0, 2 * np.pi)
            out[s0:s1] += 0.055 * e * (np.sin(2 * np.pi * (f + det) * tt + ph) + 0.18 * np.sin(4 * np.pi * (f + det) * tt + ph))
# soft bell arpeggio every 2 s from the chord's upper notes, an octave up
for i in range(int(DUR / 2)):
    k = int(i * 2 // CH); ch = prog[k % 4]; m = ch[(i * 3) % len(ch)] + 12
    if rng.random() < 0.25: continue
    s0 = int((i * 2 + 0.3) * SR); L = int(3.5 * SR); s1 = min(s0 + L, N)
    tt = np.arange(s1 - s0) / SR; f = note(m)
    out[s0:s1] += 0.05 * np.exp(-tt * 1.4) * (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * 2.01 * f * tt) * np.exp(-tt * 3))
# simple reverb: a few decaying taps
wet = np.zeros(N)
for d, g in [(0.087, .35), (0.131, .3), (0.197, .25), (0.293, .2), (0.411, .15), (0.577, .1)]:
    k = int(d * SR); wet[k:] += g * out[:-k]
mix = out + 0.6 * wet
# low-pass-ish smoothing
mix = np.convolve(mix, np.ones(6) / 6, mode="same")
fade = np.ones(N); fi, fo = int(3 * SR), int(5 * SR)
fade[:fi] = np.linspace(0, 1, fi) ** 2; fade[-fo:] = np.linspace(1, 0, fo) ** 2
mix *= fade; mix /= np.max(np.abs(mix)) + 1e-9; mix *= 0.7
st = np.stack([mix, np.roll(mix, int(0.012 * SR))], 1)
with wave.open('/tmp/claude-0/s/428275218543/scratchpad/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
print('ok')

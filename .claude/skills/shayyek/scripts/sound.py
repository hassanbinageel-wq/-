#!/usr/bin/env python3
"""sound.py WORK --out mix.wav [--no-music] [--sfx-db -13]
Reads plan.json, places a sound on every moving item, adds a quiet bed, ducks both under the voice, masters to -14 LUFS."""
import argparse, json, re, subprocess, wave
import numpy as np
SR = 48000; rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4)), len(x))
nz = lambda d, lo, hi: (lambda x: x / (np.abs(x).max() + 1e-9))(band(rng.standard_normal(int(d * SR)), lo, hi))
def sweep(d, f0, f1, dec): t = T(d); return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / d)) / SR) * np.exp(-t * dec)
def pop(f=640): return sweep(.12, f, f * 1.6, 30) * .7 + .15 * np.pad(nz(.02, 1500, 7000), (0, int(.12 * SR) - int(.02 * SR)))
def whoosh(d, lo=400, hi=6000, peak=.5): t = T(d) / d; e = np.where(t < peak, (t / peak) ** 2, ((1 - t) / (1 - peak)) ** 1.5); return nz(d, lo, hi) * e
def bell(m, d=1.1): t = T(d); f = 440 * 2 ** ((m - 69) / 12); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * c) for r, a, c in ((1, .6, 4), (2, .25, 6), (3.01, .15, 9)))
def hit(): t = T(.6); return np.sin(2 * np.pi * np.cumsum(48 + 90 * np.exp(-t * 32)) / SR) * np.exp(-t * 8) + .2 * nz(.6, 200, 2500) * np.exp(-t * 40)
def tick(): return nz(.03, 2500, 9000) * np.exp(-T(.03) * 160)
def main():
    ap = argparse.ArgumentParser(); ap.add_argument("work"); ap.add_argument("--out"); ap.add_argument("--no-music", action="store_true"); ap.add_argument("--sfx-db", type=float, default=-13)
    a = ap.parse_args(); P = json.load(open(f"{a.work}/plan.json")); M = json.load(open(f"{a.work}/meta.json")); D = M["n"] / M["fps"]
    fx = np.zeros((2, int((D + 2) * SR))); mus = np.zeros_like(fx)
    def add(s, t, g, pan=0., bus=fx):
        i = int(t * SR); s = np.asarray(s)
        if i < 0: s, i = s[-i:], 0
        s = s[:bus.shape[1] - i]; bus[0, i:i + len(s)] += s * g * np.cos((pan + 1) * np.pi / 4) * 1.4; bus[1, i:i + len(s)] += s * g * np.sin((pan + 1) * np.pi / 4) * 1.4
    end = lambda s, t, g, pan=0.: add(s, t - len(s) / SR, g, pan)
    side = lambda o: np.clip((o.get("x", 540) - 540) / 540, -1, 1) * .5
    for n, o in enumerate(P["items"]):
        y, t = o["type"], o["a"]
        if y == "curve":
            for (p, u), (q, v) in zip(o["keys"], o["keys"][1:]):
                if v > u: add(whoosh(q - p + .15, 300, 5000, .7), p, .10 + .22 * (v - u) / max(.3, q - p) ** .5)
        elif y == "word": add(hit(), t, .6) if o.get("pop") else add(whoosh(.2, 900, 7000), t - .02, .10, side(o))
        elif y in ("chip", "point"): add(pop(600 + 110 * (n % 4)), t + .04, .4, side(o))
        elif y == "flyer":
            add(pop(620), t, .35, -.4); add(whoosh(.75, 500, 9000), o["out"][0], .4, .3)
            if "back" in o: end(whoosh(.5, 500, 8000, .75), o["back"][1], .4); add(pop(880), o["back"][1], .45, -.1)
        elif y == "brand": [add(bell(m), t + .05 + i * .07, .22, -.2 + i * .2) for i, m in enumerate((86, 90, 93))]; add(hit(), t, .35)
        elif y == "tick": add(pop(980), t, .45, .3)
        elif y == "field": add(pop(640), t, .35); [add(tick(), o["typeAt"] + i * .09, .3) for i in range(len(re.sub("[\u064b-\u0652]", "", o["s"])))]; add(tick(), o["sendAt"], .5); add(whoosh(.3, 900, 9000), o["sendAt"], .22, -.3)
        elif y == "reply": add(bell(86), t, .25); add(bell(93), t + .09, .25)
        elif y == "steps": [add(pop(620 + 100 * i), r["at"], .4) for i, r in enumerate(o["rows"])]
        elif y == "counter": [add(tick(), t + o.get("dur", 1) * (i / 14) ** 2, .22) for i in range(14)]
        elif y == "end": add(whoosh(.25, 900, 7000), t, .12)
    if not a.no_music:
        b = 60 / 104; stop = P.get("musicEnd", min([o["a"] for o in P["items"] if o["type"] == "end"] + [D]) - .3); i = 0
        for c in [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]] * 40:
            t0 = .3 + i * 4 * b; d = min(4 * b, stop - t0); i += 1
            if d < .3: break
            t = T(d + .3); e = np.minimum(1, t / .25) * np.minimum(1, (d + .3 - t) / .3)
            add(sum(np.sin(2 * np.pi * 440 * 2 ** ((m - 69) / 12) * t + k) + .3 * np.sin(4 * np.pi * 440.6 * 2 ** ((m - 69) / 12) * t) for k, m in enumerate(c[1:])) * e, t0, .045, 0, mus)
            for j in range(int(d / b)):
                add(hit(), t0 + j * b, .16 if j % 2 == 0 else .07, 0, mus); add(tick(), t0 + (j + .5) * b, .07, .2, mus); add(sweep(.3, 440 * 2 ** ((c[0] - 69) / 12), 440 * 2 ** ((c[0] - 69) / 12), 7), t0 + j * b, .14, 0, mus)
    m = (fx + mus)[:, :int(D * SR)]; m *= .7 / max(np.abs(m).max(), 1e-6); bed = f"{a.work}/bed.wav"
    with wave.open(bed, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m.T * 32767).astype("<i2").tobytes())
    lufs = lambda f: float(re.findall(r"I:\s+(-?[\d.]+) LUFS", subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", f, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr)[-1])
    v = -14 - lufs(f"{a.work}/voice.wav"); out = a.out or f"{a.work}/mix.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{a.work}/voice.wav", "-i", bed, "-filter_complex", f"[0:a]volume={v:.2f}dB,asplit[v][k];[1:a]volume={a.sfx_db - 7 - lufs(bed) - 0:.2f}dB[s];[s][k]sidechaincompress=threshold=.05:ratio=2.5:attack=8:release=220[d];[v][d]amix=2:normalize=0,alimiter=limit=.84:level=0,apad", "-t", str(D), "-ar", "48000", out], check=True)
    print(f"{out}: {lufs(out)} LUFS")
main()

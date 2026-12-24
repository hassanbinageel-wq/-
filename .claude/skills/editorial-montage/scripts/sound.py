#!/usr/bin/env python3
"""sound.py PROJECT --out mix.wav [--no-music] [--music FILE] [--sfx-db -13] [--music-db -22] [--raw-voice]
Voice chain + camera whooshes + object hits + a drone whose sub drops out at plan.sound.drop. Everything is synthesised,
so nothing needs a licence. Target: -14 LUFS, -1 dBTP."""
import argparse, json, subprocess, numpy as np
from scipy import signal as S
from scipy.io import wavfile
R = 48000; rng = np.random.default_rng(3)
db = lambda v: 10 ** (v / 20); T = lambda d: np.arange(int(d * R)) / R
def filt(x, lo, hi, n=2): return S.sosfilt(S.butter(n, [lo, hi], "band", fs=R, output="sos"), x, axis=0)
def low(x, f, n=2): return S.sosfilt(S.butter(n, f, fs=R, output="sos"), x, axis=0)
def norm(x, p=1.0): return x / (np.abs(x).max() + 1e-9) * p
def whoosh(d=.95, pk=.45, pan=0, f0=260, f1=2600):
    n = int(d * R); t = np.arange(n) / n; env = np.where(t < pk, (t / pk) ** 2.6, ((1 - t) / (1 - pk)) ** 2.4)
    x = rng.standard_normal(n); out = np.zeros(n); lo, hi = np.log(f0), np.log(f1); B = 9     # crossfaded band-pass sweep
    for i in range(B): c = np.exp(lo + (hi - lo) * i / (B - 1)); out += filt(x, c * .7, min(c * 1.45, 20000)) * np.exp(-((env - i / (B - 1)) * B / 2) ** 2)
    out = norm(out * env); p = np.clip(.5 + pan * (t - pk) * .9, 0, 1); return np.stack([out * np.sqrt(1 - p), out * np.sqrt(p)], 1) * 1.2
def st(x): return np.stack([x, x], 1)
def thump(f=70, d=.35, click=.12): t = T(d); return st(np.sin(2 * np.pi * (f * t + 26 * (1 - np.exp(-t * 34)) / 34 * 2)) * np.exp(-t * 13) + click * filt(rng.standard_normal(len(t)), 900, 5000) * np.exp(-t * 90))
def boom(): t = T(1.5); return st(norm(np.sin(2 * np.pi * (43 * t + 3.2 * (1 - np.exp(-t * 16)))) * np.exp(-t * 3.4) + .5 * low(rng.standard_normal(len(t)), 420) * np.exp(-t * 17)))
def tick(f=2100): t = T(.03); return st(np.sin(2 * np.pi * f * t) * np.exp(-t * 210))
def slash(): t = T(.24); return st(norm(filt(rng.standard_normal(len(t)), 2600, 9000) * np.sin(np.pi * np.clip(t / .24, 0, 1)) ** 2 * np.exp(-t * 6)))
def creak(): t = T(.5); x = S.sawtooth(2 * np.pi * np.cumsum(58 + 34 * np.sin(t * 7)) / R); return st(norm(filt(x, 300, 1800) * np.sin(np.pi * t / .5) ** 1.5))
def drone(d, drop):                                    # dark D minor bed; the sub leaves at `drop`, the air stays
    n = int(d * R); t = np.arange(n) / R; out = np.zeros((n, 2))
    for f, a in ((146.83, .5), (174.61, .34), (220, .34), (293.66, .16), (349.23, .1)):
        for c in (0, 1): lfo = .7 + .3 * np.sin(2 * np.pi * t * (.05 + f / 9000) + c * 1.3); out[:, c] += a * lfo * (np.sin(2 * np.pi * f * (1 + (c - .5) * .0016) * t) + .35 * np.sin(4 * np.pi * f * t + c))
    out = low(out, 1500); beat = np.zeros(n); k = thump(48, .5, 0)[:, 0]
    for b in np.arange(.02, d, 60 / 92 * 2): i = int(b * R); e = min(n, i + len(k)); beat[i:e] += k[:e - i]
    sub = .55 * np.sin(2 * np.pi * 36.7 * t) * (.8 + .2 * np.sin(t * .9)) + .5 * beat
    if drop is not None: sub *= np.interp(t, [0, drop - .03, drop + .06], [1, 1, .05]); out *= np.interp(t, [0, drop - .05, drop, drop + .55, drop + 1.1], [1, 1, .1, .1, 1])[:, None]
    return norm((out * .5 + sub[:, None]) * np.interp(t, [0, .5, d - 1.2, d], [0, 1, 1, 0])[:, None])
def lufs(f):
    o = subprocess.run(["ffmpeg", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr.split("Summary:")[1]
    return float(o.split("I:")[1].split()[0]), float(o.split("Peak:")[1].split()[0])
def main():
    a = argparse.ArgumentParser(); a.add_argument("proj"); a.add_argument("--out", default="mix.wav"); a.add_argument("--no-music", action="store_true"); a.add_argument("--music"); a.add_argument("--sfx-db", type=float, default=-13); a.add_argument("--music-db", type=float, default=-22); a.add_argument("--raw-voice", action="store_true"); a = a.parse_args()
    P = json.load(open(f"{a.proj}/plan.json")); D = P["duration"]; n = int(D * R); so = P.get("sound", {}); v = f"{a.proj}/voice.wav"; tmp = f"{a.proj}/.voice.wav"
    chain = "anull" if a.raw_voice else "highpass=f=75,equalizer=f=240:t=q:w=1:g=-2,equalizer=f=3600:t=q:w=1.1:g=2.5,deesser=i=0.35,acompressor=threshold=-22dB:ratio=3:attack=8:release=140:makeup=2,loudnorm=I=-15:TP=-2:LRA=7"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", v, "-af", chain, "-ar", str(R), "-ac", "2", "-c:a", "pcm_f32le", tmp], check=True)
    _, x = wavfile.read(tmp); voice = np.zeros((n, 2)); m = min(n, len(x)); voice[:m] = x[:m]; fx = np.zeros((n, 2))
    def add(y, t, g):
        i = int(t * R)
        if i < 0: y = y[-i:]; i = 0
        e = min(n, i + len(y))
        if e > i: fx[i:e] += y[:e - i] * db(g)
    pan = {"pushR": 1, "pushL": -1}
    for i, s in enumerate(P["scenes"]):
        k = s.get("enter", "pushR") if i else "cut"
        if k.startswith("push"): add(whoosh(pan=pan.get(k, 0)), s["at"] - .45, 0)
        elif k == "zoom": add(whoosh(.62, .68, 0, 200, 3400), s["at"] - .42, 0); add(thump(58), s["at"], -3)
        elif k == "portal": add(creak(), s["at"] - .42, -7); add(whoosh(.8, .55, 0, 160, 1500), s["at"] - .42, -2)
        for w in [w for l in s.get("lines", []) if l["kind"] in ("hero", "mega") for w in l["words"][:1]]: add(thump(82, .25, .05), w["at"], -9)
        for q in s.get("strikes", []): add(slash(), q["at"] - .03, -5)
        for q in (s["visual"] if isinstance(s.get("visual"), list) else [s.get("visual") or {}]):
            if q.get("type") == "seal": add(boom(), q["at"] + .27, 3)
            if q.get("type") == "network" and "at" in q: add(thump(52, .5), q["at"], 0)
            if q.get("type") == "counter":
                d = q.get("dur", .75); last = 0
                for j in range(1, 200): u = 1 - (1 - j / 200) ** 4; c = int(u * 22); (c > last) and add(tick(1700 + 25 * c), q["at"] + d * j / 200, -13); last = c
                add(thump(60), q["at"] + d * .8, -3)
    KIT = {"thump": lambda: thump(64, .4), "boom": boom, "tick": tick, "slash": slash,
           "key": lambda: thump(150, .09, .9), "drop": lambda: thump(105, .2, .35), "whoosh": lambda: whoosh(.6, .5, 0, 300, 2400)}
    for h in so.get("hits", []): add(KIT[h["k"]](), h["t"], h.get("g", -4))          # objects of this film: {"t":3.2,"k":"key","g":-4}
    for c in so.get("clicks", []):                                                   # a run of ticks that slows down: {"from":1,"to":2,"n":30}
        for j in range(c["n"]): add(tick(1900 + 12 * j), c["from"] + (c["to"] - c["from"]) * (1 - (1 - j / c["n"]) ** (1 / 2.4)), c.get("g", -13))
    e = np.sqrt(low(np.abs(voice).mean(1) ** 2, 6, 1).clip(0)); duck = 1 - .5 * np.clip(e / (np.percentile(e, 90) + 1e-9), 0, 1)
    mix = voice + fx * db(a.sfx_db) * (.55 + .45 * duck)[:, None]
    if not a.no_music:
        if a.music: subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.music, "-ar", str(R), "-ac", "2", "-c:a", "pcm_f32le", tmp], check=True); y = wavfile.read(tmp)[1]; y = np.tile(y, (int(np.ceil(n / len(y))), 1))[:n]; y = norm(y) * np.interp(np.arange(n) / R, [0, .3, D - 1.2, D], [0, 1, 1, 0])[:, None]
        else: y = drone(D, so.get("drop"))
        mix = mix + y[:n] * db(a.music_db + 8) * duck[:, None]
    wavfile.write(tmp, R, mix.astype(np.float32)); I, _ = lufs(tmp)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", f"volume={-14 - I}dB,alimiter=limit=0.84:level=0:attack=3:release=60,aresample={R}", "-c:a", "pcm_s16le", a.out], check=True)
    subprocess.run(["rm", tmp]); print("mix: %.1f LUFS, peak %.1f dBTP" % lufs(a.out))
main()

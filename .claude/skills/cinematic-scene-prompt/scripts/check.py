#!/usr/bin/env python3
"""Check a cinematic prompt: timings, needed parts, gaze and speed contradictions, vague words.
usage: check.py prompt.txt [--duration 15]   exit 1 on any ERROR"""
import argparse, re, sys

a = argparse.ArgumentParser()
a.add_argument("file"); a.add_argument("--duration", type=float)
o = a.parse_args()
t = open(o.file, encoding="utf-8").read()
m = re.search(r"```text\n(.*?)```", t, re.S)
t = m.group(1) if m else t
low = t.lower()
err, warn = [], []

N = r"(\d+(?:\.\d+)?)"
shots = [(float(x), float(y), s) for x, y, s in
         re.findall(rf"^(?:Shot\s+\d+,\s*)?{N}\s*[-–]\s*{N}\s*s\b\.?(.*)$", t, re.M | re.I)]
dur = o.duration
if dur is None:
    d = re.search(rf"{N}[- ]second", t, re.I)
    dur = float(d.group(1)) if d else None
if not shots:
    err.append("no timed shots found (expected 'Shot 1, 0-3 s. ...')")
else:
    if shots[0][0] != 0: err.append(f"first shot starts at {shots[0][0]:g}, not 0")
    for i, (p, q) in enumerate(zip(shots, shots[1:]), 1):
        if p[1] != q[0]: err.append(f"gap or overlap after shot {i}: {p[1]:g} -> {q[0]:g}")
    for i, (x, y, s) in enumerate(shots, 1):
        if y <= x: err.append(f"shot {i} has no length")
        elif y - x < 1: warn.append(f"shot {i} lasts under 1 s")
        if len(s.split()) < 12: warn.append(f"shot {i} is thin: say size, action, light and eyes")
        if re.search("[«「“\"]", s) and y - x < 2.5: warn.append(f"shot {i} has a spoken line in {y-x:g} s")
    if dur is None: warn.append("total length is not stated")
    elif shots[-1][1] != dur: err.append(f"shots end at {shots[-1][1]:g} s, length is {dur:g} s")
    w = re.search(r"\b(one|two|three|four|five|six|seven|eight|nine|ten)\b(?: \w+)? shots", low)
    if w:
        n = "one two three four five six seven eight nine ten".split().index(w.group(1)) + 1
        if n != len(shots): err.append(f"headline says {n} shots, found {len(shots)}")

for name, pat in {"light": r"^light:", "colour": r"^colou?r:", "acting": r"^acting:", "rules": r"^rules\b",
                  "sound": r"live sound|sound:", "a named frame side": r"frame (left|right)"}.items():
    if not re.search(pat, low, re.M): warn.append(f"missing: {name}")

if "normal speed in every" in low or "real speed in every" in low:
    if re.search(r"^(shot.*)?slow shutter", low, re.M): err.append("normal speed in every shot, but a shot is SLOW SHUTTER")
if re.search(r"\[[^\]\n]{1,80}\]", t): err.append("unfilled [bracket] left in the prompt")
for x in ("cinematic lighting", "masterpiece", "ultra realistic", "hyperrealistic", "8k", "award-winning", "stunning", "breathtaking"):
    if x in low: warn.append(f"empty words: '{x}'; describe what is seen")
refs = sorted(set(re.findall(r"@image\d+", t)))
print(f"{len(shots)} shots, {len(t)} characters, references: {', '.join(refs) or 'none'}")
if len(t) > 10500: warn.append("longer than any prompt in the reviewed set (about 10,300 characters)")
for e in err: print("ERROR", e)
for x in warn: print("WARN ", x)
if not err and not warn: print("clean")
sys.exit(bool(err))

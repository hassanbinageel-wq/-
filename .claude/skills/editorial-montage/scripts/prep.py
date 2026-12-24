#!/usr/bin/env python3
"""Prepare a talking-head clip: audio, word timings, person cut-out, face boxes.
  prep.py VIDEO WORKDIR [--start S --end S] [--lang ar] [--size 1280] [--no-words] [--no-matte]
Writes WORKDIR/{voice.wav, words.json, person/00000.webp..., person.json}. Frames are 30 fps, grayscale + alpha.
"""
import argparse, json, os, re, subprocess, sys, urllib.request
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import numpy as np, cv2
from PIL import Image

RVM = "https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx"
U2 = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx"
FPS = 30
CACHE = os.path.expanduser("~/.cache/editorial-montage")
def model(url):
    f = os.path.join(CACHE, url.rsplit("/", 1)[1])
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True); urllib.request.urlretrieve(url, f + ".part"); os.rename(f + ".part", f)
    return f

class Guard:
    """Second opinion every few frames. RVM has the better edges and fingers, but it can swallow a lamp or a
    white wall that touches the head; U2-Net knows what a person is. Its mask, dilated, limits RVM's."""
    def __init__(s, so): import onnxruntime as ort; s.n = ort.InferenceSession(model(U2), so, providers=["CPUExecutionProvider"])
    def __call__(s, f):
        h, w = f.shape[:2]
        x = ((cv2.resize(f, (320, 320)).astype(np.float32) / 255 - [.485, .456, .406]) / [.229, .224, .225]).astype(np.float32)
        b = s.n.run(None, {s.n.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
        b = cv2.resize((b - b.min()) / (np.ptp(b) + 1e-6), (w, h)); m = (b > .15).astype(np.uint8)
        el = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
        wide, tight = cv2.dilate(m, el(int(w * .03))), cv2.dilate(m, el(max(2, int(w * .005))))
        ys = np.where(m.sum(1) > w * .02)[0]
        if len(ys):                                   # above and beside the crown, stay tight
            t = ys[0]; xs = np.where(m[t:t + max(4, (h - t) // 5)].any(0))[0]; r = int(w * .04)
            y1 = t + (h - t) // 12; a, z = max(0, xs[0] - r), xs[-1] + r; wide[:y1, a:z] = tight[:y1, a:z]
        return cv2.GaussianBlur(wide.astype(np.float32), (0, 0), max(1, w * .002))

def save(path, rgba): Image.fromarray(rgba).save(path, quality=88, method=0, alpha_quality=92)
def sh(*a): subprocess.run(a, check=True)

REL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/"
WHISPER = "sherpa-onnx-whisper-turbo"                                               # the text: 540 MB
CTC = "sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12"         # the clock: 280 MB

def asr_dir(name):
    d = os.path.join(CACHE, name); ok = os.path.join(d, ".ok")
    if not os.path.exists(ok):
        os.makedirs(d, exist_ok=True); f = d + ".tar.bz2"
        sh("curl", "-sSfL", "--retry", "5", "-C", "-", "-o", f, REL + name + ".tar.bz2")
        sh("tar", "xjf", f, "--strip-components=1", "-C", d); os.remove(f); open(ok, "w").close()
    return d

def norm(s):
    s = re.sub("[\u064b-\u0652\u0640\\W_]", "", s.lower())
    for a, b in (("أإآٱ", "ا"), ("ىئ", "ي"), ("ؤ", "و"), ("ة", "ه")): s = re.sub(f"[{a}]", b, s)
    return s

def align(text, chars, times, end):
    """Whisper words onto CTC characters (edit-distance path) -> [word, start, end]."""
    ws = text.split(); A = [(c, k) for k, w in enumerate(ws) for c in norm(w)]; n, m = len(A), len(chars)
    D = np.zeros((n + 1, m + 1)); D[:, 0] = np.arange(n + 1); D[0] = np.arange(m + 1)
    for i in range(1, n + 1):
        for j in range(1, m + 1): D[i, j] = min(D[i-1, j-1] + (A[i-1][0] != chars[j-1]) * 1.1, D[i-1, j] + 1, D[i, j-1] + 1)
    hit = {}; i, j = n, m
    while i and j:
        c = (A[i-1][0] != chars[j-1]) * 1.1
        if abs(D[i, j] - D[i-1, j-1] - c) < 1e-6:
            if not c: hit.setdefault(A[i-1][1], []).append(times[j-1])
            i -= 1; j -= 1
        elif abs(D[i, j] - D[i-1, j] - 1) < 1e-6: i -= 1
        else: j -= 1
    st = [min(hit[k]) if k in hit else None for k in range(len(ws))]; guess = [s is None for s in st]
    known = [k for k, s in enumerate(st) if s is not None]
    if not known: return []
    xs = np.interp(range(len(ws) + 1), known + [len(ws)], [st[k] for k in known] + [max(max(v) for v in hit.values()) + .35])
    return [[w, float(xs[k]), float(min(xs[k+1], max(hit.get(k, [xs[k]])) + .25)), guess[k]] for k, w in enumerate(ws)]

def words(wav, out, lang):
    """Whisper writes the text, a character CTC model gives the clock. Chunks are cut at pauses."""
    import sherpa_onnx
    w, c = asr_dir(WHISPER), asr_dir(CTC); nt = os.cpu_count()
    A = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f"{w}/turbo-encoder.int8.onnx", decoder=f"{w}/turbo-decoder.int8.onnx",
          tokens=f"{w}/turbo-tokens.txt", language=lang, num_threads=nt)
    B = sherpa_onnx.OfflineRecognizer.from_omnilingual_asr_ctc(model=f"{c}/model.int8.onnx", tokens=f"{c}/tokens.txt", num_threads=nt)
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", wav, "-af", "highpass=f=90", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"])
    x = np.frombuffer(raw, np.float32); R = 16000; n = len(x) // 320
    e = np.convolve(np.abs(x[:n * 320]).reshape(n, 320).mean(1), np.ones(9) / 9, "same"); cuts = [0]
    while len(x) - cuts[-1] > 22 * R:                # 20 ms hops: look for the quietest point 14-20 s on
        a, b = cuts[-1] // 320 + 700, cuts[-1] // 320 + 1000; cuts.append((a + int(np.argmin(e[a:b]))) * 320)
    cuts.append(len(x)); W = []
    PAD = 4800                                       # 0.3 s of silence each side: without it the models drop the first words
    for a, b in zip(cuts, cuts[1:]):
        r = []
        for rec in (A, B): s = rec.create_stream(); s.set_option("max_tokens_per_second", "14"); s.accept_waveform(R, np.pad(x[a:b], PAD)); rec.decode_stream(s); r.append(s.result)
        ct = [(q, max(0, t - PAD / R)) for k, t in zip(r[1].tokens, r[1].timestamps) for q in norm(k)]
        got = align(r[0].text, [q for q, _ in ct], [t for _, t in ct], (b - a) / R)
        W += [{"t": t, "s": round(s + a / R, 2), "e": round(z + a / R, 2), **({"guess": 1} if g else {})} for t, s, z, g in got]
        print("TEXT", r[0].text, "\nCTC ", r[1].text)
    json.dump(W, open(out, "w"), ensure_ascii=False, indent=0)
    for w in W: print(f"{w['s']:7.2f} {w['e']:7.2f} {w['t']}{'   (time guessed)' if 'guess' in w else ''}")

def matte(video, work, start, end, size):
    import onnxruntime as ort
    so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count()
    net = ort.InferenceSession(model(RVM), so, providers=["CPUExecutionProvider"]); guard = Guard(so)
    pr = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height:stream_side_data=rotation", "-of", "json", video]))["streams"][0]
    w, h = pr["width"], pr["height"]
    if any(abs(int(d.get("rotation", 0))) % 180 == 90 for d in pr.get("side_data_list", [])): w, h = h, w
    k = min(1, size / max(w, h)); w, h = int(w * k) // 2 * 2, int(h * k) // 2 * 2
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)] + (["-t", str(end - start)] if end else []) + \
          ["-i", video, "-vf", f"fps={FPS},scale={w}:{h}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    d = os.path.join(work, "person"); os.makedirs(d, exist_ok=True)
    r = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    ratio = np.array([min(1, 512 / max(w, h))], np.float32)
    clahe = cv2.createCLAHE(1.6, (6, 6)); boxes = []; i = 0
    pool, jobs = ThreadPoolExecutor(3), deque()
    while True:
        b = p.stdout.read(w * h * 3)
        if len(b) < w * h * 3: break
        f = np.frombuffer(b, np.uint8).reshape(h, w, 3)
        small = cv2.resize(f, (64, 64)).astype(np.float32); cut = i == 0 or np.abs(small - prev).mean() > 22; prev = small
        if cut: r = [np.zeros((1, 1, 1, 1), np.float32)] * 4       # a camera cut in the source: forget the old shot
        if cut or i % 6 == 0: g_mask = guard(f)
        x = (f.astype(np.float32) / 255).transpose(2, 0, 1)[None]
        for _ in range(6 if cut else 1):          # warm the recurrent state on frame 0
            o = net.run(None, {"src": x, "r1i": r[0], "r2i": r[1], "r3i": r[2], "r4i": r[3], "downsample_ratio": ratio})
            r = o[2:]
        a = o[1][0, 0] * g_mask
        # keep the largest body only: other blobs are furniture or a second person's edge
        n, lab, st, _ = cv2.connectedComponentsWithStats((a > .4).astype(np.uint8))
        if n > 2:
            keep = [j for j in range(1, n) if st[j, 4] > .04 * st[1:, 4].max()]
            m = cv2.dilate(np.isin(lab, keep).astype(np.uint8), np.ones((9, 9))); a = a * m
        a = np.clip((a - .06) / .88, 0, 1)
        fg = np.clip(o[0][0].transpose(1, 2, 0) * 255, 0, 255).astype(np.uint8)
        g = cv2.cvtColor(fg, cv2.COLOR_RGB2GRAY)
        g = cv2.addWeighted(g, .45, clahe.apply(g), .55, 0).astype(np.float32)
        body = g[a > .8]
        if cut or not boxes:
            lo, hi = (np.percentile(body, 1.5), np.percentile(body, 98.5)) if len(body) else (0, 255)
        g = np.clip((g - lo) / max(hi - lo, 1), 0, 1)
        g = (np.clip(g * .93 + .02, 0, 1) ** 1.05 * 255).astype(np.uint8)
        g = cv2.addWeighted(g, 1.35, cv2.GaussianBlur(g, (0, 0), 2), -.35, 0)
        jobs.append(pool.submit(save, f"{d}/{i:05d}.webp", np.dstack([g, g, g, (a * 255).astype(np.uint8)])))
        if len(jobs) > 16: jobs.popleft().result()
        # head box from the matte: top of the head, and the width of the head band below it
        ys = np.where((a > .5).sum(1) > w * .02)[0]
        if len(ys):
            top = ys[0]; H = h - top; band = a[top:top + max(int(H * .22), 4)] > .5
            xs = np.where(band.sum(0) > band.shape[0] * .25)[0]
            if len(xs): boxes.append([i, int(xs[0]), int(top), int(xs[-1] - xs[0])])
        i += 1
    for j in jobs: j.result()
    json.dump({"w": w, "h": h, "n": i, "fps": FPS, "head": boxes}, open(f"{work}/person.json", "w"))
    pool.shutdown(); print(f"person: {i} frames {w}x{h}")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("work")
    ap.add_argument("--start", type=float, default=0); ap.add_argument("--end", type=float)
    ap.add_argument("--lang", default="ar")
    ap.add_argument("--size", type=int, default=1280, help="longest side of the cut-out"); ap.add_argument("--no-words", action="store_true"); ap.add_argument("--no-matte", action="store_true")
    a = ap.parse_args(); os.makedirs(a.work, exist_ok=True); wav = f"{a.work}/voice.wav"
    sh("ffmpeg", "-v", "error", "-y", "-ss", str(a.start), *(["-t", str(a.end - a.start)] if a.end else []), "-i", a.video,
       "-vn", "-ac", "2", "-ar", "48000", wav)
    if not a.no_matte: matte(a.video, a.work, a.start, a.end, a.size)
    if not a.no_words: words(wav, f"{a.work}/words.json", a.lang)

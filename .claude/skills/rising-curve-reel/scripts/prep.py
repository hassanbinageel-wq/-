#!/usr/bin/env python3
"""Prepare a talking-head clip for the rising-curve style.
  prep.py VIDEO WORK [--start S --end S] [--lang ar] [--keep x0,y0,x1,y1 --keep-until S] [--no-words] [--no-matte]
Writes WORK/{voice.wav, words.json, F/bNNNN.jpg (frames), F/pNNNN.webp (speaker in colour + alpha), meta.json}.
Frames are 1080x1920 (cover crop) at the source frame rate. --keep holds a saturated object of the set (a 3D logo,
a product) in front of the graphics as well: give its box in 1080x1920 pixels.
"""
import argparse, json, os, re, subprocess, urllib.request
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2

RVM = "https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx"
CACHE = os.path.expanduser("~/.cache/editorial-montage")          # shared with the editorial-montage skill
def model(url):
    f = os.path.join(CACHE, url.rsplit("/", 1)[1])
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True); urllib.request.urlretrieve(url, f + ".part"); os.rename(f + ".part", f)
    return f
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

def matte(work, i0, i1, keep, keep_until, threads):
    import onnxruntime as ort
    so = ort.SessionOptions(); so.intra_op_num_threads = threads
    net = ort.InferenceSession(model(RVM), so, providers=["CPUExecutionProvider"]); prev = None; heads, cuts = {}, []
    zero = lambda: [np.zeros((1, 1, 1, 1), np.float32)] * 4
    for i in range(i0, i1):
        f = cv2.imread(f"{work}/F/b{i:04d}.jpg"); rgb = cv2.cvtColor(f, cv2.COLOR_BGR2RGB); H, W = f.shape[:2]
        s = cv2.resize(f, (64, 64)).astype(np.float32); cut = prev is None or np.abs(s - prev).mean() > 18; prev = s
        if cut:
            r = zero()
            if i > i0: cuts.append(i)
        x = (rgb.astype(np.float32) / 255).transpose(2, 0, 1)[None]
        for _ in range(5 if cut else 1):
            o = net.run(None, {"src": x, "r1i": r[0], "r2i": r[1], "r3i": r[2], "r4i": r[3], "downsample_ratio": np.array([.3], np.float32)}); r = o[2:]
        a = np.clip((o[1][0, 0] - .05) / .9, 0, 1); fg = np.clip(o[0][0].transpose(1, 2, 0) * 255, 0, 255); A = a
        n, lab, st, _ = cv2.connectedComponentsWithStats((a > .4).astype(np.uint8))
        if n > 2:
            k = [j for j in range(1, n) if st[j, 4] > .04 * st[1:, 4].max()]; A = a * cv2.dilate(np.isin(lab, k).astype(np.uint8), np.ones((9, 9)))
        ys = np.where((A > .5).sum(1) > W * .02)[0]
        if len(ys):
            t = int(ys[0]); band = A[t:t + max(8, int((H - t) * .2))] > .5; xs = np.where(band.sum(0) > band.shape[0] * .3)[0]
            if len(xs): w = int(xs[-1] - xs[0]); heads[i] = [int(xs[0]), t, w, int(w * 1.3)]
        if keep and i < keep_until:
            hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV).astype(np.float32); m = np.clip((hsv[..., 1] - 88) / 22, 0, 1); x0, y0, x1, y1 = keep
            box = np.zeros_like(m); box[y0:y1, x0:x1] = 1; m *= box; m[a > .3] = 0
            n, lab, st, _ = cv2.connectedComponentsWithStats((m > .5).astype(np.uint8)); q = np.isin(lab, [j for j in range(1, n) if st[j, 4] > 3000]).astype(np.float32)
            A = np.maximum(A, cv2.GaussianBlur(cv2.morphologyEx(q, cv2.MORPH_CLOSE, np.ones((7, 7))), (0, 0), 1.1))
        c = np.where((a > .02)[..., None], fg, rgb).astype(np.uint8)
        cv2.imwrite(f"{work}/F/p{i:04d}.webp", np.dstack([cv2.cvtColor(c, cv2.COLOR_RGB2BGR), (A * 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 94])
    return heads, cuts

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("video"); ap.add_argument("work")
    ap.add_argument("--start", type=float, default=0); ap.add_argument("--end", type=float); ap.add_argument("--lang", default="ar")
    ap.add_argument("--keep"); ap.add_argument("--keep-until", type=float, default=1e9)
    ap.add_argument("--no-words", action="store_true"); ap.add_argument("--no-matte", action="store_true")
    a = ap.parse_args(); W = a.work; os.makedirs(f"{W}/F", exist_ok=True); cutargs = ["-ss", str(a.start)] + (["-t", str(a.end - a.start)] if a.end else [])
    sh("ffmpeg", "-v", "error", "-y", *cutargs, "-i", a.video, "-vn", "-ac", "2", "-ar", "48000", f"{W}/voice.wav")
    if not a.no_matte:
        st = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate", "-of", "json", a.video]))["streams"][0]
        p, q = map(int, st["avg_frame_rate"].split("/")); fps = min(30, round(p / q, 3))
        sh("ffmpeg", "-v", "error", "-y", *cutargs, "-i", a.video, "-vf", f"fps={fps},scale=1080:1920:force_original_aspect_ratio=increase:out_range=full,crop=1080:1920", "-start_number", "0", "-q:v", "2", f"{W}/F/b%04d.jpg")
        n = len([f for f in os.listdir(f"{W}/F") if f[0] == "b"]); model(RVM); k = max(1, os.cpu_count() // 2); e = [n * i // k for i in range(k + 1)]
        keep = tuple(map(int, a.keep.split(","))) if a.keep else None
        with ProcessPoolExecutor(k) as ex: R = [j.result() for j in [ex.submit(matte, W, e[i], e[i + 1], keep, a.keep_until * fps, 2) for i in range(k)]]
        heads = {str(i): h for r in R for i, h in r[0].items()}
        json.dump({"fps": fps, "n": n, "cuts": [round(c / fps, 3) for r in R for c in r[1]], "heads": heads}, open(f"{W}/meta.json", "w")); print(f"{n} frames at {fps} fps; cuts", [round(c / fps, 2) for r in R for c in r[1]])
    if not a.no_words: words(f"{W}/voice.wav", f"{W}/words.json", a.lang)

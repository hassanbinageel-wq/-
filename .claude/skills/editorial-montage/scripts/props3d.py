#!/usr/bin/env python3
"""Ray-march small monochrome 3D props with one red accent: props3d.py OUTDIR [name ...]
Names: chain, dallah, cup, table, phone. Transparent PNG, except the ones with a grey studio backdrop (chain, pot, phone card)."""
import sys, os, numpy as np, cv2
V = lambda *a: np.array(a, np.float32)
ln = lambda p: np.sqrt((p * p).sum(-1))
def rx(p, a): c, s = np.cos(a), np.sin(a); return np.stack([p[..., 0], c*p[..., 1]-s*p[..., 2], s*p[..., 1]+c*p[..., 2]], -1)
def ry(p, a): c, s = np.cos(a), np.sin(a); return np.stack([c*p[..., 0]+s*p[..., 2], p[..., 1], -s*p[..., 0]+c*p[..., 2]], -1)
def rz(p, a): c, s = np.cos(a), np.sin(a); return np.stack([c*p[..., 0]-s*p[..., 1], s*p[..., 0]+c*p[..., 1], p[..., 2]], -1)
def smin(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b*(1-h)+a*h-k*h*(1-h)
def box(p, b, r=0): q = np.abs(p)-V(*b)+r; return ln(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-r
def link(p, le, r1, r2): x = np.abs(p[..., 0])-le; x = np.maximum(x, 0); return np.hypot(np.hypot(x, p[..., 1])-r1, p[..., 2])-r2
def revolve(p, prof):                       # prof: (y, radius) knots, bottom to top
    y = p[..., 1]; r = np.hypot(p[..., 0], p[..., 2]); ys, rs = np.array(prof).T
    yy = np.linspace(ys[0], ys[-1], 200); rr = np.interp(yy, ys, rs)
    k = np.ones(21)/21; rr = np.convolve(np.pad(rr, 10, "edge"), k, "valid")
    d = (r-np.interp(y, yy, rr))*.6
    return np.maximum(d, np.maximum(ys[0]-y, y-ys[-1]))
def caps(p, a, b, ra, rb):
    a, b = V(*a), V(*b); ab = b-a; h = np.clip(((p-a)@ab)/(ab@ab), 0, 1); return ln(p-a-h[..., None]*ab)-(ra+(rb-ra)*h)

def s_chain(p):
    q = rz(p, -.62); out = []
    for i in (-2, -1, 0, 1, 2):
        l = q-V(i*1.22, 0, 0); l = rx(l, .55 if i % 2 == 0 else -1.0); out.append((link(l, .42, .36, .125), 1 if i == 0 else 0))
    return out
POT = [(-1.05,.62),(-.98,.66),(-.85,.60),(-.5,.80),(-.2,.78),(.15,.50),(.45,.34),(.62,.36),(.7,.44),(.76,.44),(.95,.30),(1.1,.13),(1.2,.07),(1.3,.12),(1.42,.05),(1.6,.015)]
def pot(p):
    b = revolve(p, POT)
    s = smin(caps(p, (-.45,-.25,0), (-.95,.35,0), .20, .11), caps(p, (-.95,.35,0), (-1.42,.62,0), .11, .045), .12)
    q = p-V(.62,.08,0); h = np.maximum(np.hypot(np.hypot(q[..., 0]*.85, q[..., 1])-.55, q[..., 2])-.055, -(q[..., 0]+.36))
    return np.minimum(smin(b, s, .1), h)
def cup(p):
    o = revolve(p, [(-.34,.20),(-.28,.22),(-.2,.20),(.1,.36),(.36,.44)]); i = revolve(p-V(0,.05,0), [(-.18,.05),(-.1,.16),(.1,.32),(.5,.44)])
    return np.maximum(o, -i)
def s_dallah(p): return [(pot(p), 0)]
def s_cup(p): return [(cup(p*.42)/.42, 1)]
def s_pot(p): return [(pot(p*1.05-V(-.1,-.0,0)), 0), (cup((p-V(.95,-.82,.75))*1.15)/1.15, 1), (p[..., 1]+1.02, 2)]
def s_table(p):
    d = box(p-V(0,-.55,0), (2.2,.05,.5), .02)
    for x in (-1.9, 1.9):
        for z in (-.36, .36): d = np.minimum(d, box(p-V(x,-1.15,z), (.05,.6,.05), .015))
    d = np.minimum(d, box(p-V(0,-1.35,.36), (1.9,.035,.035), .01))
    bk = np.minimum(box(p-V(.75,-.45,.05), (.36,.035,.24), .01), box(p-V(.77,-.38,.05), (.33,.03,.22), .01))
    c = caps(p, (1.55,-1.7,.6), (1.32,.05,.55), .03, .03); q = p-V(1.13,.05,.55)
    c = np.minimum(c, np.where(q[..., 1] > 0, np.hypot(np.hypot(q[..., 0], q[..., 1])-.19, q[..., 2])-.03, 9))
    return [(d, 3), (pot((p-V(-1.05,-.12,0))*2.6)/2.6, 0), (cup((p-V(-.1,-.36,.1))*2.3)/2.3, 1), (bk, 4), (c, 3)]
def s_phone(p):
    q = rz(ry(rx(p, -.12), .42), .08); o = [(box(q, (.72,1.42,.09), .09), 5), (box(q-V(0,.92,.1), (.55,.2,.03), .03), 4)]
    for i in range(3):
        for j in range(4): o.append((box(q-V(-.38+i*.38,.38-j*.38,.1), (.13,.13,.03), .03), 1 if (i, j) == (1, 1) else 0))
    return o+[(p[..., 2]+.75, 2)]
#            scene    cam            target     zoom  w    h
S = {"chain": (s_chain, (0,.3,6), (0,0,0), 3.5, 800, 800, 1), "dallah": (s_dallah, (0,.5,7), (-.12,.3,0), 4.3, 1000, 1000, 0),
     "cup": (s_cup, (0,1.3,7), (0,0,0), 6.2, 600, 560, 0), "pot": (s_pot, (.3,.8,7), (0,.12,0), 4.1, 800, 800, 1),
     "table": (s_table, (0,.45,8), (0,-.72,0), 5.3, 1300, 800, 0), "phone": (s_phone, (0,0,7), (0,0,0), 3.6, 800, 800, 1)}
ALB = V((.62,.61,.59),(.80,.045,.08),(.13,.128,.125),(.17,.165,.16),(.85,.83,.78),(.05,.05,.05)); MET = V(.9,.35,0,.12,0,.6)
def env(d):                                 # studio: two soft boxes, a rim strip and a dim floor
    u = np.clip(d[..., 1]*.5+.5, 0, 1); sb = lambda v, w: np.clip((d@(V(*v)/np.linalg.norm(v))-w)/(1-w), 0, 1)**.7
    return .035+.16*u**2+1.5*sb((-.7,.7,.5), .82)+.95*sb((.9,.25,.35), .88)+.6*sb((0,.3,-1), .8)
def render(name, out):
    f, cam, tgt, zoom, W, H, solid = S[name]; ss = 2; w, h = W*ss//2, H*ss//2
    cam, tgt = V(*cam), V(*tgt); fw = tgt-cam; fw /= np.linalg.norm(fw); rt = np.cross(fw, V(0,1,0)); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    x, y = np.meshgrid((np.arange(w)+.5-w/2)/(h/2), -(np.arange(h)+.5-h/2)/(h/2)); d = (x[..., None]*rt+y[..., None]*up+fw*zoom).astype(np.float32); d /= ln(d)[..., None]
    d = d.reshape(-1, 3); sdf = lambda p: np.min([a for a, _ in f(p)], 0)
    t = np.full(len(d), 1., np.float32); live = np.arange(len(d))
    for _ in range(110):
        s = sdf(cam+d[live]*t[live, None]); t[live] += s*.85; live = live[(s > .0012) & (t[live] < 14)]
        if not len(live): break
    hit = t < 13.5; p = cam+d[hit]*t[hit, None]; dv = d[hit]; e = .002
    n = np.stack([sdf(p+V(*o)*e)-sdf(p-V(*o)*e) for o in np.eye(3)], -1); n /= ln(n)[..., None]+1e-9
    m = np.array([k for _, k in f(p[:1])])[np.argmin([a for a, _ in f(p)], 0)]
    L = V(-.55,.75,.6); L /= np.linalg.norm(L); sh = np.ones(len(p), np.float32); tt = np.full(len(p), .03, np.float32)
    for _ in range(28): s = sdf(p+n*.01+L*tt[:, None]); sh = np.minimum(sh, np.clip(7*s/tt, 0, 1)); tt += np.clip(s, .02, .3)
    ao = np.clip(1-1.6*sum((k*.09-sdf(p+n*k*.09))/2**k for k in (1,2,3)), .15, 1)
    dif = np.clip(n@L, 0, 1)*sh; r = dv-2*(dv*n).sum(-1)[:, None]*n; fr = (1-np.clip(-(dv*n).sum(-1), 0, 1))**4; a, mt = ALB[m], MET[m][:, None]
    c = a*(1-mt)*(dif[:, None]*1.25+.16*ao[:, None])+(a*mt+(1-mt)*(.02+.10*fr[:, None])*(m != 2)[:, None])*(env(r)*ao)[:, None]
    img = np.zeros((w*h, 4), np.float32); img[hit, :3] = c; img[hit, 3] = 1; img = img.reshape(h, w, 4)
    img[..., :3] = np.clip(img[..., :3], 0, 1)**(1/2.2)
    if solid: img[..., :3] = np.where(img[..., 3:] > 0, img[..., :3], .22); img[..., 3] = 1
    a = img[..., 3:]; a = cv2.GaussianBlur(a, (3, 3), 0)[..., None]*(a > 0) if not solid else a
    cv2.imwrite(f"{out}/{name}.png", (np.dstack([img[..., 2::-1], a])*255).astype(np.uint8))
if __name__ == "__main__":
    os.makedirs(sys.argv[1], exist_ok=True)
    for n in sys.argv[2:] or S: render(n, sys.argv[1]); print(n)

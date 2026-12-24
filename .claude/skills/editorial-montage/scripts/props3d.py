#!/usr/bin/env python3
"""Ray-march small monochrome 3D props with one red accent: props3d.py OUTDIR [name ...]
Names: chain, dallah, cup, table, phone, camera (film), watch (stopwatch), keys0..4 (red key going down),
hand tools nib brush lens pencil mic (add _r for red) and handle (multi-tool body). Transparent PNG, except the ones with a grey studio backdrop (chain, pot, phone card)."""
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
# --- hand tools: upright, pivot at the bottom (0,-1.4); NAME_r = the same tool in red
def ext(d, z, h, r=.02): q = np.stack([d+r, np.abs(z)-h+r], -1); return ln(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-r
def prof2(p, ys, ws): return (np.abs(p[..., 0])-np.interp(p[..., 1], ys, ws))*.8
def capy(d, y, a, b): return np.maximum(d, np.maximum(a-y, y-b))
def s_nib(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; w = [.16,.20,.30,.34,.30,.16,.02]; d = capy(prof2(p, [-1.4,-.5,-.1,.25,.6,1.05,1.4], w), y, -1.4, 1.4)
    b = ext(d, z+.55*x*x, .05, .03); b = np.maximum(b, .085-np.hypot(x, y-.28)); b = np.maximum(b, -np.maximum(np.abs(x)-.012, .28-y))
    return [(b, 0), (capy(np.hypot(x, z)-.21, y, -1.4, -.45), 3)]
def s_brush(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return [(revolve(p, [(-1.4,.08),(-.9,.13),(-.2,.17),(.05,.14)]), 3), (revolve(p, [(.0,.15),(.2,.19),(.5,.21)]), 0),
            (revolve(p, [(.45,.19),(.7,.25),(.95,.22),(1.2,.11),(1.4,.02)])+.006*np.sin(x*95)*np.sin(z*95), 4)]
def s_lens(p):
    q = p-V(0,.78,0); R = np.hypot(q[..., 0], q[..., 1])
    return [(np.hypot(R-.5, q[..., 2])-.075, 0), (np.maximum(R-.47, ln(q-V(0,0,-1.75))-1.80), 5), (revolve(p, [(-1.4,.10),(-1.2,.15),(-.5,.13),(.1,.09),(.24,.07)]), 3)]
def s_pencil(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; hexa = np.max([np.abs(x*np.cos(a)+z*np.sin(a)) for a in (.35, 1.397, 2.444)], 0); R = np.hypot(x, z); c = (R-np.interp(y, [.7,1.4], [.235,.01]))*.9
    return [(capy(hexa-.2, y, -1.15, .8+.05*np.cos(6*np.arctan2(z, x))), 0), (capy(np.maximum(c, hexa-.205), y, .7, 1.16), 4), (capy(c, y, 1.16, 1.4), 5), (capy(R-.21, y, -1.4, -1.12), 3)]
def s_mic(p):
    q = p-V(0,.92,0); g = .012*np.sin(q[..., 0]*48)*np.sin(q[..., 1]*48)
    return [(ln(q*V(1,.85,1))-.38+g, 0), (np.hypot(np.hypot(p[..., 0], p[..., 2])-.36, p[..., 1]-.74)-.05, 4), (revolve(p, [(-1.4,.15),(-.4,.20),(.45,.27),(.62,.33)]), 3)]
def s_handle(p): return [(box(p, (.42,1.15,.2), .19), 1), (box(p-V(0,-.25,.2), (.06,.42,.03), .03), 4), (np.maximum(np.hypot(p[..., 0], p[..., 1]-.82)-.15, np.abs(p[..., 2]-.2)-.05), 0)]
def cyl(p, r, h, e=.02): return ext(np.hypot(p[..., 0], p[..., 1])-r, p[..., 2], h, e)
def s_camera(p):                            # film camera, two reels; the lens looks at us
    q = ry(p, .30); o = [(box(q-V(0,0,-.35), (.95,.62,.75), .10), 3), (box(q-V(0,-.72,-.35), (.6,.12,.5), .05), 0)]
    for x, y in ((-.52, 1.12), (.60, 1.04)):
        c = ry(q-V(x, y, -.35), 0); d = cyl(c, .56, .17, .05)
        for k in range(5): a = k*1.2566+.3; d = np.maximum(d, .13-np.hypot(c[..., 0]-.33*np.cos(a), c[..., 1]-.33*np.sin(a)))
        o.append((d, 0)); o.append((cyl(c, .10, .22, .03), 3))
    l = q-V(0,-.02,0); R = np.hypot(l[..., 0], l[..., 1])
    o += [(np.maximum(cyl(l-V(0,0,.72), .50, .34, .04), .39-R), 0), (cyl(l-V(0,0,.5), .56, .10, .03), 3), (np.maximum(R-.40, ln(l-V(0,0,-.35))-1.18), 5), (box(q-V(-.72,.42,.42), (.07,.07,.04), .03), 1)]
    return o
def s_watch(p):
    R = np.hypot(p[..., 0], p[..., 1]); o = [(np.hypot((R-1.2)*.9, p[..., 2])-.13, 0), (cyl(p-V(0,0,-.06), 1.15, .05), 5)]
    c = rx(p-V(0,1.52,0), np.pi/2); a = np.arctan2(c[..., 1], c[..., 0]); o += [(ext(np.hypot(c[..., 0], c[..., 1])-.19-.012*np.cos(a*22), c[..., 2], .13, .03), 1), (ext(np.hypot(c[..., 0], c[..., 1])-.10, c[..., 2]-.2, .12, .01), 0)]
    q = rx(rz(p, -.7)-V(0,1.45,0), np.pi/2); return o+[(ext(np.hypot(q[..., 0], q[..., 1])-.11, q[..., 2], .10, .03), 0)]
PRESS = [0.]
def s_keys(p):
    o = [(box(p-V(0,-.55,0), (3.6,.2,2.2), .1), 5)]
    for j in range(-1, 2):
        off = j*.28
        for i in range(-3, 4):
            red = i == 0 and j == 0; q = p-V(i*1.0+off, -.02-(.24*PRESS[0] if red else 0), j*1.0); tp = 1-.13*np.clip(q[..., 1]+.3, 0, .6)
            k = box(np.stack([q[..., 0]/tp, q[..., 1], q[..., 2]/tp], -1), (.45,.27,.45), .10)*.85; k = np.maximum(k, 2.2-ln(q-V(0,2.42,0))); o.append((k, 1 if red else 3))
    return o
TOOLS = {n: (f, (0,0,14), (0,0,0), 9.2, 400, 960, 0) for n, f in (("nib",s_nib),("brush",s_brush),("lens",s_lens),("pencil",s_pencil),("mic",s_mic))}
def reddened(f): return lambda p: [(d, 1 if m == 0 else m) for d, m in f(p)]
#            scene    cam            target     zoom  w    h
S = {"chain": (s_chain, (0,.3,6), (0,0,0), 3.5, 800, 800, 1), "dallah": (s_dallah, (0,.5,7), (-.12,.3,0), 4.3, 1000, 1000, 0),
     "cup": (s_cup, (0,1.3,7), (0,0,0), 6.2, 600, 560, 0), "pot": (s_pot, (.3,.8,7), (0,.12,0), 4.1, 800, 800, 1),
     "table": (s_table, (0,.45,8), (0,-.72,0), 5.3, 1300, 800, 0), "phone": (s_phone, (0,0,7), (0,0,0), 3.6, 800, 800, 1),
     **TOOLS, **{n+"_r": (reddened(t[0]), *t[1:]) for n, t in TOOLS.items()}, "handle": (s_handle, (0,0,14), (0,0,0), 10.5, 480, 1000, 0),
     "camera": (s_camera, (0,.35,8), (0,.42,0), 4.0, 1100, 1100, 0), "watch": (s_watch, (0,0,14), (0,.2,0), 8.4, 1100, 1200, 0),
     **{f"keys{i}": (s_keys, (0,5.2,5.4), (0,-.2,.1), 3.3, 1300, 800, 0) for i in range(5)}}
ALB = V((.62,.61,.59),(.80,.045,.08),(.13,.128,.125),(.17,.165,.16),(.85,.83,.78),(.05,.05,.05)); MET = V(.9,.35,0,.12,0,.6)
def env(d):                                 # studio: two soft boxes, a rim strip and a dim floor
    u = np.clip(d[..., 1]*.5+.5, 0, 1); sb = lambda v, w: np.clip((d@(V(*v)/np.linalg.norm(v))-w)/(1-w), 0, 1)**.7
    return .035+.16*u**2+1.5*sb((-.7,.7,.5), .82)+.95*sb((.9,.25,.35), .88)+.6*sb((0,.3,-1), .8)
def render(name, out):
    f, cam, tgt, zoom, W, H, solid = S[name]; PRESS[0] = int(name[4:])/4 if name.startswith("keys") else 0; ss = 2; w, h = W*ss//2, H*ss//2
    cam, tgt = V(*cam), V(*tgt); fw = tgt-cam; fw /= np.linalg.norm(fw); rt = np.cross(fw, V(0,1,0)); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    x, y = np.meshgrid((np.arange(w)+.5-w/2)/(h/2), -(np.arange(h)+.5-h/2)/(h/2)); d = (x[..., None]*rt+y[..., None]*up+fw*zoom).astype(np.float32); d /= ln(d)[..., None]
    d = d.reshape(-1, 3); sdf = lambda p: np.min([a for a, _ in f(p)], 0)
    far = ln(cam-tgt)+7; t = np.full(len(d), 1., np.float32); live = np.arange(len(d))
    for _ in range(110):
        s = sdf(cam+d[live]*t[live, None]); t[live] += s*.85; live = live[(s > .0012) & (t[live] < far)]
        if not len(live): break
    hit = t < far-.5; p = cam+d[hit]*t[hit, None]; dv = d[hit]; e = .002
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

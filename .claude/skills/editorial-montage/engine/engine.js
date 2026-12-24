// Deterministic timeline: window.seek(t) draws the frame at t seconds. Driven by plan.json (see references/plan.md).
const W = 1080, H = 1920, PRE = .45, POST = .55, stage = document.getElementById('stage');
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out3 = x => 1 - (1 - cl(x)) ** 3, out4 = x => 1 - (1 - cl(x)) ** 4, mix = (a, b, k) => a + (b - a) * k;
const el = (p, c, css = {}) => { const e = document.createElement('div'); e.className = c; Object.assign(e.style, css); p.append(e); return e };
// The whip measured on the reference: slow start, peak at 45%, long settle.
const whip = p => (p = cl(p), p < .45 ? .42 * (p / .45) ** 3.2 : 1 - .58 * ((1 - p) / .55) ** 3.6);
let plan, S = [], person = {}, frames = new Map();

const join = 'بتثجحخسشصضطظعغفقكلمنهيئـ', dia = /[\u064B-\u0652]/;
function word(line, w, size) {
  const e = el(line, 'w', { fontWeight: w.b === undefined ? 'inherit' : w.b ? 700 : 300, color: w.c === 'red' ? 'var(--red)' : '' });
  // "قاعـدة": the tatweel becomes a bar that grows after the word lands; ZWJ keeps the letters joined.
  const i = w.t.indexOf('ـ');
  if (i > 0 && [...w.t.slice(0, i)].reverse().find(c => !dia.test(c)) && join.includes([...w.t.slice(0, i)].reverse().find(c => !dia.test(c)))) {
    const a = document.createElement('span'), k = document.createElement('span'), b = document.createElement('span'), g = document.createElement('i');
    a.textContent = w.t.slice(0, i) + '\u200d'; b.textContent = '\u200d' + w.t.slice(i + 1).replace(/^ـ+/, ''); k.className = 'k'; g.textContent = 'ـ'; k.append(g); e.append(a, k, b); e._k = k; e._g = g; e._n = g.getBoundingClientRect().width / size;
  } else e.textContent = w.t;
  e._w = w; e._s = size; return e;
}
const SIZE = { lead: 78, sub: 74, hero: 168, mega: 230 }, WT = { lead: 300, sub: 300, hero: 700, mega: 700 };

async function build(p) {
  plan = p; if (p.person) person = await (await fetch(p.person + '.json')).json();
  await Promise.all(['300', '400', '700'].map(w => document.fonts.load(w + ' 40px P', 'سلام Ab1')));
  let page = 0; const g = document.createElement('canvas'); g.width = g.height = 256; const gx = g.getContext('2d'), id = gx.createImageData(256, 256), r = rng(7);
  for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255 } gx.putImageData(id, 0, 0);
  for (const q of ['grain', 'dith']) document.getElementById(q).style.backgroundImage = `url(${g.toDataURL()})`;
  for (const [i, s] of p.scenes.entries()) {
    const n = p.scenes[i + 1], o = { s, i, at: s.at, end: n ? n.at : p.duration, theme: s.theme || 'dark', root: el(stage, 'sc ' + (s.theme || 'dark')) };
    o.enter = i ? s.enter || 'pushR' : 'cut'; o.exit = n ? n.enter || 'pushR' : null; o.root.style.zIndex = o.exit === 'portal' ? 40 : 10 + i;
    if (s.visual?.type !== 'door') o.bg = el(o.root, 'bg');
    // a body cut by the bottom edge must stay glued to it while the scene scales
    if (!s.focus && [].concat(s.visual || []).some(v => v.type === 'poster' || v.type === 'dial' || (v.type === 'speaker' && s.theme && s.theme !== 'dark'))) s.focus = [.5, 1];
    if (s.ghost) { o.ghost = el(o.root, 'ghost', { top: (s.ghostY ?? .2) * H + 'px', fontSize: '560px' }); o.ghost.textContent = s.ghost }
    if (o.theme === 'paper' && s.header !== false) { if (s.newPage !== false) page++; const h = el(o.root, 'head'); for (const [t, x] of [['b', p.meta.speaker], ['span', p.meta.topic], ['u', page || 1]]) { const q = document.createElement(t); q.textContent = x || ''; h.append(q) } }
    o.vis = []; for (const v of [].concat(s.visual || [])) o.vis.push(await VIS[v.type](o, v, i));
    o.lines = (s.lines || []).map(l => {
      const size = l.size || SIZE[l.kind || 'lead'], L = el(o.root, 'ln ' + (l.kind || 'lead'), { fontSize: size + 'px', top: l.y * H + 'px', gap: '.26em', fontWeight: l.weight || WT[l.kind || 'lead'], zIndex: 6 });
      const ws = l.words.map(w => word(L, w, size)); L._l = l; L._ws = ws; return L;
    });
    // fit: with every kashida fully open, a line must stay inside 88% of the frame
    for (const L of o.lines) { pose(L, 1e6); const mx = (L._l.maxw || .88) * W, w0 = L.offsetWidth; if (w0 > mx) { L._fs = parseFloat(L.style.fontSize) * mx / w0; L.style.fontSize = L._fs + 'px' } place(L) }
    o.strikes = (s.strikes || []).map(k => { const L = o.lines[k.line]; pose(L, 1e6); place(L); const e = el(o.root, 'st', { zIndex: 7, top: L.offsetTop + L.offsetHeight * .55 + 'px', left: L.offsetLeft - 40 + 'px', width: L.offsetWidth + 80 + 'px' }); e._k = k; e._L = L; return e });
    if (p.meta.source) { o.src = el(o.root, 'src'); o.src.textContent = p.meta.source }
    S.push(o);
  }
  window.READY = true;
}
function place(L) { const l = L._l, w = L.offsetWidth, x = l.x ?? .5; L.style.left = (l.align === 'right' ? x * W - w : l.align === 'left' ? x * W : x * W - w / 2) + 'px' }
function pose(L, t) {                                  // word entrance: .32 s, blur 14->0, rises .2em, then the kashida opens
  const fs = parseFloat(L.style.fontSize);
  for (const e of L._ws) {
    const k = out3((t - e._w.at + .06) / .32), z = e._w.out ? 1 - cl((t - e._w.out) / .18) : 1;
    e.style.opacity = cl(k * 1.25) * z; e.style.filter = k < 1 || z < 1 ? `blur(${(1 - k * z) * fs * .15}px)` : 'none'; e.style.transform = k < 1 ? `translateY(${(1 - k) * fs * .24}px)` : 'none';
    if (e._k) { const w = (e._w.k ?? .42) * fs * out4((t - e._w.at - .02) / .7), nat = e._n * fs; e._k.style.width = w + 'px'; e._g.style.transform = `translateX(${fs * .02}px) scaleX(${(w + fs * .04) / nat})`; e._g.style.visibility = w < 1 ? 'hidden' : '' }
  }
}
const camera = (kind, t, at) => {                       // -> state for the outgoing (a) and incoming (b) scene around a cut
  const p = (t - at + PRE) / (PRE + POST), u = whip(p), v = (whip(p + .0167) - whip(p - .0167)) * 1.0;
  if (kind[0] === 'p' && kind !== 'portal') { const d = { pushR: [1, 0], pushL: [-1, 0], pushUp: [0, -1], pushDown: [0, 1] }[kind], D = d[0] ? W : H; return { a: { x: d[0] * u * D, y: d[1] * u * D }, b: { x: d[0] * (u - 1) * D, y: d[1] * (u - 1) * D }, bl: d[0] ? [v * D * .3, 0] : [0, v * D * .3], on: p > 0 && p < 1 } }
  const q = cl((t - at + .42) / .42), r = out4((t - at) / .7), f = cl((t - at + .05) / .12);
  if (kind === 'portal') { const z = q ** 2.6, w = cl((t - at) / .2); return { a: { s: 1 + z * 2.4 + w * 5, o: 1 - cl((t - at - .1) / .08) }, b: { s: mix(.72, 1, out4((t - at + .3) / .85)) }, bl: [0, 0], on: t > at - .42 && t < at + .2, early: .4 } }
  if (kind === 'zoom') { const z = q ** 3; return { a: { s: 1 + z * .8, o: 1 - f }, b: { s: mix(.74, 1, r), o: f }, bl: [z * 9 * (t < at + .07), z * 9], on: t > at - .42 && t < at + .1 } }
  if (kind === 'dip') return { a: { s: 1 + q ** 2 * .22, o: 1 - cl((t - at + .1) / .1) }, b: { s: mix(.94, 1, r), o: cl((t - at) / .16) }, bl: [0, 0], on: t > at - .42 && t < at + .16 };
  return { a: { o: t < at ? 1 : 0 }, b: { o: t < at ? 0 : 1 }, bl: [0, 0], on: false };
};
const LEAD = { zoom: .06, dip: 0, cut: 0, portal: .4 };
window.seek = async t => {
  const jobs = []; let bl = [0, 0];
  for (const o of S) {
    const i0 = LEAD[o.enter] ?? PRE, i1 = o.exit ? ({ zoom: .1, dip: 0, cut: 0, portal: .2 }[o.exit] ?? POST) : 9;
    const on = t >= o.at - i0 && t < o.end + i1; o.root.style.display = on ? '' : 'none'; if (!on) continue;
    let x = 0, y = 0, s = 1 + .035 * cl((t - o.at) / Math.max(o.end - o.at, 1.5)), op = 1; const b = [0, 0];
    if (o.enter !== 'cut') { const c = camera(o.enter, t, o.at); if (t < o.at + POST + .3) { x += c.b.x || 0; y += c.b.y || 0; s *= c.b.s || 1; op *= c.b.o ?? 1; if (c.on) { b[0] = Math.max(b[0], c.bl[0]); b[1] = Math.max(b[1], c.bl[1]) } } }
    if (o.exit && o.exit !== 'cut') { const c = camera(o.exit, t, o.end); x += c.a.x || 0; y += c.a.y || 0; s *= c.a.s || 1; op *= c.a.o ?? 1; if (c.on) { b[0] = Math.max(b[0], c.bl[0]); b[1] = Math.max(b[1], c.bl[1]) } }
    if (o.i === 0) s *= 1 + .1 * (1 - out4(t / .7));
    const f = o.s.focus || [.5, .5]; o.root.style.transformOrigin = f[0] * 100 + '% ' + f[1] * 100 + '%';
    o.root.style.transform = `translate(${x}px,${y}px) scale(${s})`; o.root.style.opacity = op;
    o.root.style.overflow = s < .999 ? 'visible' : 'hidden'; if (o.bg) { o.bg.style.transformOrigin = o.root.style.transformOrigin; o.bg.style.transform = s < .999 ? `scale(${1.01 / s})` : 'none' }   // the ground always fills the frame
    // camera blur is applied once to the stage, so both scenes smear together
    bl = [Math.max(bl[0], b[0]), Math.max(bl[1], b[1])];
    if (o.ghost) o.ghost.style.transform = `translateX(calc(-50% + ${(t - (o.at + o.end) / 2) * -34}px))`;
    for (const v of o.vis) { const j = v(t, o); if (j) jobs.push(j) }
    for (const L of o.lines) { pose(L, t); place(L) }
    for (const e of o.strikes) { const k = out3((t - e._k.at) / .22); e.style.transform = `scaleX(${k})`; e.style.opacity = k > 0 ? 1 : 0 }
  }
  for (const o of S) o.root.style.filter = Math.max(...bl) > .6 && o.root.style.display !== 'none' ? 'url(#mb)' : '';
  document.getElementById('mbg').setAttribute('stdDeviation', bl.map(v => Math.min(v, 46).toFixed(2)).join(' '));
  const f = Math.round(t * plan.fps); for (const [q, a] of [['grain', 37], ['dith', 71]]) document.getElementById(q).style.transform = `translate(${f * a % 128}px,${f * 53 % 128}px)`;
  await Promise.all(jobs);
};
// Layout check on a settled frame: overflow, line on line, line on face, contrast is the author's job.
window.qa = t => {
  const o = S.find(o => t >= o.at && t < o.end), bad = []; if (!o) return bad;
  const vis = o.lines.map((L, i) => { const w = L._ws.filter(e => +e.style.opacity > .5); if (!w.length) return; const r = w.map(e => e.getBoundingClientRect()), fs = parseFloat(L.style.fontSize); return { i, t: w.map(e => e._w.t).join(' '), l: Math.min(...r.map(x => x.left)), r: Math.max(...r.map(x => x.right)), a: r[0].top + fs * .2, b: r[0].bottom - fs * .12 } }).filter(Boolean);
  for (const v of vis) { if (v.l < 30 || v.r > W - 30) bad.push(`"${v.t}" leaves the side margin (${v.l | 0}..${v.r | 0})`); if (v.a < 120) bad.push(`"${v.t}" is under the top app bar`); if (v.b > H - 90) bad.push(`"${v.t}" runs into the footer`);
    for (const q of vis) if (q.i > v.i && v.l < q.r && q.l < v.r && v.a < q.b && q.a < v.b) bad.push(`"${v.t}" overlaps "${q.t}" by ${Math.min(v.b, q.b) - Math.max(v.a, q.a) | 0}px`);
    const F = o.face; if (F && !o.s.lines[v.i].overBody && v.l < F[2] && F[0] < v.r && v.a < F[3] && F[1] < v.b) bad.push(`"${v.t}" covers the head`) }
  return bad.map(b => `${t.toFixed(2)}s scene ${o.i}: ${b}`);
};
window.marks = () => S.map(o => ({ at: o.at, end: o.end, enter: o.enter }));

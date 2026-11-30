/* 3D scenes for the Breast lesson (three.js r149, bundled). A scene renders only while its slide is shown.
   Coordinates: the breast sits on the chest wall (z = 0) and points to +z; +x is towards the axilla, -x towards the sternum. */
(function () {
  "use strict";
  var T = window.THREE;
  function hasGL() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch (e) { return false; }
  }
  var OK = !!T && hasGL();
  window.BR3D = { ok: OK, make: make };
  if (!OK) return;

  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function C(n, fb) { var v = css(n); try { return new T.Color(v || fb); } catch (e) { return new T.Color(fb); } }
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function Stage(host, o) {
    var canvas = host.querySelector("canvas");
    var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setClearColor(0x000000, 0);
    var scene = new T.Scene();
    var cam = new T.PerspectiveCamera(o.fov || 30, 1, .1, 100);
    var st = { r: r, scene: scene, cam: cam, host: host, w: 0, h: 0, pr: 0, running: false };
    function resize() {
      var w = host.clientWidth, h = host.clientHeight;
      var pr = Math.min(2.5, Math.max(1, (window.devicePixelRatio || 1) * (window.BR_SCALE || 1)));
      if (!w || !h || (w === st.w && h === st.h && pr === st.pr)) return;
      st.w = w; st.h = h; st.pr = pr;
      r.setPixelRatio(pr); r.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
    }
    var last = 0, t = 0;
    function frame(dt) { resize(); o.update(dt, t); r.render(scene, cam); }
    function loop(now) {
      if (!st.running) return;
      var dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
      frame(dt);
      requestAnimationFrame(loop);
    }
    st.start = function () { if (st.running) return; st.running = true; last = performance.now(); requestAnimationFrame(loop); };
    st.stop = function () { st.running = false; };
    st.project = function (v) { var p = v.clone().project(cam); return { x: (p.x * .5 + .5) * st.w, y: (-p.y * .5 + .5) * st.h, z: p.z }; };
    st.snapshot = function () {
      for (var i = 0; i < 90; i++) { t += 1 / 30; frame(1 / 30); } // let easing settle before the still is taken
      var img = host.querySelector(".snap");
      try { if (img) { img.src = canvas.toDataURL("image/png"); host.classList.add("snapped"); } } catch (e) {}
    };
    return st;
  }
  function Drag(el) {
    var s = { yaw: 0, pitch: 0, vy: 0, down: false }, px = 0, py = 0;
    el.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) return;
      s.down = true; px = e.clientX; py = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
    });
    el.addEventListener("pointermove", function (e) {
      if (!s.down) return;
      var k = 1 / (window.BR_SCALE || 1), dx = (e.clientX - px) * k, dy = (e.clientY - py) * k; px = e.clientX; py = e.clientY;
      s.yaw += dx * .01; s.vy = dx * .01;
      s.pitch = clamp(s.pitch + dy * .006, -.45, .45);
    });
    function up() { s.down = false; }
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    s.tick = function () { if (!s.down) { s.yaw += s.vy; s.vy *= .9; } };
    return s;
  }
  function label(host, key) { return host.querySelector('.lbl3d[data-l="' + key + '"]'); }
  function place(st, el, world, dx, dy) {
    if (!el) return;
    var half = (el.offsetWidth || 80) / 2 + 6, p = st.project(world), x = clamp(p.x + (dx || 0), half, st.w - half), y = clamp(p.y + (dy || 0), 16, st.h - 16);
    if (!isFinite(x) || !isFinite(y)) return;
    el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-50%)";
  }
  function lights(scene) {
    scene.add(new T.HemisphereLight(0xffffff, 0x9a8090, .85));
    var d = new T.DirectionalLight(0xffffff, .9); d.position.set(5, 6, 8); scene.add(d);
    var d2 = new T.DirectionalLight(0xffe4ee, .4); d2.position.set(-6, -2, 5); scene.add(d2);
  }
  /* "X-ray" rim material: clear in the middle, bright at the silhouette. */
  function xray(color, base, pow, alpha) {
    var m = new T.ShaderMaterial({
      uniforms: { uColor: { value: color }, uBase: { value: base }, uPow: { value: pow }, uAlpha: { value: alpha } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 uColor; uniform float uBase; uniform float uPow; uniform float uAlpha; varying vec3 vN; varying vec3 vV; void main(){ float r = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = uBase + pow(r, uPow); gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * uAlpha); }",
      transparent: true, depthWrite: false, side: T.DoubleSide
    });
    m.userData.base = alpha;
    return m;
  }
  function phys(c, o) { return new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .5, clearcoat: .5, clearcoatRoughness: .4 }, o || {})); }
  function setAlpha(obj, a) {
    obj.traverse(function (c) {
      if (!c.material) return;
      var m = c.material;
      if (m.uniforms && m.uniforms.uAlpha) m.uniforms.uAlpha.value = a * (m.userData.base || 1);
      else { if (m.userData.op === undefined) m.userData.op = m.opacity; m.transparent = true; m.opacity = a * m.userData.op; m.depthWrite = a > .6 && m.userData.op > .9; }
    });
    obj.visible = a > .01;
  }

  /* ---------- the breast ---------- */
  var SX = 1.55, SY = 1.45, SZ = 1.1, NIP = V(.05, -.12, 1.12);
  function dome(r, mat, seg) { var g = new T.SphereGeometry(r, seg || 56, 36, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); var m = new T.Mesh(g, mat); m.scale.set(SX, SY, SZ); m.position.y = -.08; return m; }
  function onSkin(x, y, k) { var u = x / SX, v = (y + .08) / SY, q = 1 - u * u - v * v; return V(x, y, SZ * Math.sqrt(Math.max(0, q)) * (k || 1)); }
  function breast(o) {
    o = o || {};
    var g = new T.Group(), parts = {};
    // chest wall: pectoral muscle and ribs behind the breast
    var pm = new T.Mesh(new T.CircleGeometry(1, 64), new T.MeshStandardMaterial({ color: 0xc46b6b, roughness: .8, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false }));
    pm.scale.set(2.3, 1.9, 1); pm.position.set(.25, .05, -.05); g.add(pm); parts.muscle = pm;
    var bone = new T.MeshStandardMaterial({ color: C("--bone", "#e6d8c0"), roughness: .7, transparent: true, opacity: .45, depthWrite: false });
    for (var i = 0; i < 5; i++) { var c = new T.CatmullRomCurve3([V(-2.6, 1.5 - i * .75, -.35), V(0, 1.75 - i * .75, -.2), V(2.6, 1.45 - i * .75, -.4)]); g.add(new T.Mesh(new T.TubeGeometry(c, 30, .07, 8, false), bone)); }
    var sternum = new T.Mesh(new T.BoxGeometry(.4, 4.2, .1), bone); sternum.position.set(-2.45, 0, -.2); g.add(sternum);
    // fatty tissue fills the breast
    var fat = dome(.96, phys(0xf7d77a, { roughness: .7, clearcoat: .2, transparent: true, opacity: .32, depthWrite: false })); g.add(fat); parts.fat = fat;
    // glandular tissue: lobes made of lobules, each drained by a lactiferous duct to the nipple
    var lobes = new T.Group(), ducts = new T.Group(), lobM = phys(0xf06595, { roughness: .45 }), ductM = phys(0xfff0f6, { roughness: .35, clearcoat: .8 });
    var rnd = rng(7);
    for (i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2 + .2, R = .82 + rnd() * .12, cx = Math.cos(a) * R * SX * .72, cy = Math.sin(a) * R * SY * .72 - .1, cz = .3 + rnd() * .12;
      var lob = new T.Group();
      for (var k = 0; k < 6; k++) { var s = new T.Mesh(new T.SphereGeometry(.1 + rnd() * .05, 14, 10), lobM); s.position.set(cx + (rnd() - .5) * .34, cy + (rnd() - .5) * .34, cz + (rnd() - .5) * .18); lob.add(s); }
      lobes.add(lob);
      var mid = V(cx * .45, cy * .45 - .05, .78);
      ducts.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(cx, cy, cz), mid, NIP.clone().add(V(0, 0, -.1))]), 24, .035, 8, false), ductM));
      // lactiferous sinus: a small widening just behind the nipple
      var sin = new T.Mesh(new T.SphereGeometry(.055, 10, 8), ductM); sin.position.copy(mid.clone().lerp(NIP, .6)); ducts.add(sin);
    }
    g.add(lobes, ducts); parts.lobes = lobes; parts.ducts = ducts;
    // connective tissue: suspensory strands from the chest wall to the skin
    var cn = new T.Group(), cnM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .6, transparent: true, opacity: .75 });
    for (i = 0; i < 10; i++) {
      a = i / 10 * Math.PI * 2 + .5;
      var x0 = Math.cos(a) * .55, y0 = Math.sin(a) * .5 - .1, sk = onSkin(Math.cos(a) * 1.15, Math.sin(a) * 1.05 - .1, .98);
      cn.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(x0, y0, .02), V((x0 + sk.x) / 2, (y0 + sk.y) / 2, sk.z * .55), sk]), 16, .014, 6, false), cnM));
    }
    g.add(cn); parts.conn = cn;
    // skin
    var skinM = xray(C("--p1", "#e64980"), .05, 2.2, .9), skin = dome(1, skinM, 64); g.add(skin); parts.skin = skin; parts.skinM = skinM;
    // nipple and areola
    var na = new T.Group(), arM = phys(0xc0587a, { roughness: .55 }), niM = phys(0xa8385e, { roughness: .45 });
    var ar = new T.Mesh(new T.CircleGeometry(.34, 40), arM); ar.position.copy(onSkin(NIP.x, NIP.y, 1.005)); ar.lookAt(ar.position.clone().add(V(NIP.x / SX / SX, (NIP.y + .08) / SY / SY, ar.position.z / SZ / SZ))); na.add(ar);
    var ni = new T.Mesh(new T.CylinderGeometry(.1, .12, .16, 20), niM); ni.position.copy(ar.position).add(V(0, 0, .07)); ni.rotation.x = Math.PI / 2; na.add(ni);
    var tip = new T.Mesh(new T.SphereGeometry(.1, 16, 12), niM); tip.position.copy(ni.position).add(V(0, 0, .08)); tip.scale.z = .55; na.add(tip);
    g.add(na); parts.nipple = na; parts.nippleTip = ni; parts.tip = tip;
    // lymph nodes: axillary (main) and internal mammary
    var lnM = phys(C("--lymph", "#12b886"), { roughness: .35 }), ax = new T.Group(), im = new T.Group();
    [[2.2, 1.0, .25], [2.45, 1.35, .1], [2.0, 1.45, .2], [2.6, .8, .05], [2.3, 1.75, 0]].forEach(function (p, j) { var n = new T.Mesh(new T.SphereGeometry(j === 0 ? .12 : .1, 18, 14), lnM.clone()); n.position.set(p[0], p[1], p[2]); n.scale.set(1.2, 1, 1); ax.add(n); });
    [[-2.1, 1.0, .1], [-2.1, .25, .1], [-2.1, -.5, .1]].forEach(function (p) { var n = new T.Mesh(new T.SphereGeometry(.085, 16, 12), lnM.clone()); n.position.set(p[0], p[1], p[2]); im.add(n); });
    var lvM = new T.MeshBasicMaterial({ color: C("--lymph", "#12b886"), transparent: true, opacity: .6 });
    var axC = new T.CatmullRomCurve3([V(.9, .35, .55), V(1.45, .7, .45), V(1.85, .9, .3), V(2.2, 1.0, .25)]);
    var imC = new T.CatmullRomCurve3([V(-.75, .1, .5), V(-1.3, .15, .35), V(-1.75, .2, .2), V(-2.1, .25, .1)]);
    var lv = new T.Group(); lv.add(new T.Mesh(new T.TubeGeometry(axC, 30, .025, 6, false), lvM), new T.Mesh(new T.TubeGeometry(imC, 30, .02, 6, false), lvM));
    g.add(ax, im, lv); parts.ax = ax; parts.im = im; parts.lv = lv; parts.axC = axC; parts.imC = imC;
    return { group: g, parts: parts };
  }
  // lymph particles flowing along a curve
  function flow(parent, curve, n, color) {
    var ms = [], m = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: .95 });
    for (var i = 0; i < n; i++) { var b = new T.Mesh(new T.SphereGeometry(.035, 8, 6), m); parent.add(b); ms.push(b); }
    return { mat: m, tick: function (t, speed) { ms.forEach(function (b, i) { b.position.copy(curve.getPointAt(((t * (speed || .25)) + i / ms.length) % 1)); }); } };
  }

  /* ================= Anatomy: title and structure explorer ================= */
  function anatomy(host) {
    var st = Stage(host, { fov: 30, update: update });
    st.cam.position.set(0, .3, 11.5); st.cam.lookAt(.2, .25, 0);
    lights(st.scene);
    var drag = Drag(host), root = new T.Group(); root.position.x = -.15; st.scene.add(root);
    var b = breast(), P = b.parts; root.add(b.group);
    var fA = flow(root, P.axC, 10, C("--lymph", "#12b886")), fI = flow(root, P.imC, 6, C("--lymph", "#12b886"));
    // focus groups: 0 glandular, 1 ducts, 2 fat, 3 connective, 4 nipple and areola, 5 lymph nodes
    var groups = [[P.lobes], [P.ducts], [P.fat], [P.conn], [P.nipple], [P.ax, P.im, P.lv]], alpha = groups.map(function () { return 1; });
    var focus = -1, hero = !host.closest(".slide").querySelector("[data-group]");
    var ll = { 0: label(host, "gland"), 1: label(host, "duct"), 2: label(host, "fat"), 3: label(host, "conn"), 4: label(host, "nip"), 5: label(host, "ax"), 6: label(host, "im") };
    root.rotation.y = -.75;
    function update(dt, t) {
      drag.tick();
      root.rotation.y = -.75 + drag.yaw + (hero ? Math.sin(t * .35) * .5 : Math.sin(t * .3) * .25); root.rotation.x = drag.pitch * .6 + .05;
      groups.forEach(function (gs, i) {
        var target = focus < 0 || focus === i ? 1 : .12;
        if (Math.abs(alpha[i] - target) > .003) { alpha[i] = damp(alpha[i], target, 5, dt); gs.forEach(function (o) { setAlpha(o, alpha[i]); }); }
      });
      var lymphOn = focus < 0 || focus === 5;
      fA.mat.opacity = fI.mat.opacity = lymphOn ? .95 : .1;
      fA.tick(t, .22); fI.tick(t, .22);
      if (focus === 5) P.ax.children.forEach(function (n, i) { n.scale.setScalar(1 + Math.sin(t * 4 + i) * .08); });
      st.scene.updateMatrixWorld();
      if (ll[0]) {
        Object.keys(ll).forEach(function (k) { if (ll[k]) ll[k].classList.toggle("off", !(focus >= 0 && (+k === focus || (focus === 5 && k === "6")))); });
        place(st, ll[0], P.lobes.children[2].children[0].getWorldPosition(V()), 30, -24);
        place(st, ll[1], root.localToWorld(V(-.35, -.55, .85)), -40, 30);
        place(st, ll[2], root.localToWorld(V(-.9, .85, .55)), -20, -18);
        place(st, ll[3], root.localToWorld(onSkin(.2, 1.05, .9)), 0, -24);
        place(st, ll[4], root.localToWorld(NIP.clone().add(V(0, 0, .2))), 56, 26);
        place(st, ll[5], P.ax.children[2].getWorldPosition(V()), 0, -26);
        place(st, ll[6], P.im.children[0].getWorldPosition(V()), 0, -24);
      }
    }
    return { start: st.start, stop: st.stop, snapshot: st.snapshot, set: function (v) { focus = v >= 0 && v < 6 ? v : -1; } };
  }

  /* ================= Lesions: fibroadenoma, cyst, mastitis, abscess, cancer ================= */
  // modes: 0 normal · 1 fibroadenoma · 2 cyst · 3 mastitis · 4 abscess · 5 cancer
  function lesions(host) {
    var st = Stage(host, { fov: 30, update: update });
    st.cam.position.set(0, .3, 11); st.cam.lookAt(.25, .2, 0);
    lights(st.scene);
    var drag = Drag(host), root = new T.Group(); root.position.x = -.3; st.scene.add(root);
    var b = breast(), P = b.parts; root.add(b.group);
    [P.lobes, P.ducts, P.conn].forEach(function (o) { setAlpha(o, .35); });
    setAlpha(P.fat, .7);
    var LP = V(.62, .48, .55);
    // fibroadenoma: smooth, firm, well-defined, mobile
    var fib = new T.Group(); fib.position.copy(LP);
    var fb = new T.Mesh(new T.SphereGeometry(.3, 40, 28), phys(0xf3c6d3, { roughness: .2, clearcoat: 1 })); fb.scale.set(1.25, 1, .9); fib.add(fb);
    var fbR = new T.Mesh(new T.SphereGeometry(.335, 40, 28), xray(C("--p4", "#7950c8"), .0, 1.6, 1)); fbR.scale.copy(fb.scale); fib.add(fbR);
    // cyst: fluid-filled sac
    var cyst = new T.Group(); cyst.position.copy(LP);
    var cw = new T.Mesh(new T.SphereGeometry(.34, 40, 28), phys(0x9fd6ff, { roughness: .05, clearcoat: 1, transparent: true, opacity: .55, depthWrite: false })); cyst.add(cw);
    cyst.add(new T.Mesh(new T.SphereGeometry(.355, 40, 28), xray(C("--air", "#4dabf7"), .02, 1.4, 1)));
    var hl = new T.Mesh(new T.SphereGeometry(.07, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 })); hl.position.set(-.12, .14, .22); cyst.add(hl);
    // mastitis: diffuse inflamed region
    var mast = new T.Group();
    var mz = new T.Mesh(new T.SphereGeometry(.75, 36, 24), new T.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: .3, depthWrite: false })); mz.position.set(.55, .35, .55); mz.scale.set(1, .85, .6); mast.add(mz);
    // abscess: localized collection of pus with an inflamed wall
    var abs = new T.Group(); abs.position.copy(LP);
    abs.add(new T.Mesh(new T.SphereGeometry(.4, 36, 24), new T.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: .28, depthWrite: false })));
    var pus = new T.Mesh(new T.SphereGeometry(.27, 36, 24), phys(C("--pus", "#e0a800"), { roughness: .3, clearcoat: .8 })); abs.add(pus);
    var absW = new T.Mesh(new T.SphereGeometry(.3, 36, 24), xray(new T.Color(0xc92a2a), .1, 1.2, 1)); abs.add(absW);
    // cancer: hard irregular mass with spicules
    var can = new T.Group(); can.position.copy(LP);
    var cg = new T.IcosahedronGeometry(.3, 3), pos = cg.attributes.position, r2 = rng(11), vv = V(0, 0, 0);
    for (var i = 0; i < pos.count; i++) { vv.fromBufferAttribute(pos, i); var n = vv.clone().normalize(), w = 1 + .22 * Math.sin(n.x * 9 + n.y * 5) * Math.cos(n.z * 7) + (r2() - .5) * .12; vv.copy(n.multiplyScalar(.3 * w)); pos.setXYZ(i, vv.x, vv.y, vv.z); }
    cg.computeVertexNormals();
    can.add(new T.Mesh(cg, phys(C("--tumor", "#7a2b48"), { roughness: .75, clearcoat: .1, flatShading: true })));
    var spM = phys(C("--tumor", "#7a2b48"), { roughness: .8 });
    for (i = 0; i < 14; i++) { var d = V(r2() - .5, r2() - .5, r2() - .5).normalize(); var sp = new T.Mesh(new T.ConeGeometry(.04, .32 + r2() * .2, 6), spM); sp.position.copy(d.clone().multiplyScalar(.36)); sp.quaternion.setFromUnitVectors(V(0, 1, 0), d); can.add(sp); }
    var dimple = new T.Mesh(new T.RingGeometry(.05, .14, 28), new T.MeshBasicMaterial({ color: 0x5c1b33, transparent: true, opacity: .8, side: T.DoubleSide }));
    var dp = onSkin(.75, .62, 1.0); dimple.position.copy(dp); dimple.lookAt(dp.clone().multiplyScalar(2));
    root.add(fib, cyst, mast, abs, can, dimple); setAlpha(dimple, 0);
    var objs = [null, fib, cyst, mast, abs, can], alpha = [0, 0, 0, 0, 0, 0];
    objs.forEach(function (o) { if (o) setAlpha(o, 0); });
    var mode = +host.dataset.mode || 0, cur = { red: 0, swell: 0, retract: 0, node: 0 };
    var skinBase = C("--p1", "#e64980"), skinRed = new T.Color(0xe03131);
    var lab = { lump: label(host, "lump"), skin: label(host, "skin"), nip: label(host, "nip"), node: label(host, "node"), slide: label(host, "slide") };
    var axN = P.ax.children[0], nipBase = P.nippleTip.position.z, tipBase = P.tip.position.z, last = -1;
    root.rotation.y = -.5;
    function update(dt, t) {
      drag.tick();
      root.rotation.y = -.7 + drag.yaw + Math.sin(t * .3) * .2; root.rotation.x = drag.pitch * .6 + .05;
      objs.forEach(function (o, i) { if (!o) return; var tg = i === mode ? 1 : 0; if (Math.abs(alpha[i] - tg) > .003) { alpha[i] = damp(alpha[i], tg, 5, dt); setAlpha(o, alpha[i]); } });
      setAlpha(dimple, alpha[5]);
      cur.red = damp(cur.red, mode === 3 ? 1 : mode === 4 ? .7 : 0, 4, dt);
      cur.swell = damp(cur.swell, mode === 3 ? 1 : mode === 4 ? .5 : 0, 4, dt);
      cur.retract = damp(cur.retract, mode === 5 ? 1 : 0, 4, dt);
      cur.node = damp(cur.node, mode === 5 ? 1 : 0, 4, dt);
      P.skinM.uniforms.uColor.value.copy(skinBase).lerp(skinRed, cur.red);
      P.skinM.uniforms.uBase.value = .05 + cur.red * .12 * (1 + Math.sin(t * 3) * .3);
      var sw = 1 + cur.swell * .07; P.skin.scale.set(SX * sw, SY * sw, SZ * sw); P.fat.scale.set(SX * sw, SY * sw, SZ * sw);
      P.nippleTip.position.z = nipBase - cur.retract * .2; P.tip.position.z = tipBase - cur.retract * .24;
      axN.scale.setScalar(1 + cur.node * .9);
      fib.position.x = LP.x + Math.sin(t * 1.6) * .1 * (mode === 1 ? 1 : 0);   // mobile lump slides under the fingers
      abs.scale.setScalar(1 + Math.sin(t * 2.6) * .04);                     // fluctuant
      pus.material.emissive.set(0xe0a800); pus.material.emissiveIntensity = .15 + Math.sin(t * 2.6) * .1;
      can.rotation.y = t * .15;
      if (mode !== last) {
        last = mode;
        if (lab.lump) { lab.lump.textContent = ["", "Smooth, firm, mobile lump", "Fluid-filled sac", "", "Collection of pus", "Hard, irregular lump"][mode]; lab.lump.classList.toggle("off", mode === 0 || mode === 3); }
        if (lab.skin) { lab.skin.textContent = mode === 5 ? "Skin dimpling" : "Redness and swelling"; lab.skin.classList.toggle("off", !(mode === 3 || mode === 4 || mode === 5)); }
        if (lab.nip) lab.nip.classList.toggle("off", mode !== 5);
        if (lab.node) lab.node.classList.toggle("off", mode !== 5);
        if (lab.slide) lab.slide.classList.toggle("off", mode !== 1);
      }
      st.scene.updateMatrixWorld();
      place(st, lab.lump, root.localToWorld(LP.clone()), mode === 5 ? -80 : 0, mode === 5 ? -40 : -64);
      place(st, lab.skin, root.localToWorld(mode === 5 ? dp.clone() : onSkin(.4, .75, 1.08)), mode === 5 ? 70 : -40, -36);
      place(st, lab.nip, P.tip.getWorldPosition(V()), -10, 44);
      place(st, lab.node, axN.getWorldPosition(V()), 0, -36);
      place(st, lab.slide, root.localToWorld(LP.clone()), 0, 52);
    }
    return { start: st.start, stop: st.stop, snapshot: st.snapshot, set: function (v) { mode = clamp(+v || 0, 0, 5); } };
  }

  /* ================= Surgery: lumpectomy, mastectomy, sentinel node biopsy, axillary dissection ================= */
  // modes: 0 tumor · 1 lumpectomy · 2 mastectomy · 3 sentinel lymph node biopsy · 4 axillary lymph node dissection
  function surgery(host) {
    var st = Stage(host, { fov: 30, update: update });
    st.cam.position.set(0, .35, 11.6); st.cam.lookAt(.35, .3, 0);
    lights(st.scene);
    var drag = Drag(host), root = new T.Group(); root.position.x = -.4; st.scene.add(root);
    var b = breast(), P = b.parts; root.add(b.group);
    [P.lobes, P.ducts, P.conn].forEach(function (o) { setAlpha(o, .4); });
    var TP = V(.62, .48, .55);
    var tumor = new T.Mesh(new T.IcosahedronGeometry(.24, 2), phys(C("--tumor", "#7a2b48"), { roughness: .7, flatShading: true })); tumor.position.copy(TP); root.add(tumor);
    var margin = new T.Mesh(new T.SphereGeometry(.46, 32, 22), xray(C("--p4", "#7950c8"), .06, 1.4, 1)); margin.position.copy(TP); root.add(margin);
    var cavity = new T.Mesh(new T.SphereGeometry(.46, 32, 22), new T.MeshBasicMaterial({ color: 0x5c1b33, wireframe: true, transparent: true, opacity: 0 })); cavity.position.copy(TP); root.add(cavity);
    var whole = [P.skin, P.fat, P.lobes, P.ducts, P.conn, P.nipple];
    var scar = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(-1.1, -.35, .06), V(0, -.1, .1), V(1.3, .35, .06)]), 30, .025, 6, false), new T.MeshBasicMaterial({ color: 0x8a2846, transparent: true, opacity: 0 })); root.add(scar);
    var stitches = new T.Group(); for (var i = 0; i < 9; i++) { var s = new T.Mesh(new T.BoxGeometry(.02, .16, .02), scar.material); var p = V(-1.0 + i * .28, -.33 + i * .085, .08); s.position.copy(p); s.rotation.z = .3; stitches.add(s); } root.add(stitches);
    // lymph from the tumor to the sentinel (first) node
    var senC = new T.CatmullRomCurve3([TP.clone(), V(1.2, .75, .45), V(1.75, .95, .32), P.ax.children[0].position.clone()]);
    var senT = new T.Mesh(new T.TubeGeometry(senC, 30, .028, 6, false), new T.MeshBasicMaterial({ color: C("--lymph", "#12b886"), transparent: true, opacity: 0 })); root.add(senT);
    var fS = flow(root, senC, 8, C("--lymph", "#12b886"));
    var sentinel = P.ax.children[0], senMat = sentinel.material, senBase = sentinel.position.clone();
    var mode = +host.dataset.mode || 0, a = { tumor: 1, margin: 0, whole: 1, scar: 0, sen: 0, ax: 1 };
    var lt = label(host, "tumor"), lm = label(host, "margin"), ls = label(host, "sen"), lx = label(host, "ax"), lsc = label(host, "scar"), last = -1;
    root.rotation.y = -.55;
    function update(dt, t) {
      drag.tick();
      root.rotation.y = -.7 + drag.yaw + Math.sin(t * .3) * .18; root.rotation.x = drag.pitch * .6 + .05;
      var tg = { tumor: mode === 1 || mode === 2 ? 0 : 1, margin: mode === 1 ? .0 : (mode === 0 ? .0 : 0), whole: mode === 2 ? 0 : 1, scar: mode === 2 ? 1 : 0, sen: mode === 3 ? 1 : 0, ax: mode === 4 ? 0 : 1 };
      var showMargin = mode === 1 ? (Math.sin(t * 1.2) > -.2 ? 1 : .5) : 0;
      Object.keys(tg).forEach(function (k) { a[k] = damp(a[k], k === "margin" ? showMargin : tg[k], 4, dt); });
      setAlpha(tumor, a.tumor); setAlpha(margin, mode === 1 ? .9 : (mode === 0 ? .35 : 0) * a.tumor);
      cavity.material.opacity = (mode === 1 ? .35 : 0) * (1 - a.tumor);
      [P.skin, P.fat].forEach(function (o) { setAlpha(o, a.whole); });
      [P.lobes, P.ducts, P.conn].forEach(function (o) { setAlpha(o, a.whole * .4); });
      setAlpha(P.nipple, a.whole);
      scar.material.opacity = a.scar;
      senT.material.opacity = a.sen * .7; fS.mat.opacity = a.sen; fS.tick(t, .3);
      senMat.emissive.set(0x0ca678); senMat.emissiveIntensity = a.sen * (.5 + Math.sin(t * 5) * .4);
      sentinel.position.copy(senBase).add(V(0, 0, a.sen * .35));
      P.ax.children.forEach(function (n, i) { if (i) setAlpha(n, a.ax); });
      setAlpha(sentinel, mode === 4 ? a.ax : 1);
      if (mode !== last) {
        last = mode;
        [[lt, mode === 0 || mode === 3], [lm, mode === 1], [ls, mode === 3], [lx, mode === 4], [lsc, mode === 2]].forEach(function (x) { if (x[0]) x[0].classList.toggle("off", !x[1]); });
      }
      st.scene.updateMatrixWorld();
      place(st, lt, root.localToWorld(TP.clone()), 0, -44);
      place(st, lm, root.localToWorld(TP.clone()), 0, -66);
      place(st, ls, sentinel.getWorldPosition(V()), 0, -34);
      place(st, lx, P.ax.children[2].getWorldPosition(V()), 0, -34);
      place(st, lsc, root.localToWorld(V(.1, -.1, .1)), 0, 34);
    }
    return { start: st.start, stop: st.stop, snapshot: st.snapshot, set: function (v) { mode = clamp(+v || 0, 0, 4); } };
  }

  function make(kind, host) {
    if (kind === "anatomy") return anatomy(host);
    if (kind === "lesion") return lesions(host);
    if (kind === "surgery") return surgery(host);
    return null;
  }
})();

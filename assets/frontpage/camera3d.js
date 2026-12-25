/* Camera 3D MMG. Folosire: MMGCam(element, {model:'dome'|'bullet'}) -> Promise(api)
   api.mode({ex,zoom,night,data,warm,alarm,ok,shell}), api.look(x,y) in -1..1, api.lookAt(clientX,clientY), api.lens() -> pozitia obiectivului pe ecran */
window.MMGCam = async (el, opt = {}) => {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, TAU = Math.PI * 2, small = innerWidth < 900;
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping; el.replaceChildren(R.domElement);
  Object.assign(R.domElement.style, { width: '100%', height: '100%', display: 'block' });
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 100);

  /* ---------- lumina de studio, folosita la reflexii ---------- */
  const st = new T.Scene(); st.background = new T.Color(opt.ambient || 0x868b91);
  const pan = (w, h, x, y, z, c, col) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col || 0xffffff).multiplyScalar(c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
  pan(6, 3, 0, 8, 4, 10); pan(1.2, 9, -8, 2, 4, 9); pan(.5, 8, -6.4, 2, 6, 7); pan(2, 7, 8, 1, 3, 4); pan(12, 12, 0, -8, 0, .2); pan(9, 5, 0, 1, -9, .8);
  const pm = new T.PMREMGenerator(R); sc.environment = pm.fromScene(st, .02).texture;
  const key = new T.DirectionalLight(0xffffff, 2); key.position.set(-4, 6, 6); sc.add(key);
  const rim = new T.DirectionalLight(0xffffff, 1.1); rim.position.set(5, 1, -4); sc.add(rim);
  const glowL = new T.PointLight(0xff2a1a, 0, 7, 1.6); sc.add(glowL);

  /* ---------- texturi desenate ---------- */
  const tex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = tex(256, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + rnd() * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, [14, 5]);
  const brushed = tex(512, 64, (g, w, h) => { for (let y = 0; y < h; y++) { const v = 90 + rnd() * 110; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); } }, [1, 3]);
  const pcb = tex(1024, 1024, (g, w) => {
    g.fillStyle = '#0b4a33'; g.fillRect(0, 0, w, w); g.lineCap = 'round';
    for (let i = 0; i < 230; i++) { let x = rnd() * w, y = rnd() * w; g.strokeStyle = i % 5 ? '#12664a' : '#1c7f5d'; g.lineWidth = 2 + rnd() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { const L = 25 + rnd() * 110, a = Math.round(rnd() * 8) * Math.PI / 4; x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); } g.stroke(); g.fillStyle = '#d9b15a'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.fillStyle = '#08281d'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); }
    g.strokeStyle = '#d9b15a'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, w / 2, w * .465, 0, TAU); g.stroke();
    g.fillStyle = '#eef3ef'; g.font = '700 30px Arial'; g.fillText('MMG SECURITY', 395, 830); g.font = '20px Arial'; ['U1', 'U4', 'C12', 'J2', 'R7', 'L3'].forEach((s, i) => g.fillText(s, 200 + i * 118, 330 + (i % 3) * 150));
  });
  const word = (txt, col, px = 92, sp = 14) => tex(1024, 128, (g, w, h) => { g.fillStyle = col; g.font = `700 ${px}px Arial`; g.letterSpacing = sp + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4); });
  const halo = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const soft = tex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 128); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(.5, 'rgba(0,0,0,.2)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });

  /* ---------- materiale ---------- */
  const M = o => new T.MeshPhysicalMaterial(o);
  const white = M({ side: T.DoubleSide, color: 0xeff1f2, roughness: .4, bumpMap: grain, bumpScale: .35, clearcoat: .35, clearcoatRoughness: .35 }), dark = M({ color: 0x15171a, roughness: .5, bumpMap: grain, bumpScale: .5 }), gloss = M({ side: T.DoubleSide, color: 0x08090b, roughness: .12, clearcoat: 1 }),
    steel = M({ color: 0xb9bec3, roughness: .32, metalness: 1, roughnessMap: brushed }), red = M({ color: 0xc8141f, roughness: .35, clearcoat: .6 }), gold = M({ color: 0xe0ad4c, roughness: .28, metalness: 1 }), board = M({ map: pcb, roughness: .5, clearcoat: .5, clearcoatRoughness: .3 }), bedge = M({ color: 0x0a3b29, roughness: .6 }),
    rubber = M({ color: 0x1b1d20, roughness: .85 }), glass = M({ color: 0x0b0e12, roughness: .02, transparent: true, opacity: .2, clearcoat: 1, envMapIntensity: 1.7, depthWrite: false }), chip = M({ color: 0x1a1c1f, roughness: .55 }), hole = new T.MeshBasicMaterial({ color: 0x020203 });
  const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  const cyl = (r, h, m, p, x = 0, y = 0, z = 0, s = 48, r2 = r) => mesh(new T.CylinderGeometry(r2, r, h, s), m, p, x, y, z);
  const box = (w, h, d, m, p, x, y, z, ry = 0) => { const o = mesh(new T.BoxGeometry(w, h, d), m, p, x, y, z); o.rotation.y = ry; return o; };
  const tor = (r, t, m, p, y = 0, a = 96) => { const o = mesh(new T.TorusGeometry(r, t, 14, a), m, p, 0, y, 0); o.rotation.x = Math.PI / 2; return o; };
  const lathe = (pts, m, p, seg = 128, a = 0, l = TAU) => mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg, a, l), m, p);
  const ring = (n, geo, m, p, f) => { const I = new T.InstancedMesh(geo, m, n), o = new T.Object3D(); for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); f(o, i / n * TAU, i); o.updateMatrix(); I.setMatrixAt(i, o.matrix); } p.add(I); return I; };
  const screw = (p, x, y, z, r = .07) => { const g = new T.Group(); g.position.set(x, y, z); cyl(r * 1.35, .02, hole, g, 0, -.004); cyl(r, .05, steel, g, 0, .01, 0, 32); cyl(r * .5, .012, hole, g, 0, .036, 0, 6); p.add(g); return g; };
  const sprite = (p, col, s, x, y, z) => { const m = new T.SpriteMaterial({ map: halo, color: col, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); const o = new T.Sprite(m); o.scale.setScalar(s); o.position.set(x, y, z); p.add(o); return o; };

  /* ---------- obiectiv: axa +Y ---------- */
  const optic = (p, y0, face) => {
    const o = new T.Group(); o.position.y = y0; p.add(o);
    cyl(face, .05, gloss, o, 0, 0, 0, 96); tor(face, .018, steel, o, .02);
    const irM = M({ color: 0x2a0b0b, roughness: .15, clearcoat: 1, emissive: 0xff1c0e, emissiveIntensity: 0 }), wM = M({ color: 0xd8d2b8, roughness: .3, emissive: 0xffd48a, emissiveIntensity: 0 }), n = 20, lr = face * .82;
    ring(n, new T.TorusGeometry(face * .1, .008, 8, 24), steel, o, (q, a) => { q.position.set(Math.cos(a) * lr, .032, Math.sin(a) * lr); q.rotation.x = Math.PI / 2; });
    [irM, wM].forEach((m, k) => ring(n / 2, new T.SphereGeometry(face * .078, 20, 12, 0, TAU, 0, Math.PI / 2), m, o, (q, a) => { a += k * TAU / n; q.position.set(Math.cos(a) * lr, .026, Math.sin(a) * lr); }));
    const hal = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; hal.push(sprite(o, i % 2 ? 0xffc977 : 0xff2414, face * .55, Math.cos(a) * lr, .09, Math.sin(a) * lr)); }
    const b = new T.Group(); o.add(b); const r = face * .6;
    cyl(r, .22, dark, b, 0, .11, 0, 96); ring(54, new T.BoxGeometry(.012, .1, .02), rubber, b, (q, a) => { q.position.set(Math.cos(a) * r, .12, Math.sin(a) * r); q.rotation.y = -a; });
    tor(r * .985, .012, red, b, .19); const z = new T.Group(); b.add(z);
    lathe([[r * .9, .1], [r * .9, .3], [r * .86, .325], [r * .76, .325], [r * .7, .27], [r * .66, .16]], gloss, z); tor(r * .87, .008, steel, z, .325);
    const rt = lathe([[r * .845, .3262], [r * .77, .3262]], new T.MeshBasicMaterial({ map: word('MMG SECURITY   ·   MMG SECURITY', '#e9ecee', 54, 5), transparent: true, side: T.DoubleSide }), z); rt.renderOrder = 1;
    cyl(r * .68, .01, hole, z, 0, .1); const sen = box(r * .5, .012, r * .36, M({ color: 0x3a2a66, roughness: .08, metalness: .8, iridescence: 1, iridescenceIOR: 2 }), z, 0, .112, 0);
    /* diafragma: 9 lamele */
    const blades = [], bs = new T.Shape(); bs.moveTo(0, 0); bs.absarc(0, 0, r * .72, -.15, 1.05, false); bs.lineTo(0, 0); const bg = new T.ShapeGeometry(bs, 16); bg.rotateX(Math.PI / 2); const bm = M({ color: 0x33373c, metalness: .9, roughness: .35, side: T.DoubleSide });
    for (let i = 0; i < 9; i++) { const h = new T.Group(); h.rotation.y = i / 9 * TAU; const pv = new T.Group(); pv.position.set(r * .68, .15 + i * .0012, 0); const bl = new T.Mesh(bg, bm); bl.position.x = -r * .68; pv.add(bl); h.add(pv); z.add(h); blades.push(pv); }
    const coat = (rr, y, c, s) => { const g = mesh(new T.SphereGeometry(rr, 48, 16, 0, TAU, 0, .7), M({ color: c, roughness: .01, transparent: true, opacity: .34, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 420], envMapIntensity: 1.8, depthWrite: false }), z, 0, y, 0); g.scale.y = s; g.renderOrder = 2; return g; };
    coat(r * .86, .02, 0x3a1450, .3); coat(r * 1.1, -.08, 0x0a2b55, .38);
    const stM = M({ color: 0x222222, emissive: 0xffffff, emissiveIntensity: 0 }); const led = mesh(new T.SphereGeometry(face * .04, 16, 12), stM, o, 0, .03, face * .67), ledH = sprite(o, 0xff2414, face * .5, 0, .08, face * .67);
    return { o, z, blades, irM, wM, hal, stM, ledH };
  };
  const pulses = (n, col, p) => Array.from({ length: n }, () => { const g = new T.Group(); mesh(new T.SphereGeometry(.028, 12, 8), new T.MeshBasicMaterial({ color: col }), g); const h = sprite(g, col, .34, 0, 0, 0); h.material.opacity = .9; g.visible = false; p.add(g); return g; });

  /* varianta curata: fara linii punctate, o singura garnitura, logo ambutisat (opt.clean + opt.logo) */
  const clean = !!opt.clean;
  if (clean) { white.bumpMap = null; white.roughness = .36; }
  let logoImg = null; if (clean && opt.logo) { logoImg = new Image(); logoImg.src = opt.logo; await logoImg.decode(); }
  const emboss = (p, prof, from, to) => {
    const pts = prof.slice(from, to + 1); let h = 0, rm = 0; pts.forEach(([x, y], i) => { rm += x / pts.length; if (i) h += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]); });
    const CH = 1024, pad = .07, lh = CH * (1 - 2 * pad), lw = lh * logoImg.width / logoImg.height, CW = Math.round(lw + CH * 2 * pad), len = h * CW / CH / rm;
    const draw = (bg, blur, k) => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'), m = document.createElement('canvas'); m.width = CW; m.height = CH; const q = m.getContext('2d'); q.drawImage(logoImg, CH * pad, CH * pad, lw, lh); const d = q.getImageData(0, 0, CW, CH); for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = k; d.data[i + 3] = v; } q.putImageData(d, 0, 0); g.fillStyle = bg; g.fillRect(0, 0, CW, CH); g.filter = `blur(${blur}px)`; g.drawImage(m, 0, 0); g.filter = 'none'; return [c, g, m]; };
    const [hc] = draw('#000', 5, 255), [ac, ag, am] = draw('#fff', 9, 150); ag.globalCompositeOperation = 'source-over'; { const q = am.getContext('2d'); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#f4f5f6'; q.fillRect(0, 0, CW, CH); ag.filter = 'blur(1.5px)'; ag.drawImage(am, 0, 0); ag.filter = 'none'; }
    const mk = (c, srgb) => { const t = new T.CanvasTexture(c); t.anisotropy = 8; t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
    const fade = document.createElement('canvas'); fade.width = fade.height = 128; const fg = fade.getContext('2d'); fg.fillStyle = '#000'; fg.fillRect(0, 0, 128, 128); fg.filter = 'blur(4px)'; fg.fillStyle = '#fff'; fg.fillRect(9, 9, 110, 110);
    const mat = white.clone(); mat.map = mk(ac, true); mat.bumpMap = mk(hc); mat.bumpScale = opt.stamp || 9; mat.alphaMap = mk(fade); mat.transparent = true; mat.polygonOffset = true; mat.polygonOffsetFactor = -2;
    lathe(pts.map(([x, y]) => [x + .002, y + .003]), mat, p, 96, -len / 2, len).renderOrder = 1;
  };

  const root = new T.Group(); sc.add(root); let O, eye, parts, extra = () => { }, pls, curves = [];
  if (opt.model !== 'bullet') {
    parts = [0, 1, 2, 3].map(() => { const g = new T.Group(); root.add(g); return g; }); const [A, B, C, D] = parts;
    /* 0: dom, furca, ochi */
    const dome = mesh(new T.SphereGeometry(1.13, 96, 48, 0, TAU, 0, Math.PI / 2), glass, A); dome.renderOrder = 5; tor(1.13, .022, gloss, A, 0);
    const pn = new T.Group(); A.add(pn); cyl(1.02, .07, dark, pn, 0, -.06, 0, 96); if (!clean) ring(90, new T.BoxGeometry(.03, .05, .022), steel, pn, (q, a) => { q.position.set(Math.cos(a) * 1.03, -.06, Math.sin(a) * 1.03); q.rotation.y = -a; });
    [-1, 1].forEach(s => { box(.07, .52, .34, dark, pn, s * .9, .16, 0); const x = cyl(.15, .09, steel, pn, s * .92, .2, 0, 40); x.rotation.z = Math.PI / 2; const w = cyl(.06, .11, red, pn, s * .93, .2, 0, 6); w.rotation.z = Math.PI / 2; });
    eye = new T.Group(); eye.position.y = .12; pn.add(eye); mesh(new T.SphereGeometry(.84, 64, 48, 0, TAU, .77, Math.PI - .77), dark, eye); tor(.842, .008, steel, eye, .12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, s = screw(eye, Math.cos(a) * .71, .45, Math.sin(a) * .71, .035); s.lookAt(0, 0, 0); s.rotateX(-Math.PI / 2); }
    O = optic(eye, .6, .575);
    /* 1: carcasa */
    let prof = [[1.15, 0], [1.2, .055], [1.29, .05], [1.42, -.02], [1.57, -.14], [1.69, -.32], [1.75, -.52], [1.77, -.72]];
    if (clean) { const c = new T.CatmullRomCurve3(prof.map(([x, y]) => new T.Vector3(x, y, 0))); prof = c.getSpacedPoints(60).map(v => [v.x, v.y]); }
    lathe([...prof, [1.71, -.78], [1.63, -.72], [1.5, -.28], [1.15, -.03], [1.15, 0]], white, B, 160); tor(1.245, clean ? .027 : .021, red, B, clean ? .066 : .056, clean ? 192 : 128); if (!clean) tor(1.763, .008, rubber, B, -.62, 128);
    if (!clean) ring(84, new T.BoxGeometry(.02, .1, .05), rubber, B, (q, a) => { if (Math.abs(((a + .001) % (TAU / 3)) - TAU / 6) > .86) { q.scale.setScalar(.001); } q.position.set(Math.cos(a) * 1.757, -.5, Math.sin(a) * 1.757); q.rotation.y = -a; });
    if (logoImg) emboss(B, prof, 9, 55); if (!clean) { const band = prof.slice(3, 6).map(([x, y]) => [x + .004, y + .006]); const dec = word('MMG SECURITY', '#1a1c1f', 84, 12); dec.flipY = false; lathe(band, new T.MeshPhysicalMaterial({ map: dec, side: T.DoubleSide, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), B, 64, -.42, .84); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .52, s = screw(B, Math.cos(a) * 1.49, -.055, Math.sin(a) * 1.49, .06); s.rotation.set(Math.sin(a) * .72, 0, -Math.cos(a) * .72); if (clean) { s.children[0].visible = false; s.children[2].scale.setScalar(.7); } }
    if (!clean) for (let i = -2; i < 3; i++) { const a = Math.PI + Math.PI / 2 + i * .035, h = cyl(.011, .02, hole, B, Math.cos(a) * 1.36, .02, Math.sin(a) * 1.36, 12); }
    /* 2: placa */
    const y = -.51; mesh(new T.CylinderGeometry(1.38, 1.38, .07, 128), [bedge, board, bedge], C, 0, -.55, 0);
    const ic = (w, d, x, z, r = 0, t) => { box(w, .085, d, chip, C, x, y + .043, z, r); const n = Math.round(w / .055); for (let i = 0; i < n; i++)[-1, 1].forEach(s => { const lx = (i - (n - 1) / 2) * .055, lz = s * (d / 2 + .02), c = Math.cos(r), q = Math.sin(r); box(.022, .025, .05, steel, C, x + lx * c + lz * q, y + .014, z - lx * q + lz * c, r); }); if (t) { const l = mesh(new T.PlaneGeometry(w * .86, w * .11), new T.MeshBasicMaterial({ map: word(t, '#b9bec3', 70, 6), transparent: true }), C, x, y + .087, z); l.rotation.set(-Math.PI / 2, 0, r); } };
    ic(.56, .56, 0, -.05, 0, 'MMG'); ic(.34, .22, -.78, .3, 0, 'NET'); ic(.24, .36, .78, .34, 0); ic(.3, .2, -.62, -.52, .78); ic(.22, .16, .42, .58, 0);
    for (let i = 0; i < 9; i++)box(.02, .16, .4, steel, C, -.16 + i * .04, y + .17, -.05);
    box(.36, .27, .34, steel, C, .08, y + .135, -.98); box(.25, .17, .02, hole, C, .08, y + .13, -.805); for (let i = 0; i < 8; i++)box(.014, .012, .05, gold, C, -.02 + i * .028, y + .2, -.8);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, x = .66 + .22 * Math.cos(a), z = -.42 + .24 * Math.sin(a); cyl(.075, .2, i % 2 ? dark : steel, C, x, y + .1, z, 28); cyl(.066, .006, steel, C, x, y + .203, z, 28); }
    const bat = cyl(.19, .05, steel, C, -.98, y + .03, -.1, 48); box(.3, .05, .34, steel, C, -.28, y + .025, .82); ring(26, new T.BoxGeometry(.03, .03, .06), gold, C, (q, a, i) => q.position.set(.18 + (i % 13) * .045, y + .015, .82 + Math.floor(i / 13) * .11));
    ring(44, new T.BoxGeometry(.05, .03, .028), chip, C, (q, a, i) => { const r = .5 + (i * 37 % 60) / 100; q.position.set(Math.cos(a * 5.3) * r, y + .015, Math.sin(a * 5.3) * r); q.rotation.y = i % 2 ? 0 : Math.PI / 2; });
    [1.24, .92, .6].forEach((r, k) => curves.push(t => [Math.cos(t * TAU * (k % 2 ? -1 : 1)) * r, y + .05, Math.sin(t * TAU * (k % 2 ? -1 : 1)) * r])); pls = pulses(12, 0xffb347, C);
    /* 3: soclu */
    lathe([[0, -.76], [1.48, -.76], [1.68, -.82], [1.745, -.88], [1.745, -1.1], [1.66, -1.18], [0, -1.18]], white, D, 160); tor(1.748, clean ? .02 : .014, clean ? dark : rubber, D, clean ? -.84 : -.86, clean ? 192 : 128); cyl(1.46, .012, dark, D, 0, -.752, 0, 96); cyl(.42, .1, steel, D, 0, -.7, 0, 64); cyl(.2, .12, hole, D, 0, -.695, 0, 48);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5; cyl(.1, .16, dark, D, Math.cos(a) * 1.12, -.68, Math.sin(a) * 1.12, 28); screw(D, Math.cos(a) * 1.12, -.6, Math.sin(a) * 1.12, .055); const e = box(.34, .014, .08, hole, D, Math.cos(a + .78) * .92, -.745, Math.sin(a + .78) * .92, -a - .78); }
    if (!clean) ring(36, new T.BoxGeometry(.03, .02, .3), rubber, D, (q, a) => { q.position.set(Math.cos(a) * 1.27, -.744, Math.sin(a) * 1.27); q.rotation.y = -a + Math.PI / 2; });
    const cp = new T.CatmullRomCurve3([[.9, -1.1, -.6], [1.3, -1.3, -1.1], [1.9, -1.35, -1.2], [2.6, -1.7, -1.3], [3.5, -1.6, -1.6]].map(v => new T.Vector3(...v))); mesh(new T.TubeGeometry(cp, 60, .06, 14), rubber, D);
  } else {
    /* camera tip tub, prinsa de sus. Corpul are axa +Y (obiectivul), rotit apoi spre privitor */
    const mount = new T.Group(); root.add(mount); mount.position.y = 1.55;
    cyl(.62, .1, white, mount, 0, 0, 0, 96); cyl(.54, .08, white, mount, 0, -.08, 0, 96, .6); tor(.6, .012, red, mount, -.045); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78, s = screw(mount, Math.cos(a) * .48, -.12, Math.sin(a) * .48, .045); s.rotation.x = Math.PI; }
    cyl(.17, .5, white, mount, 0, -.32, 0, 48, .2); tor(.185, .014, rubber, mount, -.5);
    const yaw = new T.Group(); root.add(yaw); yaw.position.y = 1.0; mesh(new T.SphereGeometry(.25, 48, 32), steel, yaw); tor(.25, .03, dark, yaw, 0); const kn = cyl(.09, .62, dark, yaw, 0, 0, 0, 32); kn.rotation.z = Math.PI / 2; ring(24, new T.BoxGeometry(.03, .02, .012), rubber, yaw, (q, a, i) => { q.position.set(i % 2 ? .31 : -.31, Math.cos(a) * .09, Math.sin(a) * .09); q.rotation.x = -a; });
    eye = new T.Group(); yaw.add(eye); const b = new T.Group(); b.position.set(0, -.86, 0); eye.add(b); box(.3, .34, .5, white, eye, 0, -.24, 0);
    const F = new T.Group(); F.rotation.x = Math.PI / 2; b.add(F); parts = [F];
    lathe([[0, -1.25], [.5, -1.25], [.58, -1.2], [.62, -1.1], [.62, .82], [.6, .88], [.56, .9], [.54, .84]], white, F, 128); tor(.623, .01, rubber, F, .62); tor(.623, .01, rubber, F, -.86); tor(.585, .02, red, F, .885);
    ring(40, new T.BoxGeometry(.03, .22, .03), dark, F, (q, a) => { q.position.set(Math.cos(a) * .61, -1.02, Math.sin(a) * .61); q.rotation.y = -a; });
    const sh = new T.Group(); F.add(sh); const sg = new T.LatheGeometry([[.7, -1.05], [.7, 1.2], [.725, 1.22], [.74, 1.2], [.74, -1.05], [.7, -1.05]].map(v => new T.Vector2(...v)), 96, Math.PI - 1.75, 3.5); mesh(sg, white, sh); sh.userData.k = 1;
    [-1, 1].forEach(s => { const t = mesh(new T.PlaneGeometry(1.5, .19), new T.MeshPhysicalMaterial({ map: word('MMG SECURITY', '#1a1c1f', 88, 12), transparent: true, roughness: .5 }), F, s * .745, .05, 0); t.rotation.set(0, s * Math.PI / 2, -s * Math.PI / 2); t.rotation.order = 'YXZ'; });
    [-.7, .55].forEach(q => [-1, 1].forEach(s => { const k = screw(F, s * .62, q, .22, .05); k.rotation.z = -s * Math.PI / 2; }));
    O = optic(F, .84, .545); const g = cyl(.55, .012, glass, F, 0, .895, 0, 96); g.renderOrder = 5; g.material = glass.clone(); g.material.opacity = .08;
    const cc = new T.CatmullRomCurve3([[0, -1.24, 0], [0, -1.55, .05], [.1, -1.6, -.7], [.12, -1.0, -1.5], [.05, -.5, -1.9]].map(v => new T.Vector3(...v))); const cb = mesh(new T.TubeGeometry(cc, 70, .055, 14), rubber, F); cyl(.12, .16, steel, F, 0, -1.3, 0, 6);
    curves.push(t => { const p = cc.getPoint(1 - t); return [p.x, p.y, p.z]; }); pls = pulses(6, 0xffb347, F); extra = (s) => { sh.position.y = s.shell * .35; sh.position.z = -s.shell * .22; root.userData.yaw = yaw; };
  }
  /* conul de lumina si umbra */
  const cm = new T.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, alphaMap: tex(8, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#000'); q.addColorStop(1, '#777'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) });
  const cone = new T.Mesh(new T.CylinderGeometry(1.5, .22, 3.4, 48, 1, true), cm); cone.position.y = 2; O.o.add(cone);
  const shd = new T.Mesh(new T.PlaneGeometry(4, 1), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: .7 })); shd.position.set(0, -1.72, 0); if (opt.model !== 'bullet' && opt.shadow !== false) sc.add(shd);

  /* ---------- stare si miscare ---------- */
  const zero = { ex: 0, zoom: 0, night: 0, data: 0, warm: 0, alarm: 0, ok: 0, shell: 0, iris: .45, turn: 0, part: -1 };
  const S = { ...zero }, G = { ...zero }; let lx = 0, ly = 0, ex = 0, ey = 0, vx = 0, vy = 0, dx = 0, dy = 0, dvx = 0, sp = 0, blink = 0, W = 1, H = 1, vis = true, last = 0, t = 0, moving = 60;
  const wake = () => { moving = 60; };
  const size = () => { W = el.clientWidth || 1; H = el.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.75)); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); wake(); };
  new ResizeObserver(size).observe(el); new IntersectionObserver(e => { vis = e[0].isIntersecting; wake(); }).observe(el);
  const v = new T.Vector3(), bullet = opt.model === 'bullet';
  function frame(now) {
    requestAnimationFrame(frame); if (!vis || document.hidden) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; t += dt;
    const live = !calm && (S.data > .02 || S.alarm > .02 || S.ok > .02 || S.night > .02); if (!live && moving-- <= 0 && now - (frame.i || 0) < 90) return; frame.i = now;
    const k = calm ? 1 : 1 - Math.pow(.0025, dt); for (const q in S) if (q !== 'part') S[q] += (G[q] - S[q]) * k;
    /* arc cu amortizare: miscare de servomotor */
    if (calm) { ex = lx; ey = ly; } else { vx += ((lx - ex) * 95 - vx * 13) * dt; vy += ((ly - ey) * 95 - vy * 13) * dt; ex += vx * dt; ey += vy * dt; dx += dvx; dvx *= .93; if (!drag) { dx *= .985; dy *= .95; } sp *= .94; }
    if (Math.abs(lx - ex) + Math.abs(ly - ey) + Math.abs(vx) + Math.abs(dx) + Math.abs(dy) + Math.abs(sp) > .004) moving = 30;
    const E = S.ex * S.ex * (3 - 2 * S.ex);
    if (!bullet) {
      const base = [1.62, .5, -.62, -1.62]; parts.forEach((g, i) => { const f = G.part === i ? 1 : 0; g.userData.f = (g.userData.f || 0) + (f - (g.userData.f || 0)) * k; g.position.y = E * base[i]; g.scale.setScalar(1 + .1 * g.userData.f * E); g.rotation.y = E * (.25 + S.turn) + sp * (i % 2 ? -1 : 1) * E; });
      eye.rotation.set(-ey * .62 * (1 - E * .5), 0, -ex * .72 * (1 - E * .5));
      root.rotation.set(1.16 - E * .84 - ey * .16 + dy, 0, -.2 + E * .32 - ex * .12); root.rotateY(dx + E * ex * .3);
      const fit = Math.max(1, 1.06 / cam.aspect), d = (8.6 + E * 6.6) * (E > .3 ? Math.max(1, .74 / cam.aspect) : fit); cam.position.set(0, 0, d * (opt.fit || 1) * (1 - S.zoom * .13)); shd.material.opacity = .62 * (1 - E) * (1 - S.night * .6);
    } else {
      const Y = root.userData.yaw; if (Y) Y.rotation.y = ex * 1.25 + dx - .15; eye.rotation.x = -ey * .62 + dy + .12; root.position.y = opt.drop ?? .5; cam.position.set(0, 0, (opt.dist || 8.6) * Math.max(1, .92 / cam.aspect)); extra(S);
    }
    O.z.position.y = S.zoom * .085; const ir = .16 + (1 - S.iris) * .62 + blink * .5; O.blades.forEach(b => b.rotation.y = -(1.15 - Math.min(1, ir) * 1.0)); blink *= .86;
    const n = S.night, fl = .88 + .12 * Math.sin(t * 9); O.irM.emissiveIntensity = n * 7 * fl; O.wM.emissiveIntensity = S.warm * 7; O.hal.forEach((h, i) => h.material.opacity = (i % 2 ? S.warm : n * fl) * .8);
    const on = S.alarm > .3 ? (Math.sin(t * 9) > 0 ? 1 : .1) : S.ok > .3 ? 1 : .55 + .45 * Math.sin(t * 2.2), col = S.ok > .3 ? 0x21d07a : 0xff2414; O.stM.emissive.set(col); O.stM.emissiveIntensity = 5 * on; O.ledH.material.color.set(col); O.ledH.material.opacity = on * (.5 + .5 * Math.max(S.alarm, S.ok)); O.ledH.scale.setScalar((bullet ? .3 : .3) * (1 + 2.2 * Math.max(S.alarm, S.ok) * on));
    cm.opacity = bullet ? 0 : S.warm * .16; key.intensity = 2 * (1 - n * .82); rim.intensity = 1.1 + n * .8; sc.environmentIntensity = 1 - n * .72; glowL.color.set(S.warm > n ? 0xffc470 : 0xff2a1a); glowL.intensity = Math.max(n * 9, S.warm * 10, S.alarm * on * 9); O.o.localToWorld(v.set(0, .9, 0)); glowL.position.copy(v);
    pls.forEach((p, i) => { p.visible = S.data > .05; if (p.visible) { const c = curves[i % curves.length]; p.position.set(...c((t * (.1 + .03 * (i % 3)) + i / pls.length) % 1)); p.scale.setScalar(S.data * (bullet ? 1.1 : 1.3)); } });
    cam.lookAt(0, 0, 0); R.render(sc, cam); opt.onframe && opt.onframe(api);
  }
  let drag = null; if (opt.drag) {
    el.style.cursor = 'grab'; el.style.touchAction = 'pan-y'; el.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, 0]; el.style.cursor = 'grabbing'; });
    addEventListener('pointermove', e => { if (!drag) return; const a = e.clientX - drag[0], b = e.clientY - drag[1]; dvx = a * .006; dx += a * .004; if (e.pointerType === 'mouse') dy = Math.max(-.7, Math.min(.5, dy + b * .005)); drag = [e.clientX, e.clientY, drag[2] + Math.abs(a) + Math.abs(b)]; wake(); });
    const up = () => { if (drag && drag[2] < 5) api.snap(); drag = null; el.style.cursor = 'grab'; }; addEventListener('pointerup', up); addEventListener('pointercancel', () => drag = null);
  }
  const api = {
    mode(o) { Object.assign(G, zero, o); wake(); }, look(x, y) { lx = Math.max(-1, Math.min(1, x)); ly = Math.max(-1, Math.min(1, y)); wake(); },
    lookAt(x, y) { const r = el.getBoundingClientRect(), s = Math.max(260, innerWidth * .32); api.look((x - r.left - r.width / 2) / s, -(y - r.top - r.height / 2) / s); },
    lens() { O.o.localToWorld(v.set(0, .3, 0)).project(cam); const r = el.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    part(i) { v.set(0, [.3, -.35, -.55, -.98][i], 0); parts[i].localToWorld(v).project(cam); const r = el.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; },
    snap() { blink = 1; vy += 1.2; wake(); }, spin(a) { if (!calm) { sp += a; wake(); } }, state: S, ok: true
  };
  R.domElement.addEventListener('webglcontextrestored', () => { sc.environment = new T.PMREMGenerator(R).fromScene(st, .02).texture; wake(); });
  api.info = R.info; size(); requestAnimationFrame(frame); return api;
};

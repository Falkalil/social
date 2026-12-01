// نماذج ثلاثية الأبعاد — الدراسات الاجتماعية، الصف السادس (الجزء الأول)
// الخرائط مأخوذة من صفحات الكتاب نفسه (نسيجًا وارتفاعاتٍ مشتقّة من ألوانها) — لا حدود مرسومة من الذاكرة.
import { THREE, mat, mesh, anchor, V, fbm, noiseTexture, smooth, lerp, clamp, ease, creature } from './kit3d.js';

/* ═════════ أدوات مشتركة ═════════ */
const IMG = p => (window.__IMG && window.__IMG[p]) || p;
const _tl = new THREE.TextureLoader();
const _tc = {};
/** نسيج من مجلد models (يعمل في النسخة غير المتصلة أيضًا) */
function tex(name, color = true, sub) {
  const k = name + color + (sub || ''); if (_tc[k]) return _tc[k];
  const t = _tl.load(IMG('models/' + name)); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (sub) { const [a, b, c, d] = sub; t.repeat.set(c - a, d - b); t.offset.set(a, 1 - d); }
  return (_tc[k] = t);
}
/** تحويل إحداثيات الصفحة (٪) إلى إحداثيات المجسّم: cover بالبكسل، W عرض اللوح */
function frame(cover, W) {
  const [x0, y0, x1, y1] = cover, s = W / (x1 - x0), D = (y1 - y0) * s, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const f = { W, D, s, x: px => (px * 10 - cx) * s, z: py => (py * 12.01 - cy) * s };
  f.P = (px, py, y = 0) => V(f.x(px), y, f.z(py));
  f.uv = (px, py) => [(px * 10 - x0) / (x1 - x0), (py * 12.01 - y0) / (y1 - y0)];
  return f;
}
/** سطح ارتفاعات من صورة (٠..١) — تُحسب الرؤوس والأعمدة العمودية فعليًّا لإضاءة صحيحة */
const _hf = {};
function hfield(W, D, sx, sz, file) {
  const k = [W, D, sx, sz, file].join(); if (_hf[k]) return _hf[k];
  const geo = new THREE.PlaneGeometry(W, D, sx, sz); geo.rotateX(-Math.PI / 2); geo.userData.ready = false;
  const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = sx + 1; c.height = sz + 1; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, sx + 1, sz + 1); let d; try { d = x.getImageData(0, 0, sx + 1, sz + 1).data; } catch (e) { return; }
    const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, d[i * 4] / 255); P.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.userData.ready = true; geo.userData.h = (u, v) => d[(Math.min(sz, Math.max(0, Math.round(v * sz))) * (sx + 1) + Math.min(sx, Math.max(0, Math.round(u * sx)))) * 4] / 255; };
  img.src = IMG('models/' + file); return (_hf[k] = geo);
}
const mapMat = (map, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map, roughness: .92, metalness: 0, envMapIntensity: .12, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: .36, toneMapped: false }, o));
/** لوح خريطة: سطحٌ من خريطة الكتاب يرتفع فيه اليابس عن البحر */
function board(o) {
  const g = new THREE.Group(), th = o.thick || .32;
  const geo = o.h ? hfield(o.W, o.D, o.seg?.[0] || 200, o.seg?.[1] || 140, o.h) : (() => { const q = new THREE.PlaneGeometry(o.W, o.D); q.rotateX(-Math.PI / 2); return q; })();
  const top = new THREE.Mesh(geo, mapMat(o.map)); top.scale.y = Math.max(.001, o.relief || .2); top.receiveShadow = true; g.add(top);
  const edge = mat(o.edge || '#e9dcc0', { roughness: .9 });
  g.add(mesh(new THREE.BoxGeometry(o.W, th, o.D), edge, [0, -th / 2 - .003, 0]));
  const rim = mat(o.rim || '#5f7d62', { roughness: .6 });
  for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(o.W + .08, th + .04, .04), rim, [0, -th / 2, s * (o.D / 2 + .02)])); g.add(mesh(new THREE.BoxGeometry(.04, th + .04, o.D + .08), rim, [s * (o.W / 2 + .02), -th / 2, 0])); }
  g.userData.top = top; return g;
}
/** هضبة امتداد: جزء من الخريطة يرتفع حسب قناع مشتق من لون الكتاب */
function plateau(o) {
  const geo = hfield(o.W, o.D, o.seg?.[0] || 200, o.seg?.[1] || 140, o.dispFile);
  const m = mapMat(o.map, { alphaMap: o.alpha, alphaTest: .5, roughness: .7, color: o.tint || '#ffffff', side: THREE.DoubleSide });
  if (o.emissive) { m.emissiveMap = null; m.emissive.set(o.emissive); m.emissiveIntensity = 0; }
  const p = new THREE.Mesh(geo, m); p.position.y = o.y || 0; p.scale.y = .001; p.receiveShadow = true;
  if (o.pick) maskPick(p, o.pick);
  return p;
}
/** لمسٌ دقيق لسطحٍ مقنَّع: لا يُحتسب اللمس إلا داخل القناع، والإضاءة عند الاختيار تتبع شكله */
function maskPick(m, file) {
  let data = null, w = 0, h = 0;
  const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); w = c.width = 256; h = c.height = Math.max(1, Math.round(img.height * 256 / img.width)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); try { data = x.getImageData(0, 0, w, h).data; } catch (e) { data = null; } }; img.src = IMG('models/' + file);
  const rc = THREE.Mesh.prototype.raycast;
  m.userData.sample = (u, v) => { if (!data) return null; const i = (Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 4; return data[i] > 128; };
  m.raycast = function (ray, hits) { const tmp = []; rc.call(this, ray, tmp); for (const it of tmp) { if (!data || !it.uv) continue; const u = it.uv.x, v = 1 - it.uv.y; const i = (Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 4; if (data[i] > 128) hits.push(it); } };
  const add = m.add.bind(m);
  m.add = (...os) => { for (const o of os) if (o.isMesh && o.userData.glow && o.geometry === m.geometry) { const red = o.material.color && o.material.color.r > .9 && o.material.color.g < .4; o.material = new THREE.MeshBasicMaterial({ color: red ? '#ff3b30' : '#ffd23a', transparent: true, opacity: .5, depthWrite: false, alphaMap: m.material.alphaMap, alphaTest: .5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); } return add(...os); };
}
/** دبّوس موضع على الخريطة */
const _pinGeo = { head: new THREE.SphereGeometry(1, 24, 16), tip: (() => { const g = new THREE.ConeGeometry(.62, 1, 20, 1, true); g.rotateX(Math.PI); return g; })(), ring: new THREE.TorusGeometry(1, .18, 8, 28) };
function pin(color, h = .7, r = .12) {
  const g = new THREE.Group(), m = mat(color, { roughness: .35, clearcoat: .8, emissive: color, emissiveIntensity: .12 });
  const tip = mesh(_pinGeo.tip, m, [0, h * .5, 0], null, [r, h, r]); const head = mesh(_pinGeo.head, m, [0, h + r * .55, 0], null, r);
  const ring = mesh(_pinGeo.ring, mat('#ffffff', { roughness: .4, emissive: '#ffffff', emissiveIntensity: .2 }), [0, .01, 0], [Math.PI / 2, 0, 0], [r * 1.4, r * 1.4, r * 1.4]);
  g.add(tip, head, ring); g.userData = { head, tip, ring, m, h, r }; return g;
}
/** مسار متدرّج الرسم (يُرسم شيئًا فشيئًا) */
function route(points, r, color, emis = .35) {
  const c = new THREE.CatmullRomCurve3(points, false, 'centripetal', .5);
  const seg = Math.max(80, points.length * 10), rad = 8; const geo = new THREE.TubeGeometry(c, seg, r, rad, false);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emis, roughness: .35 }));
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 7, 16), m.material); m.add(head);
  m.userData = { curve: c, per: rad * 6, seg, head, p: 1 };
  m.setP = p => { p = clamp(p); m.userData.p = p; geo.setDrawRange(0, Math.max(0, Math.floor(seg * p)) * rad * 6); head.visible = p > .01; if (p > .01) { const t = Math.min(.999, p), q = c.getPointAt(t), d = c.getTangentAt(t); head.position.copy(q).addScaledVector(d, r * 2); head.quaternion.setFromUnitVectors(V(0, 1, 0), d); } };
  m.setP(1); return m;
}
/** ناقل (جمل) يسير على المسار */
function rider(kind = '🐪', s = .5) { const o = new THREE.Group(), c = creature(kind, s) || mesh(new THREE.SphereGeometry(s * .3, 12, 10), mat('#8a6a4a')); c.rotation.y = 0; o.add(c); c.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c); if (isFinite(b.min.y)) c.position.y -= b.min.y; return o; }
function placeOn(obj, c, t, lift = 0) { const p = c.getPointAt(clamp(t, 0, .999)), d = c.getTangentAt(clamp(t, 0, .999)); obj.position.copy(p); obj.position.y += lift; obj.rotation.y = Math.atan2(-d.z, d.x); }
const camFrom = (D, tilt = .42) => ({ pos: [0, 10, 10 * tilt], target: [0, 0, 0] });

/* ═════════ ص ٢٨: هجرة بني حنيفة ورحلة مانع المريدي ═════════ */
function hanifaModel(api) {
  const root = new THREE.Group(), cover = [145, 714, 877, 1030], F = frame(cover, 12), { W, D } = F;
  const base = board({ W, D, map: tex('hanifa_map.webp'), h: 'hanifa_h.webp', relief: .12 }); root.add(base);
  // الخريطتان الفرعيتان: لوحان مرفوعان فوق الخريطة كما تتراكب في الكتاب
  const slab = (r, y, name) => { const [a, b, c, d] = r, x0 = F.x(a), x1 = F.x(c), z0 = F.z(b), z1 = F.z(d); const [u0, v0] = F.uv(a, b), [u1, v1] = F.uv(c, d);
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    const top = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mapMat(tex('hanifa_map.webp', true, [u0, v0, u1, v1])), [0, .002, 0], [-Math.PI / 2, 0, 0]); g.add(top);
    g.add(mesh(new THREE.BoxGeometry(x1 - x0, y, z1 - z0), mat('#f1e6cc', { roughness: .9 }), [0, -y / 2, 0]));
    g.add(mesh(new THREE.BoxGeometry(x1 - x0 + .05, .03, z1 - z0 + .05), mat('#5f8a63'), [0, -.03, 0]));
    g.userData.top = top; root.add(g); return g; };
  const RW = [38.6, 69.6, 65.9, 86.0], RM = [60.4, 59.6, 87.8, 76.6];
  const wadiS = slab(RW, .28, 'wadi'), maniS = slab(RM, .56, 'mani');
  const yW = .28 + .02, yM = .56 + .02, yB = .14;
  // خط هجرة بني حنيفة (الأخضر في الكتاب)
  const G = [[23.25, 72.9], [25.75, 72.6], [27.55, 71.6], [29.4, 69.7], [31.2, 68.7], [33, 67.7], [34.7, 67.4], [36.5, 66.5], [38.6, 66.3]].map(([x, y]) => F.P(x, y, yB + .05));
  const gR = route(G, .06, '#5fb03a'); root.add(gR);
  // رحلة مانع المريدي (الأحمر في الكتاب) على اللوح العلوي
  const M = [[84.2, 62.0], [83.7, 63.1], [83.1, 64.2], [82.9, 65.6], [82.7, 67.2], [78, 67.9], [73.2, 68.3], [67.5, 68.9], [64.3, 69.5], [61.9, 70.9]].map(([x, y]) => F.P(x, y, yM + .05));
  const mR = route(M, .05, '#c8332f'); root.add(mR);
  // وادي حنيفة على لوح الوادي
  const wx = (cx, cy) => [38 + .28 * cx, 68 + .19 * cy];
  const WP = [[21, 26], [27, 25], [33, 24.5], [40, 24], [44, 25], [47, 30], [49, 34], [52, 38], [55, 42], [58, 46], [60, 50], [60.5, 55], [63, 58], [67, 61], [71, 64], [74, 70], [77, 75], [80, 79], [82, 85], [84, 90], [86, 94]].map(p => F.P(...wx(...p), yW + .025));
  const wadi = route(WP, .03, '#4a3423', .1); root.add(wadi);
  const flowM = new THREE.MeshStandardMaterial({ color: '#7fd3ff', emissive: '#3aa8e8', emissiveIntensity: .8 }); const flows = [];
  for (let i = 0; i < 7; i++) { const b = mesh(new THREE.SphereGeometry(.045, 10, 8), flowM); b.userData.t = i / 7; root.add(b); flows.push(b); }
  // الجمال (قافلة الهجرة وراحلة مانع)
  const car = [0, 1, 2].map(() => { const r = rider('🐪', .42); root.add(r); return r; });
  const mani = rider('🐪', .36); root.add(mani);
  // الدبابيس
  const P = (id, name, info, px, py, y, col, h = .5) => { const p = pin(col, h, .09); p.position.copy(F.P(px, py, y)); root.add(p); return { id, name, info, objs: [p], at: anchor(p, [0, h + .3, 0]) }; };
  const parts = [
    P('makkah', 'مكة المكرمة', 'هاجرت قبيلة بني حنيفة من الحجاز إلى وسط شبه الجزيرة العربية قبل الإسلام بنحو 200 سنة؛ ويبدأ خط الهجرة في خريطة الكتاب من مكة المكرمة.', 23.25, 72.9, yB, '#8a2a1e'),
    P('hajr', 'حَجْر (اليمامة)', 'أسس بنو حنيفة دولة قوية وموحدة مركزها حَجْر اليمامة التي هي الرياض اليوم. وكان (ابن دِرْع) حاكمًا عليها عام 850هـ.', 41.75, 66.3, yB, '#8a2a1e'),
    P('east', 'الدرعية (شرق شبه الجزيرة)', 'بلدة مانع المريدي القديمة في شرق شبه الجزيرة العربية، ومنها انطلقت رحلته إلى وادي حنيفة.', 84.2, 62.0, yM, '#e0843a', .4),
    P('hofuf', 'الهفوف', 'من المواضع التي يمر بها طريق رحلة مانع المريدي في خريطة الكتاب.', 82.7, 67.2, yM, '#1f6f78', .35),
    P('diriyah', 'الدرعية (وادي حنيفة)', 'أسسها مانع المريدي عام 850هـ على منطقتي المليبيد وغصيبة، وأسماها الدرعية نسبةً إلى الدروع (فرع قبيلة بني حنيفة) وإلى اسم بلدتهم القديمة في شرق شبه الجزيرة العربية.', 61.82, 71.07, yM, '#e0843a', .4),
    P('ghusayba', 'غُصَيْبَة والمُلَيْبِيد', 'الموضعان اللذان أعطاهما ابن دِرْع لابن عمه مانع المريدي في وادي حنيفة، فأسس عليهما بلدة الدرعية.', 53.9, 76.6, yW, '#c8332f', .35),
    P('yamama', 'حَجْر اليمامة وقُراها', 'حَجْر اليمامة: الرياض حاليًّا، وكان يحكمها ابن دِرْع الذي دعا مانع المريدي للعودة إلى وادي حنيفة.', 58.1, 80.3, yW, '#b88a55', .35),
    { id: 'wadi', name: 'وادي حنيفة', info: 'من أهم الأودية في وسط شبه الجزيرة العربية، ومن أسمائه القديمة (وادي العِرض). ظهرت على جوانبه بلدات ومدن، مثل: الدرعية، والرياض، ومنفوحة، والعيينة، وعرقة. يصل طوله إلى نحو 80 كم، وسُمّي نسبةً لبني حنيفة الذين استقروا على جوانبه.', objs: [wadi], at: anchor(root, F.P(...wx(50, 35), yW + .25).toArray()) },
    { id: 'migr', name: 'هجرة بني حنيفة', info: 'ترجع جذور الأسرة المالكة (آل سعود) إلى 200 سنة قبل الإسلام، عندما هاجرت قبيلة بني حنيفة من الحجاز إلى وسط شبه الجزيرة العربية.', objs: [gR], at: anchor(root, F.P(31, 68.4, yB + .35).toArray()) },
    { id: 'trip', name: 'رحلة مانع المريدي', info: 'وجّه ابن دِرْع الدعوة إلى ابن عمه مانع المريدي الذي كان يسكن في بلدته (الدرعية) شرق شبه الجزيرة العربية للعودة إلى وادي حنيفة، فانتقل إليه عام 850هـ.', objs: [mR], at: anchor(root, F.P(72, 68, yM + .3).toArray()) },
  ];
  let phase = 0, prog = { g: 1, m: 1 }, tt = 0;
  const steps = [
    { t: '٢٠٠ سنة قبل الإسلام', d: 'هاجرت قبيلة بني حنيفة من الحجاز إلى وسط شبه الجزيرة العربية، وأسست دولة قوية وموحدة.', run: () => { api.animate(v => { prog.g = v; gR.setP(v); }, 0, 1, 3.5); mR.setP(0); prog.m = 0; api.select('migr'); } },
    { t: 'حَجْر اليمامة', d: 'كان مركز دولة بني حنيفة حَجْر اليمامة التي هي الرياض اليوم.', run: () => { gR.setP(1); prog.g = 1; api.select('hajr'); } },
    { t: 'عام ٨٥٠هـ: دعوة ابن دِرْع', d: 'وجّه ابن دِرْع حاكم حَجْر اليمامة الدعوة إلى ابن عمه مانع المريدي في بلدته (الدرعية) شرق شبه الجزيرة العربية للعودة إلى وادي حنيفة.', run: () => { api.select('east'); } },
    { t: 'رحلة مانع المريدي', d: 'طريق الرحلة من الدرعية شرق شبه الجزيرة العربية إلى الدرعية في وادي حنيفة.', run: () => { api.animate(v => { prog.m = v; mR.setP(v); }, 0, 1, 3.5); api.select('trip'); } },
    { t: 'تأسيس الدرعية', d: 'أعطى ابن دِرْع مانعًا موضعين، هما: المليبيد وغصيبة، فأسس بلدة احتوت عليهما وأسماها (الدرعية).', run: () => { mR.setP(1); prog.m = 1; api.select('ghusayba'); } },
  ];
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => steps[i].run() },
      { type: 'button', label: 'أعد رسم المسارين', on: () => { api.animate(v => { gR.setP(v); prog.g = v; }, 0, 1, 3); api.animate(v => { mR.setP(v); prog.m = v; }, 0, 1, 3); } },
    ],
    legend: [['#7cc243', 'هجرة بني حنيفة'], ['#c8332f', 'رحلة مانع المريدي'], ['#4a3423', 'مجرى وادي حنيفة']],
    quiz: [
      { q: 'المس الموضع الذي كان مركز دولة بني حنيفة (الرياض اليوم).', a: 'hajr' },
      { q: 'المس بلدة مانع المريدي القديمة في شرق شبه الجزيرة العربية.', a: 'east' },
      { q: 'المس الموضعين اللذين أعطاهما ابن درع لمانع المريدي.', a: 'ghusayba' },
      { q: 'المس الوادي الذي سُمّي نسبةً لبني حنيفة.', a: 'wadi' },
      { q: 'المس مسار هجرة بني حنيفة من الحجاز إلى نجد.', a: 'migr' },
    ],
    inpage: { pos: [0, 10, 2.2], target: [0, 0, 0] }, cam: { pos: [-1.5, 8, 8.5], target: [0, 0, 0] }, fit: .46, fitPop: innerWidth < 700 ? 1.05 : .8,
    update(dt, t) {
      tt += dt;
      const gc = gR.userData.curve, mc = mR.userData.curve, wc = wadi.userData.curve;
      car.forEach((c, i) => { const k = ((tt * .05 + i * .035) % 1) * prog.g; placeOn(c, gc, k, 0); });
      placeOn(mani, mc, ((tt * .06) % 1) * prog.m, 0);
      flows.forEach(b => { b.userData.t = (b.userData.t + dt * .05) % 1; b.position.copy(wc.getPointAt(b.userData.t)); b.position.y += .03; });
    }
  };
}

/* ═════════ ص ٣٣: الدرعية في عهد الإمام محمد بن سعود (رسم تخيلي) ═════════ */
function mergeUV(list) {
  let n = 0; const gs = list.map(([g, m4]) => { const q = (g.index ? g.toNonIndexed() : g.clone()); if (m4) q.applyMatrix4(m4); if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return G;
}
const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(sx, sy, sz));
function diriyahModel(api) {
  const root = new THREE.Group();
  const X = cx => (cx - 50) * .2, Z = cy => (cy - 50) * .16; // إحداثيات الرسم (٪ من إطار الشكل)
  // الأرض: هضبة رملية، ووادي حنيفة إلى اليسار، وشعيب قليقل بين الأحياء
  const BL = [[0, -10], [15, 1.5], [27, 10], [33, 16], [45, 19], [60, 20], [70, 21], [80, 25], [88, 32], [97, 40], [120, 52]];
  const bankC = cy => { for (let i = 0; i < BL.length - 1; i++) { const [y0, x0] = BL[i], [y1, x1] = BL[i + 1]; if (cy <= y1) return lerp(x0, x1, clamp((cy - y0) / (y1 - y0))); } return 52; };
  const bank = z => X(bankC(z / .16 + 50));
  const shaib = (x, z) => { const cx = x / .2 + 50, cy = z / .16 + 50; const lineY = 78 - (cx - 40) * 1.05; return Math.exp(-((cy - lineY) ** 2) / 90) * smooth(30, 45, cx); };
  const H = (x, z) => { const b = bank(z); const inWadi = 1 - smooth(b - .5, b + .4, x); const cy = z / .16 + 50, cx = x / .2 + 50;
    const grove = (cy < 24 ? (1 - smooth(18, 22, cy)) * (1 - smooth(18, 23, cx)) : 0) * .45 + (cy > 60 ? smooth(60, 66, cy) * (1 - smooth(bankC(cy) - 4, bankC(cy) - 1, cx)) : 0) * .28;
    return .55 - inWadi * .6 + grove + (fbm(x * .5 + 2, z * .5) - .5) * .12 - shaib(x, z) * .14; };
  const W = 21, Dd = 17, nx = 150, nz = 110;
  const geo = new THREE.PlaneGeometry(W, Dd, nx, nz); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), y = H(x, z); P.setY(i, y); const cy = z / .16 + 50;
    const cx = x / .2 + 50, rock = (cy < 24 && cx < 21) || (cy > 62 && cx < bankC(cy) - 3) ? 1 : 0;
    c.set(y < .05 ? '#dcbc82' : '#d9b679').lerp(new THREE.Color('#b99585'), rock * .7).lerp(new THREE.Color('#e3c48a'), shaib(x, z) * .5).multiplyScalar(.93 + fbm(x * 2.3, z * 2.3) * .14); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .45, bumpMap: noiseTexture('#888', '#bbb', 3000, 256, 256, 3), bumpScale: 1.2 })); ground.receiveShadow = true; root.add(ground);
  const skirt = mesh(new THREE.BoxGeometry(W, .6, Dd), mat('#b8935f', { roughness: .95 }), [0, -.31, 0]); root.add(skirt);
  // خامة الطين النجدي
  const mudT = noiseTexture('#c99b69', '#ad8052', 3200, 256, 256, 4); mudT.repeat.set(1.5, 1.5);
  const mud = mat('#ffffff', { map: mudT, roughness: .95, clearcoat: 0, sheen: .1, envMapIntensity: .5 }), mud2 = mat('#e2c8a8', { map: mudT, roughness: .95, clearcoat: 0, sheen: .1, envMapIntensity: .5 }), dark = mat('#3d2a1c', { roughness: .9 });
  // مبانٍ: صندوق + شرفات مثلّثة (نجدية) + فتحات
  const merlon = (() => { const g = new THREE.ConeGeometry(.09, .16, 4, 1); g.rotateY(Math.PI / 4); return g; })(), boxG = new THREE.BoxGeometry(1, 1, 1);
  function building(L, Lm, Ld, x, z, w, h, d, ry = 0, y0) { w *= 1.2; h *= 1.25; d *= 1.2; const y = y0 ?? H(x, z) - .05; L.push([boxG, M4(x, y + h / 2, z, ry, w, h, d)]);
    const ca = Math.cos(ry), sa = Math.sin(ry);
    for (const [ex, ez, len, rr] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, Math.PI / 2]]) { const n = Math.max(2, Math.round(len / .2)); for (let k = 0; k < n; k++) { const t = (k + .5) / n - .5, lx = ex + (rr ? 0 : t * len), lz = ez + (rr ? t * len : 0); Lm.push([merlon, M4(x + lx * ca + lz * sa, y + h + .07, z - lx * sa + lz * ca, ry)]); } }
    const nW = Math.max(1, Math.round(w / .45)); for (let k = 0; k < nW; k++) { const lx = ((k + .5) / nW - .5) * w * .8, lz = d / 2 + .005; Ld.push([boxG, M4(x + lx * ca + lz * sa, y + h * .72, z - lx * sa + lz * ca, ry, .07, .1, .02)]); }
    if (w > .9) { const lz = d / 2 + .005; Ld.push([boxG, M4(x + lz * sa, y + .22, z + lz * ca, ry, .22, .42, .02)]); } }
  function tower(L, Lm, Ld, x, z, r, h, y0) { const y = y0 ?? H(x, z) - .05; const prof = [V(0, 0, 0), V(r * 1.12, 0, 0), V(r * .96, h * .5, 0), V(r * .86, h, 0), V(r * .92, h + .02, 0), V(r * .92, h + .12, 0), V(0, h + .12, 0)].map(v => new THREE.Vector2(v.x, v.y));
    L.push([new THREE.LatheGeometry(prof, 28), M4(x, y, z)]); const n = Math.round(r * 2 * Math.PI / .22); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; Lm.push([merlon, M4(x + Math.cos(a) * r * .88, y + h + .2, z + Math.sin(a) * r * .88, -a)]); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .3; Ld.push([boxG, M4(x + Math.cos(a) * r * .9, y + h * (.55 + (k % 2) * .2), z + Math.sin(a) * r * .9, -a + Math.PI / 2, .14, .08, .03)]); } }
  function wall(L, Lm, Ld, pts, h = .75, t = .28) { for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
      const steps = Math.max(1, Math.ceil(len / 1.2)); for (let s = 0; s < steps; s++) { const a = s / steps, b = (s + 1) / steps, xa = lerp(x0, x1, a), za = lerp(z0, z1, a), xb = lerp(x0, x1, b), zb = lerp(z0, z1, b), xm = (xa + xb) / 2, zm = (za + zb) / 2, y = Math.min(H(xa, za), H(xb, zb), H(xm, zm)) - .06;
        L.push([boxG, M4(xm, y + h / 2, zm, ry, len / steps + .02, h, t)]); const n = Math.max(1, Math.round(len / steps / .2)); for (let k = 0; k < n; k++) { const tt = (k + .5) / n; Lm.push([merlon, M4(lerp(xa, xb, tt), y + h + .07, lerp(za, zb, tt), ry)]); if (k % 3 === 1) Ld.push([boxG, M4(lerp(xa, xb, tt) - Math.sin(ry) * t * .51, y + h * .62, lerp(za, zb, tt) - Math.cos(ry) * t * .51, ry, .06, .1, .02)]); } } } }
  const group = (fill) => { const L = [], Lm = [], Ld = []; fill(L, Lm, Ld); const g = new THREE.Group(); const a = new THREE.Mesh(mergeUV(L), mud); a.castShadow = a.receiveShadow = true; g.add(a); if (Lm.length) g.add(new THREE.Mesh(mergeUV(Lm), mud2)); if (Ld.length) g.add(new THREE.Mesh(mergeUV(Ld), dark)); root.add(g); return g; };
  // غصيبة: البرج الكبير والمجمّع الأعلى والسور الطويل
  const ghus = group((L, Lm, Ld) => { tower(L, Lm, Ld, X(30.5), Z(56), 1.05, 1.7); tower(L, Lm, Ld, X(28.5), Z(33), .38, 2.6); tower(L, Lm, Ld, X(25), Z(10), .5, 1.2);
    building(L, Lm, Ld, X(30), Z(18), 1.4, 1.0, 1.0, .1); building(L, Lm, Ld, X(33.5), Z(30), 1.2, .9, 1.0, -.05); building(L, Lm, Ld, X(25), Z(4), 1.0, .9, .8, .1);
    wall(L, Lm, Ld, [[X(30.5), Z(50)], [X(27.5), Z(34)], [X(24), Z(10)]], .8, .3); });
  const longWall = group((L, Lm, Ld) => { wall(L, Lm, Ld, [[X(34), Z(53)], [X(53), Z(26)], [X(66), Z(8)], [X(73), Z(-3)]], .95, .42); });
  const village = group((L, Lm, Ld) => { const H0 = [[42, 21, 1.0, .7, .9, .05], [50, 10, 1.0, .8, .9, -.1], [59, 2, 1.1, .7, .8, .05], [36, 13, .9, .8, .8, 0], [40, 6, 1.2, .8, 1, .1], [48, 4, 1.1, .7, .9, -.05], [55, 4, 1.2, .8, .9, .05], [60, 8, 1.0, .7, .9, 0], [46, 14, 1.3, .8, 1.0, -.1], [52, 16, 1.0, .7, .8, .1], [39, 20, 1.0, .75, .9, 0], [44, 27, 1.1, .8, .9, .08], [36, 7, .9, .7, .8, .05], [57, 14, .9, .6, .8, 0], [33, 18, .9, .7, .8, .1]];
    for (const [x, y, w, h, d, r] of H0) building(L, Lm, Ld, X(x), Z(y), w, h, d, r); });
  // الطرفية: سور منحنٍ وأبراج ومبانٍ متلاصقة
  const turaif = group((L, Lm, Ld) => { wall(L, Lm, Ld, [[X(100), Z(14)], [X(89), Z(21)], [X(77), Z(31)], [X(66), Z(40)], [X(62), Z(52)], [X(60.5), Z(66)], [X(61), Z(82)], [X(64), Z(99)]], .9, .34);
    tower(L, Lm, Ld, X(66), Z(40), .55, 1.25); tower(L, Lm, Ld, X(95.5), Z(60), .55, 1.25); building(L, Lm, Ld, X(88), Z(23), .55, 1.6, .55, -.5); building(L, Lm, Ld, X(62.5), Z(59), .5, 1.3, .5, 0);
    const B = [[74, 36, 1.2, .8, .9, -.05], [83, 28, 1.1, .9, .9, -.05], [95, 21, 1.2, .9, 1.0, -.1], [99, 45, 1.2, .9, 1.0, 0], [86, 66, 1.3, 1.1, 1.0, 0], [76, 98, 1.2, .8, .9, 0], [65, 76, .9, .8, .9, 0], [76, 45, 1.6, .9, 1.1, -.05], [87, 38, 1.5, .9, 1.0, 0], [97, 32, 1.3, .9, 1.0, -.1], [80, 58, 1.6, 1.0, 1.2, 0], [92, 55, 1.4, .9, 1.0, .05], [70, 70, 1.3, .8, 1.0, 0], [80, 75, 1.5, .9, 1.1, .05], [92, 78, 1.4, .95, 1.1, 0], [72, 88, 1.3, .8, 1.0, -.05], [86, 90, 1.5, .9, 1.0, 0], [98, 88, 1.0, .8, 1.0, 0], [69, 53, 1.0, .9, .9, 0]];
    for (const [x, y, w, h, d, r] of B) building(L, Lm, Ld, X(x), Z(y), w, h, d, r); });
  // نخيل الوادي (مثيلات لأداء أفضل)
  const palmT = new THREE.CylinderGeometry(.035, .06, 1, 7, 4); palmT.translate(0, .5, 0);
  const frs = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, f = new THREE.SphereGeometry(1, 10, 6); const p = f.attributes.position, v = new THREE.Vector3(); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.x = (v.x + 1) * .27; v.y = v.y * .02 - v.x * v.x * .9; v.z *= .07 * (1 - v.x * 1.2); p.setXYZ(k, v.x, v.y, v.z); } f.computeVertexNormals(); f.rotateZ(.35); f.rotateY(a); f.translate(0, 1, 0); frs.push(f); }
  const frond = (() => { const gs = frs.map(f => [f]); return mergeUV(gs); })();
  const spots = []; const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 46; i++) { const top = i < 20; const cx = top ? 1 + rnd() * 20 : 1 + rnd() * 22, cy = top ? 1 + rnd() * 17 : 64 + rnd() * 33; if (!top && cx > bankC(cy) - 2.5) continue; spots.push([X(cx), Z(cy), .75 + rnd() * .45, rnd() * 6]); }
  const pTrunk = new THREE.InstancedMesh(palmT, mat('#7a5a3a', { roughness: .9 }), spots.length), pLeaf = new THREE.InstancedMesh(frond, mat('#3f7f2e', { roughness: .8, side: THREE.DoubleSide }), spots.length);
  spots.forEach(([x, z, s, r], i) => { const m4 = M4(x, H(x, z) - .03, z, r, s, s, s); pTrunk.setMatrixAt(i, m4); pLeaf.setMatrixAt(i, m4); });
  pTrunk.castShadow = pLeaf.castShadow = true; const palms = new THREE.Group(); palms.add(pTrunk, pLeaf); root.add(palms);
  // شجيرات في الشعيب
  const sh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09, 0), mat('#4f9a3a', { roughness: .8 }), 40); let si = 0; for (let i = 0; i < 80 && si < 40; i++) { const cx = 36 + rnd() * 62, cy = 2 + rnd() * 90; const x = X(cx), z = Z(cy); if (shaib(x, z) < .35) continue; sh.setMatrixAt(si++, M4(x, H(x, z), z, rnd() * 3, 1 + rnd(), .6, 1 + rnd())); } sh.count = si; root.add(sh);
  // مسار الوادي (العوجا) وقافلة القادمين
  const wpts = []; for (let i = 0; i <= 30; i++) { const z = lerp(-8.2, 8.2, i / 30); const b = bank(z); wpts.push(V(b - 1.1, H(b - 1.1, z) + .06, z)); }
  const wc = new THREE.CatmullRomCurve3(wpts); const wTube = new THREE.Mesh(new THREE.TubeGeometry(wc, 120, .07, 8), new THREE.MeshStandardMaterial({ color: '#4fb6ff', emissive: '#2a8ee0', emissiveIntensity: .9, transparent: true, opacity: .85 })); wTube.visible = false; root.add(wTube);
  const wadiProxy = new THREE.Mesh(new THREE.TubeGeometry(wc, 60, .9, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); root.add(wadiProxy);
  const shaibPts = []; for (let i = 0; i <= 16; i++) { const cx = lerp(42, 98, i / 16), cy = 78 - (cx - 40) * 1.05, x = X(cx), z = Z(cy); shaibPts.push(V(x, H(x, z) + .05, z)); }
  const shaibProxy = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shaibPts), 60, .6, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); root.add(shaibProxy);
  const camels = []; const cp = (cx, cy) => V(X(cx), H(X(cx), Z(cy)) + .02, Z(cy)); const carPath = new THREE.CatmullRomCurve3([...wpts.slice(21).reverse().map(v => v.clone().setY(v.y - .04)), cp(28, 66), cp(38, 66), cp(46, 62), cp(54, 57)]);
  for (let i = 0; i < 3; i++) { const r = rider('🐪', .55); r.visible = false; root.add(r); camels.push(r); }
  // إضاءة الوقت
  const sun = new THREE.DirectionalLight('#fff2d8', 0); sun.position.set(-6, 8, 4); root.add(sun);
  let caravan = false, ct = 0, flowOn = false;
  const parts = [
    { id: 'wadi', name: 'وادي حنيفة', info: 'من أهم الأودية في وسط شبه الجزيرة العربية، ومن أسمائه القديمة (وادي العِرض)، ظهرت على جوانبه بلدات ومدن مثل الدرعية والرياض ومنفوحة والعيينة وعرقة، وسُمّي نسبةً لبني حنيفة الذين استقروا على جوانبه.', objs: [wadiProxy], at: anchor(root, [X(13), .9, Z(52)]) },
    { id: 'ghus', name: 'غُصَيْبَة', info: 'أحد الموضعين (المليبيد وغصيبة) اللذين أعطاهما ابن دِرْع لمانع المريدي، فأسس عليهما بلدة الدرعية عام 850هـ.', objs: [ghus], at: anchor(root, [X(30.5), 2.4, Z(56)]) },
    { id: 'turaif', name: 'الطرفية', info: 'من أحياء الدرعية كما يظهر في الرسم التخيلي لجانب من الدرعية في عهد الإمام محمد بن سعود؛ وتحيط بها الأسوار وأبراج الحماية.', objs: [turaif], at: anchor(root, [X(82), 1.9, Z(66)]) },
    { id: 'shaib', name: 'شعيب قليقل', info: 'شِعبٌ يظهر في الرسم التخيلي للدرعية بين الطرفية وبقية البلدة.', objs: [shaibProxy], at: anchor(root, [X(76), .9, Z(22)]) },
    { id: 'wall', name: 'الأسوار وأبراج الحماية', info: 'اشتهرت الدولة السعودية بالعمران، ومن مظاهره: بناء الأسوار وأبراج الحماية.', objs: [longWall], at: anchor(root, [X(55), 1.7, Z(22)]) },
    { id: 'homes', name: 'بيوت البلدة', info: 'أصبحت الدرعية مقصدًا للبادية والحاضرة بسبب علاقتها الجيدة بالجميع؛ وهو ما أدى إلى اتساع مجتمعها الذي أسهم في قيام الدولة. (بناء البيوت من الطين: إثراء)', objs: [village], at: anchor(root, [X(47), 1.6, Z(10)]) },
  ];
  const steps = [
    { t: 'عام ٨٥٠هـ', d: 'أسس مانع المريدي بلدة احتوت على منطقتي المليبيد وغصيبة على وادي حنيفة، وأسماها (الدرعية).', on: () => { api.select('ghus'); caravan = false; } },
    { t: 'عام ١١٣٩هـ (١٧٢٧م)', d: 'أسس الإمام محمد بن سعود الدولة السعودية الأولى عندما تولى إمارة الدرعية التي أصبحت عاصمتها.', on: () => { api.select('turaif'); caravan = false; } },
    { t: 'الجهود الاقتصادية', d: 'وثّق الإمام محمد بن سعود العلاقة بالبادية والحاضرة، وأمّن طرق التجارة والحج، وأصبحت الحركة التجارية ميسّرة.', on: () => { caravan = true; ct = 0; api.select(null); } },
    { t: 'الجهود الاجتماعية', d: 'أصبحت الدرعية مقصدًا للبادية والحاضرة بسبب علاقتها الجيدة بالجميع؛ وهو ما أدى إلى اتساع مجتمعها.', on: () => { caravan = true; api.select('homes'); } },
  ];
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => steps[i].on() },
      { type: 'button', label: 'العوجا: تتبّع تعرّج الوادي', toggle: true, on: v => { flowOn = v; wTube.visible = v; if (v) api.toast('العوجا: هي الدرعية التي تقع على امتداد وادي حنيفة بطبيعته المتعرِّجة.'); } },
      { type: 'seg', label: 'الإضاءة (إثراء)', options: ['نهار', 'غروب'], value: 0, on: k => { sun.intensity = k ? 1.6 : 0; sun.color.set(k ? '#ffb070' : '#fff2d8'); ground.material.color.set(k ? '#ffd9b0' : '#ffffff'); } },
    ],
    quiz: [
      { q: 'المس الوادي الذي تقع الدرعية على امتداده.', a: 'wadi' },
      { q: 'المس الموضع الذي أشار إليه الرسم باسم «غصيبة».', a: 'ghus' },
      { q: 'المس الحي المسوَّر الذي سمّاه الرسم «الطرفية».', a: 'turaif' },
      { q: 'المس «شعيب قليقل».', a: 'shaib' },
      { q: 'المس مظهرًا من مظاهر العمران: الأسوار.', a: 'wall' },
    ],
    inpage: { pos: [0, 8.5, 8.5], target: [0, 0, .3] }, cam: { pos: [-2, 9, 11], target: [0, .3, 0] }, fit: .52, fitPop: innerWidth < 700 ? 1.05 : .78,
    update(dt, t) {
      if (caravan) { ct += dt; camels.forEach((c, i) => { c.visible = true; placeOn(c, carPath, ((ct * .045 + i * .04) % 1), 0); }); } else camels.forEach(c => c.visible = false);
      if (flowOn) wTube.material.emissiveIntensity = .6 + Math.sin(t * 4) * .35;
    }
  };
}

/* ═════════ ص ٤٤: امتداد الدولة السعودية الأولى (الخرائط الثلاث) ═════════ */
function ext1Model(api) {
  const root = new THREE.Group(), cover = [157, 747, 513, 1018], F = frame(cover, 10), { W, D } = F;
  const relief = .14;
  root.add(board({ W, D, map: tex('ext1_base.webp'), h: 'ext1_h.webp', relief, seg: [180, 136], rim: '#3f7a4f' }));
  const gT = tex('ext1_green.webp');
  const st = [1, 2, 3].map(n => { const p = plateau({ W, D, map: gT, alpha: tex(`ext1_s${n}.webp`, false), dispFile: `ext1_d${n}.webp`, h: .001, y: relief + .004, seg: [180, 136], pick: `ext1_s${n}.webp` }); p.visible = false; root.add(p); return p; });
  let cur = 2, H = .55; const target = [0, 0, 0];
  const show = k => { cur = k; st.forEach((p, i) => { p.visible = i === k; }); target.fill(0); target[k] = H; st[k].scale.y = .001; };
  show(2);
  // الإحداثيات من الخريطة (٣) في الكتاب — عن خريطة الدرس التفاعلي
  const mx = (cx, cy) => [15 + .37 * cx, 62 + .25 * cy];
  const PIN = (id, name, info, cx, cy, col = '#1d5e3a', h = .45) => { const p = pin(col, h, .08); p.position.copy(F.P(...mx(cx, cy), relief)); root.add(p); p.userData.cc = [cx, cy]; return { id, name, info, objs: [p], at: anchor(p, [0, h + .25, 0]), p }; };
  const pd = PIN('diriyah', 'الدرعية', 'عاصمة الدولة السعودية الأولى ومركزها، ومنها قاد الإمام محمد بن سعود حملات التوحيد.', 39.5, 33, '#c8332f', .5);
  const parts = [
    { id: 's1', name: 'امتداد الدولة في عهد الإمام محمد بن سعود', info: 'قاد الإمام محمد بن سعود عددًا من حملات التوحيد منطلقًا من الدرعية، وتمكن من ضم العُيَيْنة ومَنْفُوحة وحُرَيْملاء وعِرْقة.', objs: [st[0]], at: anchor(root, F.P(...mx(39, 30), .9).toArray()), hidden: () => cur !== 0 },
    { id: 's2', name: 'امتداد الدولة في عهد الإمام عبدالعزيز بن محمد', info: 'تمكن الإمام عبدالعزيز بن محمد من ضم الرياض عام 1187هـ، ثم الوشم، والخرج، والقصيم، وسدير، والأحساء، وعسير، ونجران، وجازان، ثم بسط نفوذ الدولة على جهات عُمان، والبحرين، وقطر، وساحل الخليج العربي.', objs: [st[1]], at: anchor(root, F.P(...mx(33, 50), .9).toArray()), hidden: () => cur !== 1 },
    { id: 's3', name: 'امتداد الدولة في عهد الإمام سعود بن عبدالعزيز', info: 'عُرف عهد الإمام سعود بن عبدالعزيز بالفترة الذهبية للدولة السعودية الأولى وذروة قوتها؛ فقد وصلت إلى أقصى نطاق لها، إذ امتدت إلى حدود العراق والشام واليمن وجهات في ساحل الخليج العربي.', objs: [st[2]], at: anchor(root, F.P(...mx(30, 50), .9).toArray()), hidden: () => cur !== 2 },
    pd,
    PIN('najd', 'نجد', 'امتدت وحدة الدولة السعودية الأولى لتشمل وسط شبه الجزيرة العربية من بلدان نجد وما حولها.', 37, 41),
    PIN('ahsa', 'الأحساء', 'من البلدان التي ضمها الإمام عبدالعزيز بن محمد إلى الدولة السعودية الأولى.', 55, 33),
    PIN('hijaz', 'الحجاز', 'من المناطق التي امتدت إليها وحدة الدولة السعودية الأولى؛ وأعاد الإمام سعود بن عبدالعزيز الأمن والاستقرار في مكة المكرمة والمدينة المنورة، وقدم للحجاج الخدمة والمساندة.', 20, 40),
    PIN('asir', 'عسير', 'من البلدان التي ضمها الإمام عبدالعزيز بن محمد إلى الدولة السعودية الأولى.', 30, 63),
    PIN('gulf', 'الخليج العربي', 'بسط الإمام عبدالعزيز بن محمد نفوذ الدولة على جهات عُمان، والبحرين، وقطر، وساحل الخليج العربي.', 66, 26, '#1f6f9a', .3),
  ];
  const steps = [
    { t: '١ — عهد الإمام محمد بن سعود', d: parts[0].info, k: 0 }, { t: '٢ — عهد الإمام عبدالعزيز بن محمد', d: parts[1].info, k: 1 }, { t: '٣ — عهد الإمام سعود بن عبدالعزيز', d: parts[2].info, k: 2 },
  ];
  let auto = true, at = 0;
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => { auto = false; show(i); api.select(['s1', 's2', 's3'][i]); } },
      { type: 'slider', label: 'ارتفاع الامتداد', min: 0, max: 1, step: .05, value: .55, fmt: v => Math.round(v * 100) + '٪', on: v => { H = Math.max(.001, v); target[cur] = H; } },
      { type: 'button', label: 'قارن الخرائط الثلاث تلقائيًّا', toggle: true, on: v => { auto = v; at = 0; } },
    ],
    legend: [['#6abf4b', 'امتداد الدولة السعودية الأولى'], ['#c8332f', 'الدرعية (العاصمة)']],
    quiz: [
      { q: 'المس عاصمة الدولة السعودية الأولى.', a: 'diriyah' },
      { q: 'المس الأحساء.', a: 'ahsa' },
      { q: 'المس امتداد الدولة في عهد الإمام سعود بن عبدالعزيز (أقصى نطاق).', a: 's3' },
      { q: 'المس الحجاز.', a: 'hijaz' },
      { q: 'المس نجد.', a: 'najd' },
    ],
    inpage: { pos: [0, 10, 2.4], target: [0, 0, 0] }, cam: { pos: [-1, 7.5, 7.5], target: [0, 0, 0] }, fit: .45, fitPop: innerWidth < 700 ? 1.05 : .88,
    update(dt, t) {
      if (auto) { at += dt; const k = Math.floor(at / 3.2) % 3; if (k !== cur) show(k); }
      st.forEach((p, i) => { if (!p.visible) return; p.scale.y = Math.max(.001, lerp(p.scale.y, target[i] || .001, Math.min(1, dt * 3))); });
      const P0 = st[cur], smp = P0.userData.sample; parts.forEach(o => { if (!o.p) return; const q = o.p.position, inn = smp && smp(q.x / W + .5, q.z / D + .5); q.y = relief + (inn ? P0.scale.y * .97 : 0); });
    }
  };
}

/* ═════════ ص ٤٨: حصار الدرعية وبعض معاركها ═════════ */
function siegeModel(api) {
  const root = new THREE.Group(), cover = [166, 556, 847, 1021], F = frame(cover, 12), { W, D } = F;
  let relief = .45;
  const b = board({ W, D, map: tex('siege_map.webp'), h: 'siege_h.webp', relief, seg: [200, 136], bump: 3, rim: '#6a8a5a' }); root.add(b);
  const ov = (file, color) => { const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .5, alphaMap: tex(file, false), alphaTest: .35, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const o = new THREE.Mesh(b.userData.top.geometry, m); o.scale.y = relief; o.position.y = .025; maskPick(o, file); root.add(o); return o; };
  const red = ov('siege_red.webp', '#e8336b'), grn = ov('siege_grn.webp', '#22a447');
  const mx = (cx, cy) => [16 + .69 * cx, 46 + .39 * cy];
  const PIN = (id, name, info, cx, cy, col, h = .55) => { const p = pin(col, h, .1); p.position.copy(F.P(...mx(cx, cy), relief)); root.add(p); return { id, name, info, objs: [p], at: anchor(p, [0, h + .3, 0]) }; };
  const parts = [
    { id: 'sa', name: 'قوات الدولة السعودية', info: 'قاتلت القوات السعودية بشجاعة في الدفاع عن الدرعية خلال حصارها ستة أشهر عام 1233هـ بقيادة الإمام عبدالله بن سعود.', objs: [grn], at: anchor(root, F.P(...mx(44, 60), relief + .5).toArray()) },
    { id: 'ot', name: 'قوات الدولة العثمانية المعتدية', info: 'هاجمت الدرعية عام 1233هـ بقيادة إبراهيم باشا: 7,472 مقاتلًا ومدافع وتموين، وحاصرتها ستة أشهر.', objs: [red], at: anchor(root, F.P(...mx(30, 30), relief + .5).toArray()) },
    PIN('ibrahim', 'معسكر إبراهيم باشا', 'معسكر قائد القوات العثمانية المعتدية التي حاصرت الدرعية عام 1233هـ.', 59, 20, '#b01e4a'),
    PIN('ozun', 'معسكر أوزون علي', 'معسكر قوات أوزون علي المعتدية (من الفرسان: فرسان أوزون علي 400 مقاتل).', 26, 72, '#b01e4a'),
    PIN('ghiyadi', 'قصر الغياضي', 'من المواضع التي تظهر على خريطة حصار الدرعية في الكتاب، ومن أمثلة قصور الحكم في الدولة السعودية.', 47, 29, '#7a4a22'),
    PIN('nazira', 'ناظرة', 'من مواقع الحصار على خريطة الكتاب.', 56, 50, '#7a4a22'),
    PIN('ghus', 'غصيبة', 'من مواقع الحصار على خريطة الكتاب، وهي أحد الموضعين اللذين أُسست عليهما الدرعية.', 59, 58, '#7a4a22'),
    PIN('samhan', 'سمحان', 'من مواقع الحصار على خريطة الكتاب.', 75, 71, '#7a4a22'),
  ];
  let mode = 0, pulse = true;
  const apply = () => { red.visible = mode !== 1; grn.visible = mode !== 2; };
  const steps = [
    { t: 'الحصار', d: 'حاصرت القوات العثمانية المعتدية الدرعية ستة أشهر عام 1233هـ.', m: 2, s: 'ot' },
    { t: 'الدفاع', d: 'قاتلت القوات السعودية بشجاعة.', m: 1, s: 'sa' },
    { t: 'حقن الدماء', d: 'اشترط الإمام عبدالله مقابل الاستسلام حقنًا للدماء ألّا يتعرض إبراهيم باشا للأهالي وممتلكاتهم، فوافق.', m: 0, s: null },
    { t: 'خيانة العهد', d: 'خان إبراهيم باشا العهد، وهذا يتنافى مع المبادئ الإسلامية وأخلاقيات الحروب؛ فقتل أهالي الدرعية وجوّعهم وحرق مزارعهم، وأصبحت الدرعية خرابًا ودمارًا.', m: 2, s: 'ibrahim' },
  ];
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => { mode = steps[i].m; apply(); if (steps[i].s) api.select(steps[i].s); else api.select(null); } },
      { type: 'seg', label: 'القوات', options: ['الكل', 'السعودية', 'العثمانية'], value: 0, on: k => { mode = k; apply(); } },
      { type: 'slider', label: 'تضخيم التضاريس', min: 0, max: 1.2, step: .05, value: .45, fmt: v => Math.round(v / .45 * 100) + '٪', on: v => { relief = v; for (const o of [b.userData.top, red, grn]) o.scale.y = Math.max(.001, v); } },
      { type: 'button', label: 'نبض الهجمات', toggle: true, on: v => { pulse = !v; } },
    ],
    legend: [['#22a447', 'قوات الدولة السعودية'], ['#e8336b', 'قوات الدولة العثمانية المعتدية'], ['#9aa58a', 'الارتفاعات مشتقة من ألوان الخريطة (إثراء)']],
    quiz: [
      { q: 'المس معسكر قائد القوات العثمانية المعتدية.', a: 'ibrahim' },
      { q: 'المس أسهم قوات الدولة السعودية.', a: 'sa' },
      { q: 'المس أسهم القوات العثمانية المعتدية.', a: 'ot' },
      { q: 'المس «سمحان».', a: 'samhan' },
      { q: 'المس «غصيبة».', a: 'ghus' },
    ],
    inpage: { pos: [0, 10, 2.4], target: [0, 0, 0] }, cam: { pos: [-1, 8.5, 8], target: [0, 0, 0] }, fit: .47, fitPop: innerWidth < 700 ? 1.05 : .8,
    update(dt, t) { const hf = b.userData.top.geometry.userData.h; if (hf) parts.forEach(o => { const q = o.objs[0]; if (q.isGroup) q.position.y = relief * hf(q.position.x / W + .5, q.position.z / D + .5) + .01; });
      const k = pulse ? .5 + Math.sin(t * 3.2) * .45 : .5; red.material.emissiveIntensity = k; grn.material.emissiveIntensity = pulse ? .5 + Math.sin(t * 3.2 + Math.PI) * .45 : .5; }
  };
}

/* ═════════ ص ٦٣: امتداد الدولة السعودية الثانية في عهد الإمام فيصل بن تركي ═════════ */
function ext2Model(api) {
  const root = new THREE.Group(), cover = [122, 152, 845, 672], F = frame(cover, 11), { W, D } = F;
  const relief = .14;
  root.add(board({ W, D, map: tex('ext2_base.webp'), h: 'ext2_h.webp', relief, seg: [200, 150], rim: '#2f5f7a' }));
  const pl = plateau({ W, D, map: tex('ext2_green.webp'), alpha: tex('ext2_s.webp', false), dispFile: 'ext2_d.webp', h: .001, y: relief + .004, seg: [200, 150], pick: 'ext2_s.webp' }); root.add(pl);
  let H = .6, on = true;
  const mx = (cx, cy) => [12 + .73 * cx, 12 + .44 * cy];
  const PIN = (id, name, info, cx, cy, col = '#2f5f7a', h = .45) => { const p = pin(col, h, .09); p.position.copy(F.P(...mx(cx, cy), relief)); root.add(p); return { id, name, info, objs: [p], at: anchor(p, [0, h + .25, 0]), p }; };
  const pins = [
    PIN('ahsa', 'الأحساء', 'خرج إليها الإمام فيصل بن تركي للإعداد لمواجهة الحملة العثمانية المعتدية بقيادة إسماعيل آغا عام 1250هـ.', 54, 37, '#c8332f', .55),
    PIN('najd', 'نجد', 'من المناطق التي يشملها امتداد الدولة السعودية الثانية في عهد الإمام فيصل بن تركي كما في خريطة الكتاب.', 41, 47),
    PIN('dahna', 'الدهناء', 'من المواضع التي تظهر ضمن امتداد الدولة السعودية الثانية في خريطة الكتاب.', 45, 30),
    PIN('dawasir', 'وادي الدواسر', 'من المواضع التي تظهر ضمن امتداد الدولة السعودية الثانية في خريطة الكتاب.', 46, 64),
    PIN('rub', 'الربع الخالي', 'من المواضع التي تظهر ضمن امتداد الدولة السعودية الثانية في خريطة الكتاب.', 62, 58),
    PIN('gulf', 'الخليج العربي', 'بسط الإمام فيصل بن تركي نفوذ الدولة السعودية الثانية على أجزاء من شبه الجزيرة العربية وسواحل الخليج العربي.', 66, 25, '#1f6f9a', .3),
  ];
  const parts = [{ id: 'ext', name: 'امتداد الدولة السعودية الثانية', info: 'نجح الإمام فيصل بن تركي في تقوية الدولة السعودية الثانية، وبسط نفوذها على أجزاء من شبه الجزيرة العربية وسواحل الخليج العربي، واستمر في الحكم حتى توفي عام 1282هـ.', objs: [pl], at: anchor(root, F.P(...mx(36, 40), .95).toArray()), hidden: () => !on }, ...pins];
  const steps = [
    { t: 'عام ١٢٥٠هـ', d: 'عادت الحملات العثمانية المعتدية إلى الرياض بقيادة إسماعيل آغا، وخرج الإمام فيصل إلى الأحساء للإعداد لمواجهتها.', h: .15, s: 'ahsa' },
    { t: 'عام ١٢٥٣هـ: معركة الحلوة', d: 'من أبرز المعارك ضد القوات المعتدية بقيادة إسماعيل آغا، ويسميها الأهالي معركة الروم لكثرة من قُتل فيها من القوات المعتدية.', h: .25, s: null },
    { t: 'الأسر والعودة', d: 'أُسر الإمام فيصل بعد أن استسلم حقنًا لدماء المواطنين ونُقل إلى مصر، ثم تخلّص من الأسر بشجاعته ودهائه وعاد إلى الرياض.', h: .3, s: null },
    { t: 'بسط النفوذ', d: 'نجح الإمام فيصل في تقوية الدولة السعودية الثانية، وبسط نفوذها على أجزاء من شبه الجزيرة العربية وسواحل الخليج العربي.', h: .7, s: 'ext' },
  ];
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => { on = true; H = steps[i].h; api.select(steps[i].s); } },
      { type: 'button', label: 'أخفِ الامتداد / أظهره', toggle: true, on: v => { on = !v; } },
      { type: 'slider', label: 'ارتفاع الامتداد', min: 0, max: 1, step: .05, value: .6, fmt: v => Math.round(v * 100) + '٪', on: v => { H = v; on = true; } },
    ],
    legend: [['#6abf4b', 'امتداد الدولة السعودية الثانية في عهد الإمام فيصل بن تركي']],
    quiz: [
      { q: 'المس المنطقة التي خرج إليها الإمام فيصل للإعداد لمواجهة الحملة العثمانية.', a: 'ahsa' },
      { q: 'المس امتداد الدولة السعودية الثانية في عهد الإمام فيصل بن تركي.', a: 'ext' },
      { q: 'المس الخليج العربي.', a: 'gulf' },
      { q: 'المس الربع الخالي.', a: 'rub' },
    ],
    inpage: { pos: [0, 10, 2.2], target: [0, 0, 0] }, cam: { pos: [-1, 8, 8], target: [0, 0, 0] }, fit: .45, fitPop: innerWidth < 700 ? 1.05 : .8,
    update(dt, t) { const tg = on ? Math.max(.001, H) : .001; pl.scale.y = Math.max(.001, lerp(pl.scale.y, tg, Math.min(1, dt * 3))); pl.visible = pl.scale.y > .01 || on;
      const smp = pl.userData.sample; pins.forEach(o => { const q = o.p.position, inn = smp && smp(q.x / W + .5, q.z / D + .5); q.y = relief + (inn && pl.visible ? pl.scale.y * .97 : 0); }); }
  };
}

/* ═════════ ص ٧٨: الحملة الثانية لاسترداد الرياض ١٣١٩هـ ═════════ */
function masmak(s = 1) {
  const g = new THREE.Group(); const T = noiseTexture('#c9a27a', '#a77f58', 1800, 128, 128, 3);
  const m = mat('#cfa77d', { map: T, roughness: .95, clearcoat: 0 }), d = mat('#4a3020', { roughness: .9 });
  g.add(mesh(new THREE.BoxGeometry(1.6, .9, 1.4), m, [0, .45, 0]));
  for (const [x, z] of [[-.8, -.7], [.8, -.7], [-.8, .7], [.8, .7]]) { g.add(mesh(new THREE.LatheGeometry([[0, 0], [.26, 0], [.21, 1.15], [.24, 1.18], [.24, 1.26], [0, 1.26]].map(p => new THREE.Vector2(...p)), 20), m, [x, 0, z])); }
  g.add(mesh(new THREE.LatheGeometry([[0, 0], [.32, 0], [.22, 1.9], [.26, 1.93], [.26, 2.02], [0, 2.02]].map(p => new THREE.Vector2(...p)), 20), m, [.35, 0, -.2]));
  const mer = new THREE.ConeGeometry(.06, .12, 4); for (let i = 0; i < 14; i++) { const t = i / 13; g.add(mesh(mer, m, [-.7 + t * 1.4, .96, .7])); g.add(mesh(mer, m, [-.7 + t * 1.4, .96, -.7])); }
  g.add(mesh(new THREE.BoxGeometry(.32, .5, .04), mat('#6a4428', { roughness: .8 }), [0, .25, .71]));
  for (const x of [-.5, .5]) for (const y of [.55, .75]) g.add(mesh(new THREE.BoxGeometry(.08, .1, .03), d, [x, y, .71]));
  g.scale.setScalar(s); return g;
}
function riyadh2Model(api) {
  const root = new THREE.Group(), cover = [372, 364, 647, 787], F = frame(cover, 6.5), { W, D } = F;
  const relief = .12;
  root.add(board({ W, D, map: tex('riyadh_map.webp'), h: 'riyadh_h.webp', relief, seg: [140, 216], rim: '#2f8a7a' }));
  const c78 = (cx, cy) => [37 + .28 * cx, 30 + .37 * cy];
  const WP = [[44, 11], [43.5, 18.5], [46, 24], [50.5, 31.5], [54.5, 37], [54, 41], [53.5, 44], [52, 46.5], [57, 46], [60.5, 45], [59, 49.5], [61, 54], [63.5, 57.5], [68, 60], [74, 63.5], [75.5, 66], [72, 68], [70.5, 71], [71.5, 76], [71.5, 80.5], [68.5, 86], [66.5, 93.5], [75, 90], [84.5, 77.5], [78, 79.5], [73, 81], [60, 82.5], [50, 83], [46, 80], [41, 77], [36, 79], [31.5, 81], [26.5, 78], [21, 74.5]];
  const pts = WP.map(p => F.P(...c78(...p), relief + .04));
  const rt = route(pts, .035, '#1f9d48'); root.add(rt);
  const curveL = rt.userData.curve; const L = curveL.getLength();
  // نِسَب الخطوات على المسار (حسب نقاط الطريق)
  const lenTo = k => { const c2 = new THREE.CatmullRomCurve3(pts.slice(0, k + 1), false, 'centripetal', .5); return c2.getLength() / L; };
  const at = [7, 12, 15, 19, 25, 29, 32, 33, 33].map(lenTo);
  const rd = rider('🐪', .3); root.add(rd);
  const c78s = (cx, cy) => [37 + .28 * cx, 30 + .38 * cy];
  const PIN = (id, name, info, cx, cy, col = '#0f6f68', h = .4) => { const p = pin(col, h, .07); p.position.copy(F.P(...c78s(cx, cy), relief)); root.add(p); return { id, name, info, objs: [p], at: anchor(p, [0, h + .22, 0]) }; };
  const ms = masmak(.28); ms.position.copy(F.P(...c78s(21, 74.5), relief)); ms.position.x -= .05; ms.position.z -= .32; root.add(ms);
  const parts = [
    PIN('kuwait', 'الكويت', 'تحرك منها الملك عبدالعزيز في 1 من ربيع الآخر 1319هـ بعد موافقة والده، ولقي التشجيع من والدته الأميرة سارة السديري وأخته الأميرة نورة بنت عبدالرحمن.', 45, 10),
    PIN('hofuf', 'الهفوف', 'من المواضع التي تظهر على خريطة الحملة الثانية في الكتاب.', 76, 64),
    PIN('yabrin', 'يبرين', 'من المواضع التي تظهر على خريطة الحملة الثانية في الكتاب.', 67, 92),
    PIN('abujafan', 'أبو جفان', 'سار إليها الملك عبدالعزيز من الجافورة ليلًا (20 – 29 من رمضان) بالقرب من الرياض، حيث وضع خطة دخول الرياض.', 43, 75.5),
    PIN('shuqayb', 'الشقيب', 'تحرك إليها الملك عبدالعزيز ورجاله في 2 من شوال، على مسافة 6 كم من المصمك، وترك فيها 22 من رجاله.', 27, 77.5),
    PIN('riyadh', 'الرياض', 'تمكن الملك عبدالعزيز من استرداد الرياض في الخامس من شهر شوال عام 1319هـ مع رجاله وعددهم 63 رجلًا، بعد كفاح ونضال امتد إلى أكثر من ثلاثة أشهر.', 21, 74.5, '#c8332f', .5),
    { id: 'masmak', name: 'قصر المصمك', info: 'هو البناء السميك، بناه الإمام عبدالله بن فيصل بن تركي، وجعله جزءًا من قصر الحكم في الرياض، ثم تحوّل إلى حصن للحماية. والقصر اليوم معلم من معالم الرياض. (المجسّم مكبَّر للتوضيح)', objs: [ms], at: anchor(ms, [0, 2.4, 0]) },
    { id: 'route', name: 'مسار الحملة الثانية', info: 'خريطة الحملة الثانية للملك عبدالعزيز من أجل استرداد الرياض عام 1319هـ؛ امتد الكفاح والنضال أكثر من ثلاثة أشهر.', objs: [rt], at: anchor(root, F.P(...c78(57, 50), .5).toArray()) },
  ];
  const TL = [['1 من ربيع الآخر 1319هـ', 'تحرك الملك عبدالعزيز من الكويت بعد موافقة والده، ولقي التشجيع من والدته الأميرة سارة السديري وأخته الأميرة نورة بنت عبدالرحمن.', 'kuwait'],
    ['المرحلة الثانية', 'بدأ الملك عبدالعزيز خطته بجمع الرجال من حوله، وبلغ عدد رجاله 1400 رجل.', null],
    ['المرحلة الثالثة', 'بعد تضييق الحامية العثمانية المحتلة للأحساء عليه تفرّق كثير من أتباعه عنه.', null],
    ['28 من رجب 1319هـ', 'وصلته رسالة من والده يطلب منه الرجوع خوفًا عليه، فطمأنه وأبلغه بخطته المحكمة.', null],
    ['1 شعبان – 20 من رمضان 1319هـ', 'قرر الملك عبدالعزيز الاختفاء عن الأنظار مع من بقي معه من رجاله وعددهم 63 رجلًا، وأقام في صحراء الجافورة 50 يومًا دون تحرك، وكان ذلك جزءًا من خطته العسكرية.', null],
    ['20 – 29 من رمضان', 'سار الملك عبدالعزيز من الجافورة ليلًا مع رجاله القليلين حتى وصلوا إلى (أبو جفان) بالقرب من الرياض، حيث وضع خطة دخول الرياض.', 'abujafan'],
    ['2 من شوال', 'تحرك الملك عبدالعزيز ورجاله نحو (الشقيب) على مسافة 6 كم من المصمك.', 'shuqayb'],
    ['4 من شوال', 'تحرك الملك عبدالعزيز ورجاله من الشقيب باتجاه المصمك، حيث حدثت معركة اقتحامه واسترداد الرياض.', 'masmak'],
    ['5 شوال 1319هـ (15 يناير 1902م)', 'استرداد الرياض.', 'riyadh']];
  const steps = TL.map(([t, d, s], i) => ({ t, d, s, i }));
  let tgt = 1, p = 1, roam = true, rt0 = 0;
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => { roam = false; tgt = at[i]; api.select(steps[i].s); } },
      { type: 'button', label: 'ارسم المسار من البداية', on: () => { roam = false; p = 0; tgt = 1; rt.setP(0); } },
    ],
    legend: [['#1f9d48', 'مسار الحملة الثانية (كما في خريطة الكتاب)'], ['#c8332f', 'الرياض']],
    quiz: [
      { q: 'المس المكان الذي تحرك منه الملك عبدالعزيز في 1 من ربيع الآخر 1319هـ.', a: 'kuwait' },
      { q: 'المس الموضع الذي وضع فيه خطة دخول الرياض.', a: 'abujafan' },
      { q: 'المس الموضع الذي ترك فيه 22 من رجاله على مسافة 6 كم من المصمك.', a: 'shuqayb' },
      { q: 'المس القصر الذي بناه الإمام عبدالله بن فيصل بن تركي.', a: 'masmak' },
      { q: 'المس المدينة التي استُردت في 5 شوال 1319هـ.', a: 'riyadh' },
    ],
    inpage: { pos: [0, 10, 2.6], target: [0, 0, 0] }, cam: { pos: [-3, 9, 6], target: [0, 0, 0] }, fit: .45, fitPop: innerWidth < 700 ? 1.05 : .85,
    update(dt, t) {
      if (roam) { rt0 += dt; placeOn(rd, curveL, (rt0 * .035) % 1, 0); return; }
      p = lerp(p, tgt, Math.min(1, dt * 1.6)); if (Math.abs(p - tgt) < .001) p = tgt; rt.setP(p); placeOn(rd, curveL, p, 0);
    }
  };
}

/* ═════════ ص ٧٩: خطة اقتحام المصمك واسترداد الرياض (شوال ١٣١٩هـ) ═════════ */
const MSK_PALMS = '291,309,300,309,311,307,362,310,462,308,555,309,563,309,572,308,581,310,589,310,599,307,293,318,354,316,374,318,455,320,473,320,481,319,490,320,501,316,507,317,519,318,527,317,535,318,543,318,553,320,563,320,590,320,599,317,608,320,285,327,293,326,311,327,354,325,383,329,461,328,472,326,480,328,491,325,499,325,509,326,519,329,526,329,597,325,607,325,309,336,337,335,362,337,372,338,465,336,472,336,599,336,607,336,294,345,301,346,606,344,681,345,283,352,292,354,299,354,608,352,617,354,680,353,284,364,290,361,302,365,606,363,616,362,624,362,678,363,615,372,626,370,292,382,624,380,635,380,642,381,653,379,660,380,671,381,680,380,282,391,294,390,633,388,643,389,671,391,678,389,284,400,302,398,633,398,644,398,678,399,292,417,294,425,299,428,285,437,301,437,285,443,293,445,302,444,282,452,309,451,319,452,284,460,294,463,285,473,303,471,326,472,282,479,302,480,283,491,328,497,633,499,301,508,318,506,328,508,624,508,636,508,293,514,338,517,623,515,633,516,661,516,293,523,308,524,317,523,339,526,605,525,615,524,633,526,643,524,660,524,299,534,311,534,326,533,336,534,617,534,635,534,643,533,283,544,292,544,301,542,337,544,344,543,598,545,636,542,645,544,651,543,659,544,680,545,320,553,329,552,623,552,281,560,293,559,299,559,312,560,317,562,326,562,581,562,600,561,617,559,626,561,644,559,653,563,659,560,679,562,282,569,318,570,338,570,345,570,588,570,596,570,609,570,617,569,626,571,671,570,679,571,303,578,317,580,330,579,337,580,345,578,354,579,399,578,572,581,579,580,589,580,625,578,633,577,652,579,669,578,678,580,282,590,319,588,346,589,401,588,553,589,572,588,599,590,607,587,633,589,644,590,653,587,660,587,669,589,284,599,291,598,318,597,329,595,371,598,381,596,553,598,578,596,598,597,615,597,627,597,634,595,642,598,659,599,672,595,303,605,329,607,336,607,383,607,534,607,546,607,553,604,562,605,581,607,589,605,608,607,624,608,644,604,663,605,291,616,301,615,320,615,327,614,362,616,374,615,383,614,525,615,545,613,553,614,563,614,624,615,643,616,291,625,299,623,317,622,329,625,354,623,364,625,392,625,526,623,544,623,553,624,570,623,581,622,626,626,645,624,301,633,311,635,320,632,329,633,382,634,389,634,401,633,535,633,561,633,569,633,626,633,634,635,294,641,302,642,317,641,345,640,355,644,363,643,392,641,419,642,537,643,563,641,572,644,590,642,617,642,623,640,632,641,642,642,284,651,292,652,318,651,329,651,345,653,365,650,408,651,490,650,497,650,509,650,535,650,543,650,553,650,560,649,570,651,578,649,589,651,626,649,634,651,650,653,282,658,301,659,319,659,353,658,383,659,401,660,411,659,462,659,491,661,507,658,527,662,535,658,569,658,579,658,587,661,609,659,654,660,662,662';
function masmakPlanModel(api) {
  const root = new THREE.Group(), cover = [279, 305, 691, 668], F = frame(cover, 10), { W, D } = F;
  const Q = (x, y, h = 0) => F.P(x / 10, y / 12.01, h);
  const night = []; // [مادة، لون النهار]
  const reg = m => { night.push([m, m.color.clone()]); return m; };
  // لوح الخريطة: خريطة الكتاب نفسها نسيجًا
  const base = board({ W, D, map: tex('masmak_map.webp'), rim: '#7a5a3a', edge: '#efe2c6', thick: .26 }); root.add(base);
  const topM = base.userData.top.material; reg(topM);
  // السور: مضلّع مطابق لخطّ السور البني في خريطة الكتاب، وأبراج عند نقاطه
  const WALL = [[296.7, 373.3], [322.7, 364], [348.3, 353.3], [385, 342.7], [413.3, 321.7], [450, 331.7], [478.3, 343.3], [500, 351.7], [518.3, 370], [550, 356.7], [591.7, 339.3], [615, 403.3], [640, 473.3], [611.7, 511.7], [580, 546.7], [546.7, 583.3], [510, 626.7], [450, 648.3], [436.7, 646], [413.3, 630], [403.3, 575], [373.3, 573.3], [366.7, 556.7], [341.7, 483.3], [320, 428.3]];
  const GATES = [[348.3, 353.3], [478.3, 343.3], [615, 403.3], [640, 473.3], [580, 546.7], [510, 626.7], [450, 648.3], [366.7, 556.7], [341.7, 483.3]];
  const mudT = noiseTexture('#cfae84', '#a98660', 2600, 128, 128, 3);
  const mud = reg(mat('#ffffff', { map: mudT, roughness: .95, clearcoat: 0, sheen: .05 })), mud2 = reg(mat('#d9bd97', { map: mudT, roughness: .95, clearcoat: 0, sheen: .05 }));
  const boxG = new THREE.BoxGeometry(1, 1, 1), mer = (() => { const g = new THREE.ConeGeometry(.022, .045, 4, 1); g.rotateY(Math.PI / 4); return g; })();
  const wh = .16, wt = .045, L = [], Lm = [];
  const near = (x, y) => GATES.some(([a, b]) => Math.hypot(a - x, b - y) < 1);
  for (let i = 0; i < WALL.length; i++) {
    const [x0, y0] = WALL[i], [x1, y1] = WALL[(i + 1) % WALL.length]; const A = Q(x0, y0), B = Q(x1, y1), len = A.distanceTo(B), ry = Math.atan2(-(B.z - A.z), B.x - A.x);
    const ga = near(x0, y0) ? .07 : 0, gb = 0; const a0 = ga / len, a1 = 1 - gb / len; const P0 = A.clone().lerp(B, a0), P1 = A.clone().lerp(B, a1), l = P0.distanceTo(P1), M = P0.clone().add(P1).multiplyScalar(.5);
    L.push([boxG, M4(M.x, wh / 2, M.z, ry, l, wh, wt)]);
    const n = Math.max(1, Math.round(l / .06)); for (let k = 0; k < n; k++) { const p = P0.clone().lerp(P1, (k + .5) / n); Lm.push([mer, M4(p.x, wh + .02, p.z, ry)]); }
    if (!ga) { const prof = [[0, 0], [.06, 0], [.05, wh + .06], [.056, wh + .07], [.056, wh + .1], [0, wh + .1]].map(p => new THREE.Vector2(...p)); L.push([new THREE.LatheGeometry(prof, 14), M4(A.x, 0, A.z)]); }
    else for (const s of [-1, 1]) { const p = A.clone().lerp(B, s > 0 ? a0 : 0); L.push([boxG, M4(p.x, (wh + .06) / 2, p.z, ry, .04, wh + .06, wt * 1.6)]); }
  }
  const wall = new THREE.Group(); { const a = new THREE.Mesh(mergeUV(L), mud); a.castShadow = a.receiveShadow = true; wall.add(a, new THREE.Mesh(mergeUV(Lm), mud2)); } root.add(wall);
  // معالم داخل السور كما تظهر في خريطة الكتاب: قصر الحكم والجامع الكبير (مجسّمات منخفضة)
  const block = (pts, h, tw) => { const g = new THREE.Group(), LL = [], LM = []; const C = pts.map(([x, y]) => Q(x, y));
    for (let i = 0; i < C.length; i++) { const A = C[i], B = C[(i + 1) % C.length], len = A.distanceTo(B), ry = Math.atan2(-(B.z - A.z), B.x - A.x), M = A.clone().add(B).multiplyScalar(.5);
      LL.push([boxG, M4(M.x, h / 2, M.z, ry, len, h, .035)]); const n = Math.max(1, Math.round(len / .06)); for (let k = 0; k < n; k++) { const p = A.clone().lerp(B, (k + .5) / n); LM.push([mer, M4(p.x, h + .02, p.z, ry)]); }
      if (tw) LL.push([new THREE.CylinderGeometry(.04, .05, h + .07, 12), M4(A.x, (h + .07) / 2, A.z)]); }
    const a = new THREE.Mesh(mergeUV(LL), mud); a.castShadow = true; g.add(a, new THREE.Mesh(mergeUV(LM), mud2)); root.add(g); return g; };
  const hukm = block([[419, 446.7], [484, 446], [478.3, 486], [421, 483]], .1, true);
  const jami = block([[374, 398.3], [405, 398.3], [405, 430], [374, 430]], .08, false);
  // قصر المصمك: يُعاد استعمال مجسّم نموذج ص٧٨، والباب جهة الغرب نحو موضع المعركة في الخريطة
  const ms = masmak(.42); ms.position.copy(Q(535, 405)); ms.rotation.y = -Math.PI / 2; root.add(ms);
  const msMats = []; ms.traverse(o => { if (o.isMesh) { o.castShadow = true; if (!msMats.includes(o.material)) msMats.push(o.material); } }); msMats.forEach(reg);
  // النخيل خارج السور (مواضعها مشتقة من رموز النخيل في خريطة الكتاب)
  const palmT = new THREE.CylinderGeometry(.008, .013, 1, 6, 3); palmT.translate(0, .5, 0);
  const frs = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, f = new THREE.SphereGeometry(1, 8, 5); const p = f.attributes.position, v = new THREE.Vector3(); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.x = (v.x + 1) * .27; v.y = v.y * .02 - v.x * v.x * .9; v.z *= .08 * (1 - v.x * 1.2); p.setXYZ(k, v.x, v.y, v.z); } f.computeVertexNormals(); f.rotateZ(.35); f.rotateY(a); f.translate(0, 1, 0); frs.push([f]); }
  const frond = mergeUV(frs), PS = MSK_PALMS.split(',').map(Number), np = PS.length / 2;
  const pTr = new THREE.InstancedMesh(palmT, reg(mat('#7a5a3a', { roughness: .9 })), np), pLf = new THREE.InstancedMesh(frond, reg(mat('#3f8a3a', { roughness: .8, side: THREE.DoubleSide })), np);
  for (let i = 0; i < np; i++) { const p = Q(PS[i * 2], PS[i * 2 + 1]), s = .13 + ((i * 37) % 10) / 160; const m4 = M4(p.x, 0, p.z, i * 1.7, s, s, s); pTr.setMatrixAt(i, m4); pLf.setMatrixAt(i, m4); }
  pTr.castShadow = pLf.castShadow = true; root.add(pTr, pLf);
  // مسار الملك عبدالعزيز ورجاله (الخط الأخضر في خريطة الكتاب)
  const RP = [[691, 387.5], [632.5, 383.75], [620, 362.5], [610, 335], [600, 315], [580, 311], [532.5, 317.5], [490, 320], [467.5, 332.5], [457.5, 350], [460, 370], [472.5, 392.5], [483.75, 408.75], [495, 413], [501.7, 427.7]];
  const rt = route(RP.map(p => Q(...p, .03)), .022, '#1f9d48'); root.add(rt);
  // الرجال: مجسّمات صغيرة بثوب وشماغ؛ لون الشماغ يميّز الفريق كما في ألوان الكتاب (أخضر/أحمر)
  const bodyG = new THREE.LatheGeometry([[0, 0], [.03, 0], [.026, .055], [.02, .08], [.01, .085], [0, .085]].map(p => new THREE.Vector2(...p)), 10);
  const headG = (() => { const h = new THREE.SphereGeometry(.015, 8, 6); h.translate(0, .098, 0); const c = new THREE.ConeGeometry(.024, .05, 8, 1, true); c.translate(0, .09, 0); return mergeUV([[h], [c]]); })();
  const robe = reg(mat('#f2ede2', { roughness: .8 }));
  function crowd(n, color, sp = .034) {
    const g = new THREE.Group(), cl = reg(mat(color, { roughness: .6 }));
    const b = new THREE.InstancedMesh(bodyG, robe, n), h = new THREE.InstancedMesh(headG, cl, n);
    for (let i = 0; i < n; i++) { const r = sp * Math.sqrt(i) * (i ? 1 : 0), a = i * 2.39996, s = i ? 1 : 1.45; const m4 = M4(Math.cos(a) * r, 0, Math.sin(a) * r, a, s, s, s); b.setMatrixAt(i, m4); h.setMatrixAt(i, m4); }
    b.castShadow = h.castShadow = true;
    const R = sp * Math.sqrt(n) + .05, ring = mesh(new THREE.RingGeometry(R, R + .025, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }), [0, .008, 0], [-Math.PI / 2, 0, 0]);
    g.add(b, h, ring); g.userData = { ring, R }; root.add(g); return g;
  }
  const G1 = crowd(7, '#1f9d48'), G2 = crowd(34, '#1f9d48'), AJ = crowd(80, '#c8332f', .03);
  // عجلان ورجاله داخل المصمك ليلًا: حلقة حمراء نابضة حول القصر
  const ajRing = mesh(new THREE.TorusGeometry(.5, .018, 8, 48), new THREE.MeshBasicMaterial({ color: '#c8332f', transparent: true, opacity: .85 }), Q(535, 405, .02).toArray(), [Math.PI / 2, 0, 0]); root.add(ajRing);
  // النقاط الحمراء في خريطة الكتاب: المزرعة، بيت عجلان، موضع المعركة
  const DOT = (x, y) => { const p = pin('#c8332f', .22, .04); p.position.copy(Q(x, y)); root.add(p); return p; };
  const farm = DOT(447.3, 318.3), house = DOT(501.7, 427.7), bat = DOT(518.3, 411.7);
  // مواضع الفرق في كل خطوة (إحداثيات الصفحة)
  const HOUSE = [501.7, 427.7], FARM = [447.3, 318.3];
  const plan = {
    G1: [RP, null, null, [HOUSE, [503, 422], [504, 417]], [[504, 417], [515, 412], [524, 408]], null],
    G2: [[...RP.slice(0, 8), [470, 318], FARM], null, [FARM, [455, 328], [463, 337], [458, 350], [460, 370], [472.5, 392.5], [482, 407], [489, 418], [492, 423]], [[492, 423], [495, 421], [498, 421]], [[498, 421], [510, 416], [520, 414]], null],
    AJ: [null, null, null, [[535, 405], [522, 409], [511.5, 410]], [[511.5, 410], [524, 408], [535, 405]], null],
  };
  const home = { G1: RP[0], G2: RP[0], AJ: [535, 405] };
  const GS = { G1, G2, AJ }, anim = {};
  const curveOf = pts => new THREE.CatmullRomCurve3(pts.map(p => Q(...p)), false, 'centripetal', .5);
  const endOf = (id, i) => { for (let k = i; k >= 0; k--) { const s = plan[id][k]; if (s) return s[s.length - 1]; } return home[id]; };
  let step = -1, isNight = true, mode = 0;
  const NIGHT = new THREE.Color('#9aa8d6');
  function light(n) { isNight = n; for (const [m, c] of night) m.color.copy(c).multiply(n ? NIGHT : new THREE.Color('#ffffff')); topM.emissiveIntensity = n ? .16 : .36; sun.intensity = n ? .25 : 1.4; sun.color.set(n ? '#9fb4ff' : '#ffd6a0'); }
  const sun = new THREE.DirectionalLight('#ffd6a0', 0); sun.position.set(8, 5, 2); root.add(sun);
  function goStep(i) {
    step = i;
    for (const id in GS) { const g = GS[id], seg = plan[id][i]; const from = endOf(id, i - 1); g.position.copy(Q(...from)); anim[id] = seg ? { c: curveOf(seg), t: 0, d: seg === RP || seg.length > 8 ? 3.4 : 2.4 } : null; }
    AJ.visible = i === 3 || i === 4; ajRing.visible = i <= 2; AJ.userData.fade = i === 4;
    AJ.children.forEach(o => { if (o.material) { o.material.transparent = true; o.material.opacity = 1; } });
    G2.visible = G1.visible = i >= 0;
    rt.setP(i === 0 ? 0 : 1);
    if (mode === 0) light(i >= 0 && i < 3);
    msMats.forEach(m => { m.emissive && m.emissive.set(i === 5 ? '#1f9d48' : '#000000'); m.emissiveIntensity = i === 5 ? .35 : 0; });
  }
  const parts = [
    { id: 'masmak', name: 'قصر المصمك', info: 'كان عجلان (حاكم الرياض من قِبل ابن رشيد) يحتمي بقصر المصمك ليلًا ولا يخرج منه حتى طلوع الشمس؛ ودارت المعركة وفرّ عجلان ليحتمي بالحصن، إلا أن الملك عبدالعزيز ورجاله تمكنوا منه وانتصروا عليه واقتحموا المصمك. (المجسّم مكبَّر للتوضيح)', objs: [ms], at: anchor(ms, [0, 2.6, 0]) },
    { id: 'g1', name: 'الملك عبدالعزيز ومعه ستة من رجاله', info: 'القسم الأول: بقيادة الملك عبدالعزيز ومعه ستة من رجاله، ساروا إلى جهة المصمك ليلًا. والملك عبدالعزيز ورجاله عددهم 63 رجلًا. (مسار الحركة داخل المدينة تقريبي: إثراء)', objs: [G1], at: anchor(G1, [0, .32, 0]), hidden: () => !G1.visible },
    { id: 'g2', name: 'الأمير محمد بن عبدالرحمن ومعه 33 رجلًا', info: 'القسم الثاني: بقيادة أخيه الأمير محمد بن عبدالرحمن ومعه 33 رجلًا، عسكروا في مزرعة بالقرب من السور. ثم استدعاه الملك عبدالعزيز ورجاله ليلًا للانضمام إليهم لتنفيذ خطة الهجوم. (مسار الحركة داخل المدينة تقريبي: إثراء)', objs: [G2], at: anchor(G2, [0, .4, 0]), hidden: () => !G2.visible },
    { id: 'ajlan', name: 'عجلان ورجاله (80 رجلًا)', info: 'عجلان حاكم الرياض من قِبل ابن رشيد، وعدد رجاله 80 رجلًا. كان يحتمي بقصر المصمك ليلًا ولا يخرج منه حتى طلوع الشمس.', objs: [AJ, ajRing], at: anchor(root, Q(560, 398, .5).toArray()), hidden: () => !AJ.visible && !ajRing.visible },
    { id: 'house', name: 'بيت عجلان', info: 'كان هدف الملك عبدالعزيز القضاء على عجلان (حاكم الرياض من قِبل ابن رشيد) في بيته، ولكنه لم يجده لأنه كان يحتمي بقصر المصمك ليلًا.', objs: [house], at: anchor(house, [-.25, .3, .25]) },
    { id: 'farm', name: 'المزرعة بالقرب من السور', info: 'عسكر فيها القسم الثاني بقيادة الأمير محمد بن عبدالرحمن ومعه 33 رجلًا.', objs: [farm], at: anchor(farm, [0, .4, 0]) },
    { id: 'battle', name: 'موضع المعركة', info: 'بعد طلوع شمس يوم الخميس 5 من شوال 1319هـ هجم الملك عبدالعزيز ورجاله على عجلان بعد خروجه من المصمك.', objs: [bat], at: anchor(bat, [-.35, .55, -.1]) },
    { id: 'wall', name: 'سور مدينة الرياض وبواباته', info: 'سور الرياض وبواباته كما في خريطة الكتاب؛ وعسكر القسم الثاني في مزرعة بالقرب من السور. (ارتفاع السور وشكل أبراجه في المجسّم: إثراء)', objs: [wall], at: anchor(root, Q(318, 400, .45).toArray()) },
    { id: 'hukm', name: 'قصر الحكم', info: 'من المعالم التي تظهر في خريطة الكتاب داخل سور الرياض. (شكل المجسّم: إثراء)', objs: [hukm], at: anchor(root, Q(451, 466, .35).toArray()) },
    { id: 'jami', name: 'الجامع الكبير', info: 'من المعالم التي تظهر في خريطة الكتاب داخل سور الرياض. (شكل المجسّم: إثراء)', objs: [jami], at: anchor(root, Q(390, 414, .32).toArray()) },
    { id: 'route', name: 'مسار الملك عبدالعزيز ورجاله', info: 'الخط الأخضر في خريطة الكتاب: سار الملك عبدالعزيز ومعه ستة من رجاله إلى جهة المصمك ليلًا.', objs: [rt], at: anchor(root, Q(610, 330, .3).toArray()) },
  ];
  const steps = [
    { t: 'ليلًا — تقسيم الرجال', d: 'ترك الملك عبدالعزيز 22 من رجاله خارج مدينة الرياض في (الشقيب) وقسّم باقي رجاله قسمين: الأول بقيادته ومعه ستة من رجاله ساروا إلى جهة المصمك ليلًا، والثاني بقيادة أخيه الأمير محمد بن عبدالرحمن ومعه 33 رجلًا عسكروا في مزرعة بالقرب من السور.', s: 'g1' },
    { t: 'الهدف: عجلان في بيته', d: 'كان هدف الملك عبدالعزيز القضاء على عجلان (حاكم الرياض من قِبل ابن رشيد) في بيته، ولكنه لم يجده لأنه كان يحتمي بقصر المصمك ليلًا ولا يخرج منه حتى طلوع الشمس.', s: 'house' },
    { t: 'ليلًا — استدعاء الأمير محمد', d: 'استدعى الملك عبدالعزيز أخاه الأمير محمدًا ورجاله ليلًا للانضمام إليهم لتنفيذ خطة الهجوم بعد خروج حاكم الرياض من المصمك في الصباح.', s: 'g2' },
    { t: 'فجر الخميس ٥ شوال ١٣١٩هـ — الهجوم', d: 'بعد طلوع شمس يوم الخميس 5 من شوال 1319هـ هجم الملك عبدالعزيز ورجاله على عجلان بعد خروجه من المصمك.', s: 'battle' },
    { t: 'المعركة واقتحام المصمك', d: 'دارت المعركة بين الملك عبدالعزيز وعجلان الذي فرّ ليحتمي بالحصن، إلا أن الملك عبدالعزيز ورجاله تمكنوا منه وانتصروا عليه واقتحموا المصمك.', s: 'masmak' },
    { t: 'استرداد الرياض', d: 'قاد الملك عبدالعزيز معركة اقتحام المصمك لاسترداد الرياض، ونجح في أن تكون المعركة مقتصرة على من سيواجههم دون تعريض السكان لأي أخطار، وذلك حرصًا على سلامتهم.', s: 'masmak' },
  ];
  // لقطة الكاميرا لكل خطوة (الشمال الشرقي من المدينة حيث تجري الأحداث)
  const far = [[2.6, 5.2, 2.2], [.6, 0, -2.6]], near_ = [[2.3, 2.7, .7], [1.0, 0, -1.9]];
  const VIEW = [far, near_, [[1.6, 3.6, .9], [.2, 0, -2.7]], near_, near_, [[3.2, 3.4, 1.2], [1.1, 0, -1.9]]];
  goStep(-1); G1.visible = G2.visible = false; light(false);
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => { goStep(i); api.select(steps[i].s); const v = VIEW[i]; api.flyTo(v[0], v[1]); } },
      { type: 'button', label: 'الخريطة كاملة', on: () => api.flyTo([2.2, 9.5, 7.5], [0, 0, -.3]) },
      { type: 'seg', label: 'الوقت', options: ['حسب الخطوة', 'ليل', 'نهار'], value: 0, on: k => { mode = k; light(k === 0 ? step >= 0 && step < 3 : k === 1); } },
    ],
    legend: [['#1f9d48', 'الملك عبدالعزيز ورجاله — عددهم 63 رجلًا'], ['#c8332f', 'عجلان ورجاله — عددهم 80 رجلًا'], ['#f2ede2', 'كل مجسّم صغير = رجل واحد (22 رجلًا بقوا في الشقيب خارج الخريطة)']],
    quiz: [
      { q: 'المس القصر الذي كان عجلان يحتمي به ليلًا.', a: 'masmak' },
      { q: 'المس القسم الذي سار مع الملك عبدالعزيز إلى جهة المصمك ليلًا (7 رجال).', a: 'g1' },
      { q: 'المس الموضع الذي عسكر فيه الأمير محمد بن عبدالرحمن ومعه 33 رجلًا.', a: 'farm' },
      { q: 'المس المكان الذي كان الملك عبدالعزيز يريد القضاء على عجلان فيه أولًا.', a: 'house' },
      { q: 'المس الموضع الذي هجم فيه الملك عبدالعزيز ورجاله على عجلان بعد خروجه من المصمك.', a: 'battle' },
      { q: 'المس سور مدينة الرياض.', a: 'wall' },
    ],
    inpage: { pos: [0, 10, 3.2], target: [0, 0, 0] }, cam: { pos: [2.2, 5.2, 5.2], target: [.9, 0, -1.1] }, fit: .5, fitPop: innerWidth < 700 ? 1.05 : .8,
    update(dt, t) {
      for (const id in anim) { const a = anim[id]; if (!a) continue; a.t = Math.min(1, a.t + dt / a.d); const p = a.c.getPointAt(ease(a.t)); GS[id].position.copy(p); GS[id].position.y = a.t < 1 ? Math.abs(Math.sin(t * 14)) * .012 : 0;
        if (id === 'G1' && step === 0) rt.setP(ease(a.t));
        if (id === 'AJ' && AJ.userData.fade && a.t > .6) { const o = 1 - (a.t - .6) / .4; AJ.children.forEach(m => m.material && (m.material.opacity = o)); if (a.t >= 1) AJ.visible = false; }
        if (a.t >= 1) anim[id] = null; }
      if (ajRing.visible) ajRing.material.opacity = .55 + Math.sin(t * 3) * .3;
    }
  };
}

/* ═════════ ص ٨٢: توحيد مناطق المملكة العربية السعودية ═════════ */
function unifyModel(api) {
  const root = new THREE.Group(), cover = [338, 635, 785, 977], F = frame(cover, 11), { W, D } = F;
  const relief = .12;
  const mapT = tex('unify_map.webp');
  root.add(board({ W, D, map: mapT, h: 'unify_h.webp', relief, seg: [200, 154], rim: '#0f6f68' }));
  const ksa = plateau({ W, D, map: mapT, alpha: tex('unify_ksa.webp', false), dispFile: 'unify_ksad.webp', h: .001, y: relief + .004, seg: [200, 154], emissive: '#1f8a3a', pick: 'unify_ksa.webp' }); ksa.material.emissiveIntensity = 0; root.add(ksa);
  const mx = (cx, cy) => [20 + .64 * cx, 53 + .3 * cy];
  // [id, الاسم كما في الكتاب, السنة, x, y, رتبة الخطوة]
  const R = [['najd', 'نجد', '1319 – 1340هـ', 54.7, 41.8, 0], ['snajd', 'جنوب نجد', '1320هـ', 55.6, 49.2, 1], ['qassim', 'القصيم', '1322هـ', 51, 30, 2], ['ahsa', 'الأحساء', '1331هـ', 68, 53, 3],
    ['asir', 'عسير والباحة', '1338هـ', 48.4, 64.7, 4], ['najran', 'نجران', '1338هـ', 58.4, 67.3, 4], ['hail', 'حائل', '1340هـ', 47, 24, 5], ['jawf', 'الجوف وشمال البلاد', '1340هـ', 40, 17, 5],
    ['makkah', 'مكة المكرمة والطائف', '1343هـ', 44.7, 54.5, 6], ['madinah', 'المدينة المنورة', '1344هـ', 41.6, 40.1, 7], ['jeddah', 'جدة', '1344هـ', 40, 51.3, 7], ['tabuk', 'تبوك', '1344هـ', 34, 26, 7], ['jazan', 'جازان', '1349هـ', 49.1, 72.7, 8]];
  const AR = s => s.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  let step = 9; const sc = R.map(() => 1);
  const parts = R.map(([id, name, yr, cx, cy, k]) => { const p = pin(k === 0 ? '#c8332f' : '#0f7d72', .55, .085); p.position.copy(F.P(...mx(cx, cy), relief)); root.add(p);
    const ring = mesh(new THREE.TorusGeometry(.22, .025, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0 }), [0, .02, 0], [Math.PI / 2, 0, 0]); p.add(ring); p.userData.pulse = ring; p.userData.k = k;
    return { id, name: `${name} ${AR(yr)}`, info: `انضمت (${name}) إلى الوطن عام ${yr} ضمن مراحل توحيد المملكة العربية السعودية التي قادها الملك عبدالعزيز، كما في خريطة الكتاب.`, objs: [p], at: anchor(p, [0, .9, 0]), hidden: () => k > step, p }; });
  parts.push({ id: 'ksa', name: 'المملكة العربية السعودية', info: 'بعد كفاح طويل استمر 32 سنة استقرت البلاد وتوحدت جميع مناطقها، وأصدر الملك عبدالعزيز عام 1351هـ مرسومًا ملكيًّا بتسمية الوطن باسم: المملكة العربية السعودية.', objs: [ksa], at: anchor(root, F.P(...mx(55, 45), .9).toArray()), hidden: () => step < 9 });
  const YRS = ['1319 – 1340هـ', '1320هـ', '1322هـ', '1331هـ', '1338هـ', '1340هـ', '1343هـ', '1344هـ', '1349هـ', '1351هـ'];
  const WHO = ['نجد', 'جنوب نجد', 'القصيم', 'الأحساء', 'عسير والباحة، ونجران', 'حائل، والجوف وشمال البلاد', 'مكة المكرمة والطائف', 'المدينة المنورة، وجدة، وتبوك', 'جازان'];
  const steps = YRS.map((y, i) => ({ t: AR(y), d: i < 9 ? `انضمام: ${WHO[i]}.` + (i === 0 ? ' بعد أن استرد الملك عبدالعزيز الرياض وثبّت الأمن فيها انطلق لتحقيق الوحدة الوطنية، فانضمت المناطق الواحدة تلو الأخرى.' : '') : 'أصدر الملك عبدالعزيز مرسومًا ملكيًّا بتسمية الوطن باسم: المملكة العربية السعودية، ويوافق اليوم الوطني 23 سبتمبر.' }));
  let pt = 0;
  return {
    root, parts,
    controls: [
      { type: 'steps', value: -1, steps, on: i => { step = i; pt = 0; const q = parts.find(p => p.p && p.p.userData.k === i); api.select(i === 9 ? 'ksa' : q ? q.id : null); } },
      { type: 'button', label: 'أظهر كل المناطق', on: () => { step = 9; api.setStep(9); } },
    ],
    legend: [['#c8332f', 'نجد: بداية التوحيد'], ['#0f7d72', 'مناطق انضمت تباعًا'], ['#ffd23a', 'المنطقة المنضمة في الخطوة الحالية']],
    quiz: [
      { q: 'المس المنطقة التي انضمت عام 1322هـ.', a: 'qassim' },
      { q: 'المس المنطقة التي انضمت عام 1331هـ.', a: 'ahsa' },
      { q: 'المس المنطقة التي انضمت عام 1349هـ.', a: 'jazan' },
      { q: 'المس مكة المكرمة والطائف (1343هـ).', a: 'makkah' },
      { q: 'المس حائل (1340هـ).', a: 'hail' },
    ],
    inpage: { pos: [0, 10, 2.4], target: [0, 0, 0] }, cam: { pos: [-1, 8, 8], target: [0, 0, 0] }, fit: .41, fitPop: innerWidth < 700 ? 1.05 : .8,
    update(dt, t) {
      pt += dt;
      parts.forEach((o, i) => { if (!o.p) return; const k = o.p.userData.k, want = k <= step ? 1 : 0; sc[i] = lerp(sc[i], want, Math.min(1, dt * 4)); o.p.scale.set(1, Math.max(.001, sc[i]), 1); o.p.visible = sc[i] > .02;
        const r = o.p.userData.pulse; if (k === step) { const f = (pt * .8) % 1; r.scale.setScalar(1 + f * 2.5); r.material.opacity = (1 - f) * .9; } else r.material.opacity = 0; });
      const m = ksa.material, tg = step >= 9 ? .45 : .001; ksa.scale.y = Math.max(.001, lerp(ksa.scale.y, tg, Math.min(1, dt * 2.5))); m.emissiveIntensity = step >= 9 ? .15 + Math.sin(t * 2) * .08 : 0; ksa.visible = ksa.scale.y > .01;
      parts.forEach(o => { if (o.p) o.p.position.y = relief + (ksa.visible ? ksa.scale.y * .97 : 0); });
    }
  };
}

/* ═════════ السجلّ ═════════ */
export const DEFS = [
  { id: 'hanifa', title: 'هجرة بني حنيفة ورحلة مانع المريدي', lesson: 'الدرس الرابع: تأسيس الدولة السعودية الأولى', page: 28, cover: [145, 714, 877, 1030], keep: [[160, 1022, 398, 1052]], bg: 'linear-gradient(#f4ead3,#e8dab8)' },
  { id: 'diriyah', title: 'الدرعية في عهد الإمام محمد بن سعود', lesson: 'الدرس الرابع: تأسيس الدولة السعودية الأولى', page: 33, cover: [122, 660, 855, 1012], keep: [[398, 1006, 820, 1036]], bg: 'linear-gradient(#f6e7c4,#e9d2a0)' },
  { id: 'ext1', title: 'امتداد الدولة السعودية الأولى', lesson: 'الدرس السادس: معارك الدفاع عن الدولة السعودية الأولى', page: 44, cover: [157, 747, 513, 1018], keep: [[158, 1016, 500, 1044]], bg: 'linear-gradient(#eef6f2,#dbece2)' },
  { id: 'siege', title: 'حصار الدرعية وبعض معاركها (١٢٣٣هـ)', lesson: 'الدرس السادس: معارك الدفاع عن الدولة السعودية الأولى', page: 48, cover: [166, 556, 847, 1021], keep: [[170, 1010, 372, 1036]], bg: 'linear-gradient(#efe6d2,#dccfae)' },
  { id: 'ext2', title: 'امتداد الدولة السعودية الثانية في عهد الإمام فيصل بن تركي', lesson: 'الدرس الثامن: أئمة الدولة السعودية الثانية', page: 63, cover: [122, 152, 845, 672], keep: [[162, 658, 542, 690]], bg: 'linear-gradient(#eef3f7,#d9e5ee)' },
  { id: 'riyadh2', title: 'الحملة الثانية لاسترداد الرياض (١٣١٩هـ)', lesson: 'الدرس العاشر: الملك عبدالعزيز بن عبدالرحمن بن فيصل آل سعود', page: 78, cover: [372, 364, 647, 787], keep: [], bg: 'linear-gradient(#eef8f6,#d6ece8)' },
  { id: 'masmak', title: 'خطة اقتحام المصمك واسترداد الرياض (شوال ١٣١٩هـ)', lesson: 'الدرس العاشر: الملك عبدالعزيز بن عبدالرحمن بن فيصل آل سعود', page: 79, cover: [279, 305, 691, 668], keep: [], bg: 'linear-gradient(#f6ecd6,#e6d5b0)' },
  { id: 'unify', title: 'توحيد مناطق المملكة العربية السعودية', lesson: 'الدرس الحادي عشر: توحيد المملكة العربية السعودية', page: 82, cover: [338, 635, 785, 977], keep: [], bg: 'linear-gradient(#eef6f6,#d6e8e8)' },
];
export const BUILD = { hanifa: hanifaModel, diriyah: diriyahModel, ext1: ext1Model, siege: siegeModel, ext2: ext2Model, riyadh2: riyadh2Model, masmak: masmakPlanModel, unify: unifyModel };

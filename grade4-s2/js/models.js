// نماذج ثلاثية الأبعاد — الدراسات الاجتماعية، الجزء الثاني (مشتركة بين الصفوف)
// كل الأسماء والمعلومات من الكتاب؛ ما ليس فيه موسوم «إثراء». خريطة الأرض مأخوذة من خريطة العالم في الكتاب (models/world.webp).
import { THREE, mat, mesh, V, lerp, clamp, ease } from './kit3d.js';

const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const imgUrl = p => (window.__IMG && window.__IMG[p]) || p;
const loadTex = p => { const t = new THREE.TextureLoader().load(imgUrl(p)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const FONT = 'Tajawal, Tahoma, sans-serif';
const D2R = Math.PI / 180;
const invis = () => new THREE.MeshBasicMaterial({ visible: false });

/** لافتة نصية عربية */
function textSprite(text, { size = .3, color = '#1d3b4a', bg = null, stroke = '#ffffff', weight = 800, pad = 14, tag = false } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 64;
  g.font = `${weight} ${fs}px ${FONT}`; const w = Math.ceil(g.measureText(text).width) + pad * 2; c.width = w; c.height = fs * 1.5;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const draw = () => { g.clearRect(0, 0, c.width, c.height); g.font = `${weight} ${fs}px ${FONT}`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, c.width - 4, c.height - 4, 22); g.fill(); }
    if (stroke) { g.lineWidth = 10; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(text, c.width / 2, c.height / 2 + 4); }
    g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + 4); t.needsUpdate = true; };
  draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  sp.scale.set(size * c.width / c.height, size, 1); sp.renderOrder = 5; sp.userData.tag = tag; return sp;
}
/** هالة مضيئة */
function glow(color = '#ffcc55', size = 2, alpha = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, color); gr.addColorStop(.35, color + 'aa'); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: alpha, blending: THREE.AdditiveBlending }));
  sp.scale.setScalar(size); return sp;
}
/** خامة مضاءة بالشمس: ضوء من موضع الشمس (نقطي) أو اتجاه ثابت، مع جانب ليلي مظلم */
function sunLit({ map = null, color = '#ffffff', sun = new THREE.Vector3(0, 0, 0), dir = null, amb = .1, nightTint = '#0b1630' } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, useMap: { value: !!map }, col: { value: new THREE.Color(color) }, sun: { value: sun }, sdir: { value: dir || new THREE.Vector3(1, 0, 0) }, useDir: { value: !!dir }, amb: { value: amb }, night: { value: new THREE.Color(nightTint) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform sampler2D map; uniform bool useMap; uniform vec3 col; uniform vec3 sun; uniform vec3 sdir; uniform bool useDir; uniform float amb; uniform vec3 night; varying vec2 vUv; varying vec3 vN; varying vec3 vP;' +
      'void main(){ vec3 base = useMap ? texture2D(map,vUv).rgb : col; vec3 L = useDir ? normalize(sdir) : normalize(sun - vP); float d = dot(normalize(vN), L); float k = smoothstep(-0.08, 0.18, d);' +
      ' vec3 c = base*(amb + 1.05*k) + night*(1.0-k)*0.35; gl_FragColor = vec4(pow(c, vec3(1.0/2.2)), 1.0); }'
  });
}
/** حلقة مدار */
function orbitRing(r, color = '#9fc7e8', opacity = .55) {
  const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity })); return l;
}
/** خطوط على الكرة: دائرة عرض أو نصف دائرة طول */
function latLine(lat, r, color, width = .012) {
  const rr = r * Math.cos(lat * D2R), y = r * Math.sin(lat * D2R);
  const t = new THREE.Mesh(new THREE.TorusGeometry(rr, width, 6, 160), new THREE.MeshBasicMaterial({ color })); t.rotation.x = Math.PI / 2; t.position.y = y; return t;
}
function lonLine(lon, r, color, width = .012) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, width, 6, 160, Math.PI), new THREE.MeshBasicMaterial({ color })); t.rotation.z = -Math.PI / 2; t.rotation.y = lonRot(lon); return t;
}
// خريطة الكتاب: الطول -180 عند u=0؛ في SphereGeometry تكون u=0 عند -x… نضبط الدوران ليقابل خط جرينتش محور +z
const lonRot = lon => (lon - 90) * D2R;
function llPos(lon, lat, r) { const a = lon * D2R, b = lat * D2R; return new THREE.Vector3(r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)); }
/** كرة أرضية بخريطة الكتاب، خط جرينتش يقابل +z */
function earthSphere(r, material) { const g = new THREE.SphereGeometry(r, 96, 64); const m = new THREE.Mesh(g, material); m.rotation.y = -Math.PI / 2; return m; }
function earthMat(o = {}) { return sunLit(Object.assign({ map: loadTex('models/world.webp') }, o)); }
/** قمر بخامة مرسومة */
function moonTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#b9b6b0'; g.fillRect(0, 0, 256, 128);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 160; i++) { const x = r() * 256, y = r() * 128, rad = r() * 9 + 1; g.fillStyle = `rgba(${90 + r() * 40},${88 + r() * 40},${85 + r() * 40},${.25 + r() * .3})`; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function bandTex(cols, n = 14, seed = 3) { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const y0 = i * 256 / n; g.fillRect(0, y0, 64, 256 / n + 1); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${r() * .08})`; g.fillRect(0, r() * 256, 64, r() * 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* ═════════ ١) المجموعة الشمسية ═════════ */
function solarModel(api) {
  const root = new THREE.Group(); const sunPos = new THREE.Vector3(0, 0, 0);
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(.62, 48, 32), new THREE.MeshBasicMaterial({ color: '#ffb22e' })); root.add(sunM);
  const sg = glow('#ffb43a', 2.6); root.add(sg); const sg2 = glow('#fff2b0', 1.3); root.add(sg2);
  const P = [
    ['mercury', 'عُطارِد', 1.05, .07, { color: '#9a958e' }, 'أقرب الكواكب إلى الشمس (الأول في شكل الكتاب ص ١١٤).'],
    ['venus', 'الزُّهَرة', 1.38, .11, { map: bandTex(['#e9c98a', '#dcb877', '#f0d59c']) }, 'الكوكب الثاني من الشمس.'],
    ['earth', 'الأرض', 1.75, .13, { map: loadTex('models/world.webp') }, 'الكوكب الثالث من الشمس، وهو جزء من المجموعة الشمسية التي خلقها الله عز وجل، وجعل الإنسان فيه ليعمره ويستفيد منه.'],
    ['mars', 'المِرِّيخ', 2.1, .1, { map: bandTex(['#c4572d', '#b44a25', '#d06a3b']) }, 'الكوكب الرابع من الشمس.'],
    ['jupiter', 'المُشتَري', 2.65, .3, { map: bandTex(['#d9b38a', '#b98b63', '#efd9bb', '#a8774f', '#e5c9a3'], 16) }, 'الكوكب الخامس من الشمس، وأكبر الكواكب حجمًا (إثراء).'],
    ['saturn', 'زُحَل', 3.25, .25, { map: bandTex(['#e6cf98', '#d4b97f', '#efe0b5'], 12) }, 'الكوكب السادس من الشمس، وتحيط به حلقات.'],
    ['uranus', 'أورانوس', 3.75, .17, { color: '#8fd3e8' }, 'الكوكب السابع من الشمس.'],
    ['neptune', 'نِبتون', 4.2, .16, { color: '#3f6fd9' }, 'الكوكب الثامن من الشمس.']];
  const planets = [], parts = [];
  parts.push({ id: 'sun', name: 'الشمس', info: 'نجم في مركز المجموعة الشمسية، تدور حوله الكواكب، ويصل منه الضوء والحرارة إلى الأرض.', objs: [sunM], at: (() => { const a = new THREE.Object3D(); a.position.set(0, .85, 0); root.add(a); return a; })() });
  P.forEach(([id, name, R, rad, o, info], i) => {
    root.add(orbitRing(R, id === 'earth' ? '#4fc3f7' : '#9fb7cf', id === 'earth' ? .9 : .45));
    const g = new THREE.Group(); root.add(g);
    const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 40, 28), sunLit(Object.assign({ sun: sunPos, amb: .18 }, o))); g.add(m);
    if (id === 'earth') m.rotation.z = .41;
    if (id === 'saturn') { const rg = new THREE.RingGeometry(rad * 1.35, rad * 2.2, 64); const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#d8c38f', side: THREE.DoubleSide, transparent: true, opacity: .8 })); ring.rotation.x = Math.PI / 2 - .45; g.add(ring); }
    const lab = textSprite(name, { tag: true, size: .16, color: id === 'earth' ? '#0b6b9e' : '#16324a' }); lab.position.y = rad + .14; g.add(lab);
    const at = new THREE.Object3D(); at.position.y = rad + .05; g.add(at);
    const ang = -0.6 - i * 0.62; planets.push({ g, m, R, ang, sp: .55 / Math.pow(R, 1.5) });
    parts.push({ id, name, info: `${info} ترتيبه من الشمس: ${AR(i + 1)}.`, objs: [m], at });
  });
  let run = true, speed = 1;
  const place = () => planets.forEach(p => p.g.position.set(Math.cos(p.ang) * p.R, 0, Math.sin(p.ang) * p.R));
  place();
  return {
    root, parts,
    update(dt) { sg.scale.setScalar(2.6 + Math.sin(performance.now() / 500) * .08); if (run) planets.forEach(p => { p.ang += dt * p.sp * speed; p.m.rotation.y += dt * 1.5; }); place(); },
    cam: { pos: [0, 4.2, 6.2], target: [0, 0, 0] }, inpage: { pos: [0, 2.2, 8.5], target: [0, 0, 0] }, fit: 1,
    controls: [
      { type: 'button', label: 'إيقاف الحركة', toggle: true, on: v => { run = !v; } },
      { type: 'seg', label: 'السرعة', options: ['بطيئة', 'سريعة'], value: 0, on: i => { speed = i ? 4 : 1; } },
      { type: 'button', label: 'أين الأرض؟', on: () => { api.select('earth'); api.toast('الأرض هي الكوكب الثالث من الشمس، بعد عطارد والزهرة.'); } }
    ],
    quiz: [{ q: 'المس الكوكب الذي نعيش عليه.', a: 'earth' }, { q: 'المس أقرب الكواكب إلى الشمس.', a: 'mercury' }, { q: 'المس الكوكب الذي تحيط به حلقات.', a: 'saturn' }, { q: 'المس الشمس.', a: 'sun' }, { q: 'المس الكوكب الرابع من الشمس.', a: 'mars' }, { q: 'المس آخر الكواكب بعدًا عن الشمس.', a: 'neptune' }]
  };
}

/* ═════════ ٢) دوران الأرض حول محورها: الليل والنهار ═════════ */
function dayNightModel(api) {
  const root = new THREE.Group();
  const sunDir = new THREE.Vector3(1, 0, .25).normalize();
  const tilt = new THREE.Group(); tilt.rotation.z = -23.5 * D2R; root.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const earth = earthSphere(1.2, earthMat({ dir: sunDir, amb: .06 })); spin.add(earth);
  const axis = mesh(new THREE.CylinderGeometry(.02, .02, 3.3, 10), new THREE.MeshBasicMaterial({ color: '#8a8f98' })); tilt.add(axis);
  // الشمس في جهة الضوء
  const sun = new THREE.Group(); sun.position.copy(sunDir.clone().multiplyScalar(3.4)); root.add(sun);
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(.35, 32, 20), new THREE.MeshBasicMaterial({ color: '#ffb22e' })); sun.add(sunM); sun.add(glow('#ffb43a', 1.6));
  for (let i = -2; i <= 2; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.4, 6), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: .55 })); a.rotation.z = Math.PI / 2; a.position.set(2.05, i * .35, i * .09); root.add(a); }
  const dayL = textSprite('نهار', { tag: true, size: .26, color: '#b36b00' }); dayL.position.set(1.1, 1.45, .3); root.add(dayL);
  const nightL = textSprite('ليل', { tag: true, size: .26, color: '#ffffff', stroke: '#13294b' }); nightL.position.set(-1.1, 1.45, -.3); root.add(nightL);
  const axL = textSprite('محور الأرض المائل', { tag: true, size: .18 }); axL.position.set(.9, 1.85, 0); tilt.add(axL);
  const ksaA = new THREE.Object3D(); ksaA.position.copy(llPos(45, 24, 1.22)); spin.add(ksaA);
  const pin = mesh(new THREE.SphereGeometry(.05, 16, 12), new THREE.MeshBasicMaterial({ color: '#1f9a4a' })); ksaA.add(pin);
  const dayHalf = new THREE.Mesh(new THREE.SphereGeometry(1.215, 32, 16, -Math.PI / 2, Math.PI), invis()); dayHalf.lookAt(sunDir); root.add(dayHalf);
  const nightHalf = new THREE.Mesh(new THREE.SphereGeometry(1.215, 32, 16, Math.PI / 2, Math.PI), invis()); nightHalf.lookAt(sunDir); root.add(nightHalf);
  const anc = p => { const a = new THREE.Object3D(); a.position.set(...p); root.add(a); return a; };
  const parts = [
    { id: 'day', name: 'نهار', info: 'الجزء المواجه للشمس من الأرض يكون فيه نهار.', objs: [dayHalf], at: anc([1.05, .6, .4]) },
    { id: 'night', name: 'ليل', info: 'الجزء البعيد عن الشمس يكون فيه ليل؛ فالشمس لا تضيء الكرة الأرضية كلها في وقت واحد.', objs: [nightHalf], at: anc([-1.05, .6, -.4]) },
    { id: 'axis', name: 'محور الأرض المائل', info: 'تدور الأرض حول محورها، وينتج عن ذلك تعاقب الليل والنهار.', objs: [axis], at: anc([0, 1.7, 0]) },
    { id: 'sun', name: 'الشمس', info: 'تمد الشمس الأرض بالضوء والحرارة.', objs: [sunM], at: sun },
    { id: 'ksa', name: 'وطني', info: 'تابع موقع وطني وهو ينتقل من النهار إلى الليل مع دوران الأرض حول محورها.', objs: [pin], at: ksaA }];
  let run = true, sp = .5;
  return {
    root, parts,
    update(dt) { if (run) spin.rotation.y += dt * sp; },
    cam: { pos: [0, .8, 6], target: [.6, 0, 0] }, inpage: { pos: [0, .5, 7], target: [.7, 0, 0] }, fit: .95,
    controls: [
      { type: 'button', label: 'إيقاف الدوران', toggle: true, on: v => { run = !v; } },
      { type: 'seg', label: 'السرعة', options: ['بطيئة', 'سريعة'], value: 0, on: i => { sp = i ? 2 : .5; } },
      { type: 'button', label: 'تابع وطني', on: () => { api.select('ksa'); api.toast('راقب النقطة الخضراء: تدخل النهار ثم الليل في كل دورة كاملة للأرض حول محورها.'); } }
    ],
    quiz: [{ q: 'المس الجزء الذي فيه نهار.', a: 'day' }, { q: 'المس الجزء الذي فيه ليل.', a: 'night' }, { q: 'المس محور الأرض.', a: 'axis' }, { q: 'المس مصدر الضوء.', a: 'sun' }]
  };
}

/* ═════════ ٣) دوران الأرض حول الشمس: الفصول الأربعة ═════════ */
function seasonsModel(api) {
  const root = new THREE.Group(); const sunPos = new THREE.Vector3();
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(.45, 40, 28), new THREE.MeshBasicMaterial({ color: '#ffb22e' })); root.add(sunM); root.add(glow('#ffb43a', 2.2));
  const R = 2.4; root.add(orbitRing(R, '#e05a3a', .8));
  const S = [['winter', 'الشتاء', '٢٢ ديسمبر – ٢٠ مارس', '#5aa9e6'], ['spring', 'الربيع', '٢١ مارس – ٢٠ يونيو', '#58b15a'], ['summer', 'الصيف', '٢١ يونيو – ٢٢ سبتمبر', '#f2a13a'], ['autumn', 'الخريف', '٢٣ سبتمبر – ٢١ ديسمبر', '#c9792f']];
  const parts = [{ id: 'sun', name: 'الشمس', info: 'تدور الأرض حول الشمس في ٣٦٥ يومًا و٦ ساعات، وتنتج عن ذلك الفصول الأربعة.', objs: [sunM], at: (() => { const a = new THREE.Object3D(); a.position.y = .7; root.add(a); return a; })() }];
  const marks = [];
  S.forEach(([id, n, d, c], i) => { const a = Math.PI / 2 + i * Math.PI / 2; const p = new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R);
    const mk = mesh(new THREE.SphereGeometry(.09, 16, 12), new THREE.MeshBasicMaterial({ color: c }), [p.x, -.32, p.z]); root.add(mk); marks.push(mk);
    const l = textSprite(n, { tag: true, size: .22, color: '#ffffff', stroke: null, bg: c }); l.position.set(p.x * 1.3, .55, p.z * 1.3); root.add(l);
    parts.push({ id, name: 'فصل ' + n, info: `فصل ${n} (${d}) كما في الكتاب ص ١٢٤. ويكون المناخ والفصول في نصف الكرة الجنوبي على العكس من نصفها الشمالي.`, objs: [mk], at: l }); });
  const eg = new THREE.Group(); root.add(eg); const tilt = new THREE.Group(); tilt.rotation.z = -23.5 * D2R; eg.add(tilt);
  const earth = earthSphere(.32, earthMat({ sun: sunPos, amb: .1 })); tilt.add(earth);
  tilt.add(mesh(new THREE.CylinderGeometry(.008, .008, .95, 8), new THREE.MeshBasicMaterial({ color: '#555' })));
  parts.push({ id: 'earth', name: 'الأرض', info: 'تدور الأرض حول الشمس على محور مائل، فتتعاقب الفصول الأربعة: الشتاء والربيع والصيف والخريف.', objs: [earth], at: eg });
  let ang = Math.PI / 2, run = true, tgt = null;
  const now = () => { const k = (((ang - Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return Math.floor((k + Math.PI / 4) / (Math.PI / 2)) % 4; };
  return {
    root, parts,
    update(dt) { if (tgt !== null) { const d = tgt - ang; ang += d * Math.min(1, dt * 3); if (Math.abs(d) < .01) tgt = null; } else if (run) ang += dt * .35; eg.position.set(Math.cos(ang) * R, 0, Math.sin(ang) * R); earth.rotation.y += dt * 3; marks.forEach((m, i) => m.scale.setScalar(i === now() ? 1.6 : 1)); },
    cam: { pos: [0, 3.6, 5.2], target: [0, 0, 0] }, inpage: { pos: [0, 3.2, 6.2], target: [0, 0, 0] }, fit: 1,
    controls: [
      { type: 'button', label: 'إيقاف الدوران', toggle: true, on: v => { run = !v; tgt = null; } },
      { type: 'seg', label: 'الفصل', options: S.map(s => s[1]), value: 0, on: i => { run = false; let t = Math.PI / 2 + i * Math.PI / 2; while (t < ang - Math.PI) t += Math.PI * 2; tgt = t; api.select(S[i][0]); } }
    ],
    quiz: [{ q: 'المس فصل الصيف.', a: 'summer' }, { q: 'المس فصل الشتاء.', a: 'winter' }, { q: 'المس الكوكب الذي يدور حول الشمس.', a: 'earth' }, { q: 'المس فصل الربيع.', a: 'spring' }]
  };
}

/* ═════════ ٤) دوران القمر حول الأرض: أوجه القمر ═════════ */
function moonModel(api) {
  const root = new THREE.Group(); const sunDir = new THREE.Vector3(1, 0, 0);
  const earth = earthSphere(.7, earthMat({ dir: sunDir, amb: .08 })); root.add(earth);
  const R = 2.1; root.add(orbitRing(R, '#7fa6c9', .7));
  const sunL = textSprite('← ضوء الشمس', { size: .2, color: '#b36b00' }); sunL.position.set(3.1, .9, 0); root.add(sunL);
  for (let i = -3; i <= 3; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1.2, 6), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: .5 })); a.rotation.z = Math.PI / 2; a.position.set(3.4, i * .28, i * .3); root.add(a); }
  const mt = moonTex(); const moon = new THREE.Mesh(new THREE.SphereGeometry(.22, 40, 28), sunLit({ map: mt, dir: sunDir, amb: .03 })); root.add(moon);
  // أطوار القمر في شكل الكتاب (ص ١٢٦): القمر الجديد بين الأرض والشمس
  const PH = [[0, 'new', 'قمر جديد (المحاق)', 'اليوم ٢٩ / بداية الشهر: يختفي القمر في طور المحاق ثم يظهر القمر الوليد معلنًا بداية شهر جديد.'], [90, 'first', 'الربع الأول', 'اليوم ٧: يظهر نصف القمر مضيئًا.'], [180, 'full', 'قمر كامل (البدر)', 'اليوم ١٤ / منتصف الشهر: نراه بصورته الدائرية الكاملة.'], [270, 'third', 'الربع الثالث', 'اليوم ٢١: يظهر النصف الآخر مضيئًا.']];
  const parts = [{ id: 'earth', name: 'الأرض', info: 'يدور القمر حول الأرض مرة كل شهر؛ فينتج عن ذلك الشهر القمري.', objs: [earth], at: (() => { const a = new THREE.Object3D(); a.position.y = .85; root.add(a); return a; })() },
    { id: 'moon', name: 'القمر', info: 'جرم سماوي تابع للأرض غير مضيء، يعكس لنا ضوء الشمس، ولا نرى منه سوى الجهة المضيئة.', objs: [moon], at: moon }];
  const pos = d => { const a = d * D2R; return new THREE.Vector3(Math.cos(a) * R, 0, -Math.sin(a) * R); };
  PH.forEach(([d, id, n, info]) => { const p = pos(d); const mk = mesh(new THREE.SphereGeometry(.06, 12, 10), new THREE.MeshBasicMaterial({ color: '#e7c35a' }), [p.x, 0, p.z]); root.add(mk);
    const l = textSprite(n, { tag: true, size: .17 }); l.position.set(p.x * 1.32, .42, p.z * 1.32); root.add(l); parts.push({ id, name: n, info, objs: [mk], at: l }); });
  let ang = 30, run = true, tgt = null;
  const label = () => { const a = ((ang % 360) + 360) % 360; return a < 22 || a > 338 ? 'المحاق' : a < 68 ? 'الهلال (أول الشهر)' : a < 112 ? 'التربيع الأول' : a < 158 ? 'الأحدب' : a < 202 ? 'البدر' : a < 248 ? 'الأحدب' : a < 292 ? 'التربيع الأخير' : 'الهلال (آخر الشهر)'; };
  const phL = textSprite('', { size: .2, color: '#ffffff', stroke: null, bg: '#1a74b8' }); root.add(phL); let lastL = '';
  return {
    root, parts,
    update(dt) { if (tgt !== null) { const d = tgt - ang; ang += d * Math.min(1, dt * 3); if (Math.abs(d) < .3) tgt = null; } else if (run) ang += dt * 14;
      moon.position.copy(pos(ang)); moon.rotation.y = -ang * D2R; earth.rotation.y += dt * .3;
      const L = label(); if (L !== lastL) { lastL = L; root.remove(phL); const n = textSprite('الوجه الآن: ' + L, { size: .2, color: '#ffffff', stroke: null, bg: '#1a74b8' }); n.position.set(0, -1.15, 0); root.add(n); phL.visible = false; if (this._l) root.remove(this._l); this._l = n; } },
    cam: { pos: [0, 4.2, 3.6], target: [.3, 0, 0] }, inpage: { pos: [0, 4.6, 4.2], target: [.2, -.1, 0] }, fit: 1,
    controls: [
      { type: 'button', label: 'إيقاف الدوران', toggle: true, on: v => { run = !v; tgt = null; } },
      { type: 'seg', label: 'انتقل إلى', options: ['المحاق', 'التربيع الأول', 'البدر', 'التربيع الأخير'], value: 0, on: i => { run = false; let t = i * 90; while (t < ang - 180) t += 360; tgt = t; api.select(['new', 'first', 'full', 'third'][i]); } }
    ],
    quiz: [{ q: 'المس موضع القمر عندما يكون بدرًا.', a: 'full' }, { q: 'المس موضع القمر في المحاق (القمر الجديد).', a: 'new' }, { q: 'المس القمر.', a: 'moon' }, { q: 'المس موضع الربع الأول.', a: 'first' }]
  };
}

/* ═════════ ٥) كسوف الشمس وخسوف القمر ═════════ */
function eclipseModel(api) {
  const root = new THREE.Group(); const sunPos = new THREE.Vector3(-3.2, 0, 0);
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(.85, 40, 28), new THREE.MeshBasicMaterial({ color: '#ffa526' })); sunM.position.copy(sunPos); root.add(sunM);
  const sg = glow('#ffb43a', 3); sg.position.copy(sunPos); root.add(sg);
  const earth = earthSphere(.6, earthMat({ sun: sunPos, amb: .08 })); root.add(earth);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(.17, 32, 24), sunLit({ map: moonTex(), sun: sunPos, amb: .05 })); root.add(moon);
  const cone = (len, r0, r1) => { const g = new THREE.CylinderGeometry(r0, r1, len, 40, 1, true); g.rotateZ(Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0b1a33', transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false })); };
  const moonSh = cone(1.2, .17, .02); root.add(moonSh); const earthSh = cone(2.4, .6, .08); root.add(earthSh);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 3.6, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false })); beam.rotation.z = Math.PI / 2; beam.position.x = -1.2; root.add(beam);
  const lS = textSprite('الشمس', { tag: true, size: .24 }); lS.position.set(-3.2, 1.1, 0); root.add(lS);
  const lE = textSprite('الأرض', { tag: true, size: .2 }); root.add(lE); const lM = textSprite('القمر', { tag: true, size: .18 }); root.add(lM);
  const title = textSprite('كسوف الشمس', { size: .28, color: '#ffffff', stroke: null, bg: '#1a74b8' }); title.position.set(0, 1.45, 0); root.add(title);
  const title2 = textSprite('خسوف القمر', { size: .28, color: '#ffffff', stroke: null, bg: '#7a3fb0' }); title2.position.set(0, 1.45, 0); root.add(title2);
  let mode = 0, k = 0;
  const parts = [
    { id: 'sun', name: 'الشمس', info: 'مصدر الضوء؛ والقمر جرم غير مضيء يعكس ضوءها.', objs: [sunM], at: lS },
    { id: 'earth', name: 'الأرض', info: 'في كسوف الشمس يقع ظل القمر على جزء من الأرض، وفي خسوف القمر تتوسط الأرض بين الشمس والقمر فيقع ظلها عليه.', objs: [earth], at: lE },
    { id: 'moon', name: 'القمر', info: 'في الكسوف يتوسط القمر بين الشمس والأرض، وفي الخسوف يكون القمر بدرًا خلف الأرض فيبدو مظلمًا.', objs: [moon], at: lM }];
  function setK(v) { k = v; // 0 = كسوف، 1 = خسوف
    const xm = lerp(-1.15, 1.5, k); moon.position.set(xm, 0, 0); lM.position.set(xm, .42, 0);
    earth.position.set(lerp(.4, 0, k), 0, 0); lE.position.set(earth.position.x, .85, 0);
    moonSh.position.set(xm + .6, 0, 0); moonSh.visible = k < .5; earthSh.position.set(1.2, 0, 0); earthSh.visible = k > .5;
    title.visible = k < .5; title2.visible = k >= .5; }
  setK(0);
  return {
    root, parts,
    update(dt) { earth.rotation.y += dt * .25; sg.scale.setScalar(3 + Math.sin(performance.now() / 500) * .1); },
    cam: { pos: [0, 1.6, 6.4], target: [-.6, 0, 0] }, inpage: { pos: [0, 1, 8], target: [-.6, 0, 0] }, fit: 1,
    controls: [
      { type: 'seg', label: 'الظاهرة', options: ['كسوف الشمس', 'خسوف القمر'], value: 0, on: i => { api.animate(setK, k, i, 1.4); api.toast(i ? 'خسوف القمر: احتجاب ضوء الشمس عن القمر عندما يكون بدرًا وتتوسط الأرض بينه وبين الشمس.' : 'كسوف الشمس: احتجاب ضوء الشمس عن جزء من الأرض عندما يتوسط القمر بينهما.'); } }
    ],
    quiz: [{ q: 'في كسوف الشمس، المس الجرم الذي يتوسط بين الشمس والأرض.', a: 'moon' }, { q: 'المس مصدر الضوء.', a: 'sun' }, { q: 'في خسوف القمر، المس الجرم الذي يقع ظله على القمر.', a: 'earth' }]
  };
}

/* ═════════ ٦) الكرة الأرضية: خطوط الطول ودوائر العرض / المناطق الزمنية / النطاقات الحرارية / موقع وطني ═════════ */
function globeLinesModel(api, variant = 0) {
  const root = new THREE.Group(); const G = new THREE.Group(); G.rotation.x = .25; root.add(G); const spin = new THREE.Group(); G.add(spin);
  const r = 1.3;
  const earth = earthSphere(r, earthMat({ dir: new THREE.Vector3(.6, .5, 1).normalize(), amb: .45 })); spin.add(earth);
  const parts = [], anc = (lon, lat, rr = r * 1.06) => { const a = new THREE.Object3D(); a.position.copy(llPos(lon, lat, rr)); spin.add(a); return a; };
  const camPos = new THREE.Vector3(); earth.onBeforeRender = (rd, s, c) => camPos.copy(c.position);
  const back = a => () => { const p = a.getWorldPosition(new THREE.Vector3()); const c = G.getWorldPosition(new THREE.Vector3()); return p.sub(c).normalize().dot(camPos.clone().sub(c).normalize()) < .1; };
  const add = (id, name, info, obj, at) => { spin.add(obj); const p = { id, name, info, objs: [obj], at }; p.hidden = back(at); parts.push(p); return obj; };
  let focus = 0;
  if (variant === 0) {
    for (let la = -75; la <= 75; la += 15) if (la) spin.add(latLine(la, r * 1.002, '#7da7c9', .004));
    for (let lo = 0; lo < 360; lo += 15) if (lo % 180) spin.add(lonLine(lo, r * 1.002, '#7da7c9', .004));
    add('equator', 'خط الاستواء', 'الخط الرئيس لدوائر العرض، ودرجته (صفر). دوائر العرض دوائر وهمية كاملة موازية له، وتضيق تدريجيًّا عند القطبين، وعددها ١٨٠ دائرة.', latLine(0, r * 1.004, '#e53935', .014), anc(20, 0));
    add('greenwich', 'خط جرينتش', 'الخط الرئيس لخطوط الطول، ودرجته (صفر). خطوط الطول أنصاف دوائر وهمية متساوية تتقاطع عند القطبين، وعددها ٣٦٠ خطًّا: ١٨٠ شرقًا و١٨٠ غربًا.', lonLine(0, r * 1.004, '#1e63c6', .014), anc(0, 35));
    add('cancer', 'مدار السرطان', 'يقع مدار السرطان في شمال خط الاستواء، ويمر بأرض وطني.', latLine(23.5, r * 1.004, '#f39c12', .009), anc(60, 23.5));
    add('capricorn', 'مدار الجدي', 'يقع مدار الجدي في جنوب خط الاستواء.', latLine(-23.5, r * 1.004, '#8e44ad', .009), anc(60, -23.5));
    const np = add('npole', 'القطب الشمالي', 'تلتقي عنده جميع خطوط الطول.', mesh(new THREE.SphereGeometry(.05, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0, r, 0]), anc(0, 90, r * 1.12));
    add('spole', 'القطب الجنوبي', 'تلتقي عنده جميع خطوط الطول.', mesh(new THREE.SphereGeometry(.05, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0, -r, 0]), anc(0, -90, r * 1.12));
    focus = 30;
  } else if (variant === 1) { // المناطق الزمنية
    for (let z = -12; z < 12; z++) { const lo = z * 15 - 7.5; const g = new THREE.SphereGeometry(r * 1.003, 6, 32, lo * D2R + Math.PI, 15 * D2R); g.rotateY(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: z % 2 ? '#f6b26b' : '#6fa8dc', transparent: true, opacity: .28, depthWrite: false })); spin.add(m); }
    for (let z = -11; z <= 12; z++) { const t = textSprite((z > 0 ? '+' : z < 0 ? '−' : '') + AR(Math.abs(z)), { size: .11, color: '#13324a' }); t.position.copy(llPos(z * 15, 8, r * 1.08)); spin.add(t); }
    add('greenwich', 'خط جرينتش (التوقيت صفر)', 'قُسّم الوقت إلى ٢٤ منطقة زمنية، كل منطقة تعادل ١٥ خطًّا طوليًّا (ساعة زمنية).', lonLine(0, r * 1.005, '#1e63c6', .014), anc(0, 40));
    add('east', 'شرق جرينتش (+)', 'يزداد التوقيت ساعة واحدة كلما اتجهنا شرق خط جرينتش بمقدار ١٥ خطًّا طوليًّا.', lonLine(90, r * 1.005, '#2e7d32', .01), anc(90, 40));
    add('west', 'غرب جرينتش (−)', 'ينقص التوقيت ساعة كلما اتجهنا غرب خط جرينتش بمقدار ١٥ خطًّا طوليًّا.', lonLine(-90, r * 1.005, '#c62828', .01), anc(-90, 40));
    const ksa = add('ksa', 'وطني (+٣ ساعات تقريبًا)', 'يقع وطني شرق خط جرينتش؛ فتوقيته يزيد على توقيت جرينتش (إثراء: ٣ ساعات).', mesh(new THREE.SphereGeometry(.05, 14, 10), new THREE.MeshBasicMaterial({ color: '#1f9a4a' }), llPos(45, 24, r * 1.01).toArray()), anc(45, 24));
    focus = 20;
  } else if (variant === 2) { // النطاقات الحرارية
    const band = (a, b, color, id, name, info, lo) => { const g = new THREE.SphereGeometry(r * 1.004, 96, 12, 0, Math.PI * 2, (90 - b) * D2R, (b - a) * D2R); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .42, depthWrite: false })); return add(id, name, info, m, anc(lo, (a + b) / 2)); };
    band(-23.5, 23.5, '#e53935', 'hot', 'المنطقة الحارة', 'تقع بين مداري السرطان والجدي، ويقع فيها وطني المملكة العربية السعودية (العروض المدارية الحارة).', 45);
    band(23.5, 66.5, '#43a047', 'ntemp', 'المنطقة المعتدلة الشمالية', 'من النطاقات المعتدلة على سطح الأرض.', 20);
    band(-66.5, -23.5, '#43a047', 'stemp', 'المنطقة المعتدلة الجنوبية', 'من النطاقات المعتدلة على سطح الأرض.', 20);
    band(66.5, 90, '#1e88e5', 'ncold', 'المنطقة الباردة الشمالية', 'نطاق بارد قرب القطب الشمالي.', 20);
    band(-90, -66.5, '#1e88e5', 'scold', 'المنطقة الباردة الجنوبية', 'نطاق بارد قرب القطب الجنوبي.', 20);
    focus = 35;
  } else { // موقع وطني فلكيًّا
    spin.add(latLine(16, r * 1.003, '#f39c12', .008)); spin.add(latLine(32, r * 1.003, '#f39c12', .008));
    spin.add(lonLine(34, r * 1.003, '#8e44ad', .008)); spin.add(lonLine(55, r * 1.003, '#8e44ad', .008));
    spin.add(latLine(0, r * 1.002, '#e53935', .008)); spin.add(lonLine(0, r * 1.002, '#1e63c6', .008));
    add('ksa', 'المملكة العربية السعودية', 'تقع بين دائرتي العرض ١٦° و٣٢° شمالًا تقريبًا، وبين خطي الطول ٣٤° و٥٥° شرقًا تقريبًا؛ أي في العروض المدارية الحارة، في أقصى الجنوب الغربي من قارة آسيا.', mesh(new THREE.SphereGeometry(.06, 14, 10), new THREE.MeshBasicMaterial({ color: '#1f9a4a' }), llPos(45, 24, r * 1.01).toArray()), anc(45, 24));
    add('lat', 'دائرتا العرض ١٦° و٣٢° شمالًا', 'يمتد وطني على أكثر من ١٦ درجة عرضية.', latLine(24, r * 1.004, '#f39c12', .001), anc(70, 32));
    add('lon', 'خطا الطول ٣٤° و٥٥° شرقًا', 'يقع وطني شرق خط جرينتش.', lonLine(44.5, r * 1.004, '#8e44ad', .001), anc(34, 5));
    add('asia', 'قارة آسيا', 'يقع وطني في أقصى الجنوب الغربي منها، في قلب قارات العالم الثلاث: آسيا وأوروبا وإفريقيا.', new THREE.Object3D(), anc(90, 45));
    focus = 45;
  }
  const lab = { 0: 'خطوط الطول ودوائر العرض', 1: 'المناطق الزمنية', 2: 'النطاقات الحرارية', 3: 'موقع وطني الفلكي' }[variant];
  const t = textSprite(lab, { size: .22, color: '#ffffff', stroke: null, bg: '#15445a' }); t.position.set(0, -1.75, 0); root.add(t);
  const stand = new THREE.Group(); root.add(stand); const brass = mat('#c89b3c', { metalness: .75, roughness: .3, clearcoat: .6 });
  stand.add(mesh(new THREE.CylinderGeometry(.03, .045, .4, 14), brass, [0, -1.5, 0])); stand.add(mesh(new THREE.CylinderGeometry(.5, .62, .12, 40), mat('#5a3b22', { roughness: .45, clearcoat: .8 }), [0, -1.68, 0]));
  let rot = -focus * D2R, auto = variant !== 3, tgt = null;
  return {
    root, parts,
    update(dt) { if (tgt !== null) { const d = tgt - rot; rot += d * Math.min(1, dt * 3); if (Math.abs(d) < .01) tgt = null; } else if (auto) rot -= dt * .18; spin.rotation.y = rot; },
    cam: { pos: [0, .5, 4.6], target: [0, -.1, 0] }, inpage: { pos: [0, .4, 5.4], target: [0, -.2, 0] }, fit: .95,
    controls: [
      { type: 'button', label: 'إيقاف الدوران', toggle: true, on: v => { auto = !v; tgt = null; } },
      { type: 'button', label: 'أين وطني؟', on: () => { auto = false; tgt = -45 * D2R; api.toast('يقع وطني المملكة العربية السعودية في جنوب غرب آسيا، شرق خط جرينتش وشمال خط الاستواء.'); } }
    ],
    quiz: variant === 0 ? [{ q: 'المس خط الاستواء.', a: 'equator' }, { q: 'المس خط جرينتش.', a: 'greenwich' }, { q: 'المس مدار السرطان.', a: 'cancer' }, { q: 'المس القطب الشمالي.', a: 'npole' }, { q: 'المس مدار الجدي.', a: 'capricorn' }]
      : variant === 1 ? [{ q: 'المس خط جرينتش.', a: 'greenwich' }, { q: 'المس الجهة التي يزداد فيها التوقيت.', a: 'east' }, { q: 'المس موقع وطني.', a: 'ksa' }]
      : variant === 2 ? [{ q: 'المس المنطقة التي يقع فيها وطني.', a: 'hot' }, { q: 'المس المنطقة المعتدلة الشمالية.', a: 'ntemp' }, { q: 'المس المنطقة الباردة الجنوبية.', a: 'scold' }]
      : [{ q: 'المس موقع وطني.', a: 'ksa' }, { q: 'المس القارة التي يقع فيها وطني.', a: 'asia' }]
  };
}

/* ═════════ ٧) مجسّم الإدريسي الفضي للكرة الأرضية ═════════ */
function idrisiModel(api) {
  const root = new THREE.Group(); const tex = loadTex('models/world.webp');
  const silver = new THREE.MeshPhysicalMaterial({ color: '#d9dde2', metalness: .95, roughness: .28, map: tex, bumpMap: tex, bumpScale: 1.2, clearcoat: .6 });
  const spin = new THREE.Group(); root.add(spin); const ball = earthSphere(1.2, silver); ball.position.y = .25; spin.add(ball);
  const ringM = mat('#b8892f', { metalness: .85, roughness: .3, clearcoat: .7 });
  const mer = new THREE.Mesh(new THREE.TorusGeometry(1.32, .03, 10, 120), ringM); mer.position.y = .25; root.add(mer);
  const hor = new THREE.Mesh(new THREE.TorusGeometry(1.36, .045, 10, 120), ringM); hor.rotation.x = Math.PI / 2; hor.position.y = .25; root.add(hor);
  root.add(mesh(new THREE.CylinderGeometry(.05, .08, .55, 16), ringM, [0, -1.15, 0])); root.add(mesh(new THREE.CylinderGeometry(.7, .85, .16, 48), mat('#4a2f1c', { roughness: .4, clearcoat: .8 }), [0, -1.45, 0]));
  const plate = textSprite('مجسّم الإدريسي للكرة الأرضية', { size: .18, color: '#ffffff', stroke: null, bg: '#7a5a22' }); plate.position.set(0, -1.75, 0); root.add(plate);
  const a1 = new THREE.Object3D(); a1.position.set(0, 1.55, 0); root.add(a1); const a2 = new THREE.Object3D(); a2.position.set(1.4, .25, 0); root.add(a2); const a3 = new THREE.Object3D(); a3.position.set(0, -1.3, .5); root.add(a3);
  const parts = [
    { id: 'globe', name: 'الكرة الفضية', info: 'نفّذ الإدريسي أول مجسّم للكرة الأرضية عندما طبّق معلومات الخرائط على كرة فضية وأهداها إلى الملك الصقلي، ويعد هذا المجسّم الأول من نوعه.', objs: [ball], at: a1 },
    { id: 'rings', name: 'الحلقات', info: 'حلقات حامل المجسّم (رسم توضيحي – إثراء).', objs: [mer, hor], at: a2 },
    { id: 'idrisi', name: 'محمد الإدريسي القرشي', info: 'العالم المسلم الذي أنشأ عام ٥٤٩هـ أول خريطة عالمية صحيحة في كتابه (نزهة المشتاق في اختراق الآفاق)، واستُعملت خرائطه ثلاثة قرون لدقتها.', objs: [plate], at: a3 }];
  let run = true;
  return { root, parts, update(dt) { if (run) ball.rotation.y += dt * .25; },
    cam: { pos: [0, .6, 4.8], target: [0, 0, 0] }, inpage: { pos: [0, .4, 5.6], target: [0, -.1, 0] }, fit: .95,
    controls: [{ type: 'button', label: 'إيقاف الدوران', toggle: true, on: v => { run = !v; } }],
    quiz: [{ q: 'المس الكرة الفضية التي صنعها الإدريسي.', a: 'globe' }, { q: 'المس اللوحة التي تحمل اسم صاحب المجسّم.', a: 'idrisi' }] };
}

/* ═════════ ٨) حقل نفط بحري (السفانية) وحقل بري (الغوار) ═════════ */
function oilModel(api) {
  const root = new THREE.Group();
  const seaG = new THREE.PlaneGeometry(6, 3.4, 60, 34); seaG.rotateX(-Math.PI / 2); const sea = new THREE.Mesh(seaG, new THREE.MeshPhysicalMaterial({ color: '#2f7fb6', roughness: .15, metalness: .1, clearcoat: 1, transparent: true, opacity: .92 })); sea.position.x = 1.2; root.add(sea);
  const sandG = new THREE.BoxGeometry(2.6, .2, 3.4); const sand = mesh(sandG, mat('#d9b37a', { roughness: .9 }), [-2.6, -.1, 0]); root.add(sand);
  // المنصة البحرية
  const plat = new THREE.Group(); plat.position.set(1.2, 0, 0); root.add(plat); const steel = mat('#9aa4ad', { metalness: .7, roughness: .35 }), yel = mat('#f2c230', { roughness: .4 }), red = mat('#d64532', { roughness: .4 });
  for (const [x, z] of [[-.6, -.5], [.6, -.5], [-.6, .5], [.6, .5]]) plat.add(mesh(new THREE.CylinderGeometry(.06, .08, 1.3, 12), yel, [x, .1, z]));
  plat.add(mesh(new THREE.BoxGeometry(1.6, .1, 1.3), steel, [0, .78, 0])); plat.add(mesh(new THREE.BoxGeometry(1.5, .08, 1.2), steel, [0, 1.12, 0]));
  plat.add(mesh(new THREE.BoxGeometry(.5, .3, .4), mat('#e8e8e4'), [-.4, .98, .3])); plat.add(mesh(new THREE.BoxGeometry(.4, .25, .5), mat('#2f6fa6'), [.35, .97, -.25]));
  const der = new THREE.Group(); der.position.set(.2, 1.16, .2); plat.add(der);
  for (const [x, z] of [[-.15, -.15], [.15, -.15], [-.15, .15], [.15, .15]]) { const l = mesh(new THREE.CylinderGeometry(.015, .02, 1.1, 6), red); l.position.set(x * .6, .55, z * .6); l.rotation.set(z * .25, 0, -x * .25); der.add(l); }
  const boom = mesh(new THREE.CylinderGeometry(.02, .02, .9, 8), steel, [-.95, 1.25, -.4], [0, 0, 1.0]); plat.add(boom);
  const flame = glow('#ff7a1a', .5); flame.position.set(-1.33, 1.5, -.4); plat.add(flame);
  const heli = mesh(new THREE.CylinderGeometry(.3, .3, .03, 24), mat('#3a7d44'), [.45, 1.2, .35]); plat.add(heli);
  // ناقلة
  const tank = new THREE.Group(); tank.position.set(2.8, .05, .9); root.add(tank);
  tank.add(mesh(new THREE.BoxGeometry(1.2, .22, .32), mat('#8b2f2a'), [0, .05, 0])); tank.add(mesh(new THREE.BoxGeometry(1.15, .06, .3), mat('#3f6b45'), [0, .18, 0])); tank.add(mesh(new THREE.BoxGeometry(.2, .22, .26), mat('#f1f1ee'), [-.48, .3, 0]));
  // حقل بري: مضخة
  const pj = new THREE.Group(); pj.position.set(-2.6, 0, 0); root.add(pj);
  pj.add(mesh(new THREE.BoxGeometry(.8, .08, .4), mat('#666'), [0, .04, 0])); pj.add(mesh(new THREE.CylinderGeometry(.03, .05, .7, 8), mat('#555'), [0, .4, 0]));
  const beamG = new THREE.Group(); beamG.position.set(0, .75, 0); pj.add(beamG); beamG.add(mesh(new THREE.BoxGeometry(1.0, .07, .08), mat('#e2b631'))); const head = mesh(new THREE.BoxGeometry(.12, .28, .1), mat('#e2b631'), [.5, -.1, 0]); beamG.add(head);
  pj.add(mesh(new THREE.CylinderGeometry(.18, .18, .06, 20), mat('#c0392b'), [-.35, .35, .1], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 3; i++) pj.add(mesh(new THREE.CylinderGeometry(.18, .18, .45, 20), mat('#e8e6e0', { metalness: .3 }), [-.6 + i * .45, .23, -1.0]));
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-2.2, .08, -.9), V(-1.2, .08, -.9), V(-.2, .02, -.9)]), 30, .035, 8), mat('#7d868f', { metalness: .6 })); root.add(pipe);
  const lS = textSprite('حقل بحري (السفّانية)', { size: .2, color: '#ffffff', stroke: null, bg: '#1a74b8' }); lS.position.set(1.2, 2.55, 0); root.add(lS);
  const lG = textSprite('حقل بري (الغَوَار)', { size: .2, color: '#ffffff', stroke: null, bg: '#8a5a1e' }); lG.position.set(-2.6, 1.4, 0); root.add(lG);
  const at = (x, y, z) => { const a = new THREE.Object3D(); a.position.set(x, y, z); root.add(a); return a; };
  const parts = [
    { id: 'offshore', name: 'حقل نفطي بحري', info: 'حقول مغمورة في المياه تسمّى حقولًا بحرية، والسَّفَّانية أكبر حقل نفطي بحري في العالم.', objs: [plat.children[4], plat.children[5], heli], at: at(1.2, 2.2, 0) },
    { id: 'onshore', name: 'حقل نفطي بري', info: 'حقول على اليابسة تسمّى حقولًا برية، والغَوَار أكبر حقل نفطي بري في العالم.', objs: [beamG.children[0], head], at: lG },
    { id: 'flare', name: 'الغاز المصاحب', info: 'يصاحب النفط الخام بعض الأملاح والغازات الحامضة والماء وشوائب أخرى تُزال في مرحلة المعالجة.', objs: [boom], at: flame },
    { id: 'tanker', name: 'ناقلة النفط (التصدير)', info: 'يُنقل النفط إلى موانئ التصدير أو محطات التكرير، ومن موانئ التصدير: رأس تنورة.', objs: tank.children, at: at(2.8, .6, .9) },
    { id: 'tanks', name: 'المعالجة والتكرير', info: 'المعالجة: تنقية النفط من الشوائب، ثم النقل إلى موانئ التصدير أو محطات التكرير.', objs: pj.children.slice(-3), at: at(-2.15, .7, -1.0) }];
  let t = 0;
  return { root, parts,
    update(dt) { t += dt; beamG.rotation.z = Math.sin(t * 1.6) * .25; flame.scale.setScalar(.45 + Math.sin(t * 9) * .06 + Math.random() * .04); tank.position.x = 2.8 + Math.sin(t * .3) * .25;
      const p = seaG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * 2 + t * 1.5) * .02 + Math.cos(z * 3 + t) * .015); } p.needsUpdate = true; },
    cam: { pos: [0, 2.4, 4.4], target: [0, .5, 0] }, inpage: { pos: [0, 1.8, 6.4], target: [0, .6, 0] }, fit: .9, fitPop: .8,
    controls: [{ type: 'seg', label: 'الحقل', options: ['البحري', 'البري'], value: 0, on: i => { api.select(i ? 'onshore' : 'offshore'); api.flyTo(i ? [-2.4, 2, 3.2] : [1.4, 2.6, 3.6], i ? [-2.6, .4, 0] : [1.2, .9, 0]); } }],
    quiz: [{ q: 'المس الحقل البحري.', a: 'offshore' }, { q: 'المس الحقل البري.', a: 'onshore' }, { q: 'المس الناقلة التي تنقل النفط للتصدير.', a: 'tanker' }] };
}

/** تخفي اللافتات المكرّرة مع أسماء الأجزاء عند رفع المجسّم (كاميرا 38°) وتبقيها على الصفحة */
function withTags(f) { return (api, v) => { const m = f(api, v); const tags = []; let host = null;
  m.root.traverse(o => { if (o.isSprite && o.userData.tag) tags.push(o); if (!host && o.isMesh && o.material && o.material.visible !== false) host = o; });
  if (tags.length && host) { let lifted = false; const prev = host.onBeforeRender; host.onBeforeRender = function (r, s, c, ...a) { lifted = Math.abs(c.fov - 38) < .5; if (prev) prev.call(this, r, s, c, ...a); };
    const up = m.update.bind(m); m.update = (dt, t) => { up(dt, t); tags.forEach(x => { x.visible = !lifted; }); }; }
  return m; }; }
export const BUILDERS0 = { solar: solarModel, daynight: dayNightModel, seasons: seasonsModel, moon: moonModel, eclipse: eclipseModel, globe: globeLinesModel, idrisi: idrisiModel, oil: oilModel };

export const BUILDERS = Object.fromEntries(Object.entries(BUILDERS0).map(([k, f]) => [k, withTags(f)]));

export const DEFS = [
 {
  "id": "solar",
  "build": "solar",
  "title": "المجموعة الشمسية",
  "lesson": "الدرس السابع عشر: الأرض",
  "page": 114,
  "cover": [
   142,
   731,
   879,
   1057
  ],
  "keep": [],
  "bg": "radial-gradient(circle at 40% 45%, #1d2d52 0, #0a1226 60%, #05080f 100%)"
 },
 {
  "id": "daynight",
  "build": "daynight",
  "title": "دوران الأرض حول محورها: تعاقب الليل والنهار",
  "lesson": "الدرس التاسع عشر: دوران الأرض",
  "page": 123,
  "cover": [
   365,
   560,
   625,
   880
  ],
  "keep": [],
  "bg": "radial-gradient(circle at 40% 45%, #1d2d52 0, #0a1226 60%, #05080f 100%)"
 },
 {
  "id": "seasons",
  "build": "seasons",
  "title": "دوران الأرض حول الشمس: الفصول الأربعة",
  "lesson": "الدرس التاسع عشر: دوران الأرض",
  "page": 124,
  "cover": [
   340,
   785,
   740,
   1055
  ],
  "keep": [],
  "bg": "radial-gradient(circle at 40% 45%, #1d2d52 0, #0a1226 60%, #05080f 100%)"
 },
 {
  "id": "moon",
  "build": "moon",
  "title": "دورة القمر حول الأرض وأوجه القمر",
  "lesson": "الدرس العشرون: دوران القمر حول الأرض",
  "page": 126,
  "cover": [
   125,
   655,
   560,
   1040
  ],
  "keep": [],
  "bg": "radial-gradient(circle at 40% 45%, #1d2d52 0, #0a1226 60%, #05080f 100%)"
 },
 {
  "id": "eclipse",
  "build": "eclipse",
  "title": "كسوف الشمس وخسوف القمر",
  "lesson": "الدرس العشرون: دوران القمر حول الأرض",
  "page": 129,
  "cover": [
   118,
   205,
   576,
   665
  ],
  "keep": [],
  "bg": "radial-gradient(circle at 40% 45%, #1d2d52 0, #0a1226 60%, #05080f 100%)"
 }
];
export const BUILD = BUILDERS;

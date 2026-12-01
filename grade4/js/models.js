// نماذج ثلاثية الأبعاد — الدراسات الاجتماعية، الصف الرابع، الجزء الأول
// كل الأسماء والمعلومات من الكتاب؛ ما ليس فيه موسوم «إثراء». الخرائط مأخوذة من صور صفحات الكتاب نفسه (models/*.webp).
import { THREE, mat, glass, mesh, tube, curve, anchor, V, terrain, strataTexture, fbm, tree, cloud, noiseTexture, smooth, lerp, clamp, ease, mergeGeos, proxy, organGeo, vesselGeo, creature, fbm3, twigs, reseed, srnd } from './kit3d.js';

const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const imgUrl = p => (window.__IMG && window.__IMG[p]) || p;
const loadTex = p => { const t = new THREE.TextureLoader().load(imgUrl(p)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const FONT = 'Tajawal, Tahoma, sans-serif';
/** لافتة نصية عربية (Sprite) تظهر في الصفحة أيضًا */
function textSprite(text, { size = .5, color = '#1d3b4a', bg = null, stroke = '#ffffff', weight = 800, pad = 14, ratio = 1 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 64;
  g.font = `${weight} ${fs}px ${FONT}`; const w = Math.ceil(g.measureText(text).width) + pad * 2; c.width = w; c.height = fs * 1.5;
  const draw = () => { g.clearRect(0, 0, c.width, c.height); g.font = `${weight} ${fs}px ${FONT}`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bg) { g.fillStyle = bg; const r = 22; g.beginPath(); g.roundRect(2, 2, c.width - 4, c.height - 4, r); g.fill(); }
    if (stroke) { g.lineWidth = 10; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(text, c.width / 2, c.height / 2 + 4); }
    g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + 4); t.needsUpdate = true; };
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  sp.scale.set(size * c.width / c.height * ratio, size, 1); sp.renderOrder = 5; sp.userData.glow = true; return sp;
}
/** لوحة نصية مسطّحة (لافتة مبنى) */
function signPlane(text, w, h, bg, fg = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const g = c.getContext('2d');
  const draw = () => { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.font = `800 ${Math.round(c.height * .62)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, c.width / 2, c.height / 2 + 3); t.needsUpdate = true; };
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }));
}
/** يكشف هل المجسّم معروض في النافذة المكبّرة (كاميرا 38°) أم على الصفحة (35°) — لإخفاء اللافتات المكرّرة مع أسماء الأجزاء */
function liftWatch(m) { const st = { lifted: false }; m.onBeforeRender = (r, s, c) => { st.lifted = Math.abs(c.fov - 38) < .5; }; return st; }
const invis = () => new THREE.MeshBasicMaterial({ visible: false }); // لا يُرسم، لكنه قابل للمس والتظليل
/** دمج أشكال بعد تحريكها: [[geo, [x,y,z], [rx,ry,rz]?, s?], ...] */
function mergeAt(list) { return mergeGeos(list.map(([g, p, r, s]) => { const q = g.clone(); if (s) (typeof s === 'number') ? q.scale(s, s, s) : q.scale(...s); if (r) { q.rotateX(r[0]); q.rotateY(r[1]); q.rotateZ(r[2]); } if (p) q.translate(...p); return q; })); }
/** شخص مبسّط (طالب بثوب أبيض كما في رسوم الكتاب) */
function person({ thobe = '#f7f7f4', skin = '#f0c9a0', hair = '#2a1c14', s = 1 } = {}) {
  const g = new THREE.Group();
  const prof = [[0, 0], [.2, 0], [.21, .2], [.19, .6], [.17, .9], [.2, 1.02], [.12, 1.1], [.07, 1.14], [0, 1.15]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = mesh(new THREE.LatheGeometry(prof, 28), mat(thobe, { roughness: .7, sheen: .6 })); g.add(body);
  const head = mesh(organGeo(.16, v => { v.y *= 1.12; }, 28, 20), mat(skin, { roughness: .6 }), [0, 1.33, 0]); g.add(head);
  const hairM = mesh(new THREE.SphereGeometry(.168, 28, 14, 0, Math.PI * 2, 0, Math.PI * .5), mat(hair, { roughness: .8 }), [-.012, 1.36, 0], [0, 0, .35]); hairM.scale.set(1, 1.05, 1.02); g.add(hairM);
  const eyeM = new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: .2 });
  for (const z of [-.06, .06]) g.add(mesh(new THREE.SphereGeometry(.022, 10, 8), eyeM, [.15, 1.35, z]));
  const armM = mat(thobe, { roughness: .7 }), handM = mat(skin);
  const armR = new THREE.Group(); armR.position.set(0, 1.0, .2); g.add(armR);
  armR.add(mesh(vesselGeo([[0, 0, 0], [.05, -.25, .03], [.08, -.48, .02]], .06, .05, 12, 10, .02), armM)); armR.add(mesh(new THREE.SphereGeometry(.055, 12, 10), handM, [.08, -.52, .02]));
  const armL = new THREE.Group(); armL.position.set(0, 1.0, -.2); g.add(armL);
  armL.add(mesh(vesselGeo([[0, 0, 0], [.05, -.25, -.03], [.08, -.48, -.02]], .06, .05, 12, 10, .02), armM)); armL.add(mesh(new THREE.SphereGeometry(.055, 12, 10), handM, [.08, -.52, -.02]));
  g.userData = { armR, armL, body, head }; g.scale.setScalar(s); return g;
}
/** سيارة صغيرة */
function car(color = '#e8a33a', s = 1) {
  const g = new THREE.Group(); const body = new THREE.Shape(); body.moveTo(-.5, 0); body.lineTo(.5, 0); body.lineTo(.52, .16); body.lineTo(.3, .2); body.lineTo(.16, .36); body.lineTo(-.26, .36); body.lineTo(-.42, .2); body.lineTo(-.52, .18); body.lineTo(-.5, 0);
  const geo = new THREE.ExtrudeGeometry(body, { depth: .4, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }); geo.translate(0, .08, -.2);
  g.add(mesh(geo, mat(color, { roughness: .3, clearcoat: 1, metalness: .2 })));
  const win = mesh(new THREE.BoxGeometry(.5, .13, .44), glass('#9fd3f0', .85), [-.05, .37, 0]); g.add(win);
  const wm = mat('#222', { roughness: .8 }); const wg = new THREE.CylinderGeometry(.1, .1, .08, 16); wg.rotateX(Math.PI / 2);
  g.add(mesh(mergeAt([[.3, .22], [-.3, .22], [.3, -.22], [-.3, -.22]].map(([x, z]) => [wg, [x, .1, z]])), wm));
  g.scale.setScalar(s); return g;
}
function truck(color = '#2f7fb8', cargo = '#e9e3d6', s = 1) {
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(.38, .42, .44), mat(color, { roughness: .35, clearcoat: .8 }), [.55, .33, 0]));
  g.add(mesh(new THREE.BoxGeometry(.06, .18, .4), glass('#9fd3f0', .85), [.74, .42, 0]));
  g.add(mesh(new THREE.BoxGeometry(1.0, .55, .48), mat(cargo, { roughness: .6 }), [-.18, .42, 0]));
  const wm = mat('#222', { roughness: .8 }); const wg = new THREE.CylinderGeometry(.1, .1, .08, 16); wg.rotateX(Math.PI / 2);
  g.add(mesh(mergeAt([.55, -.05, -.45].flatMap(x => [.24, -.24].map(z => [wg, [x, .1, z]]))), wm));
  g.scale.setScalar(s); return g;
}
function plane(color = '#f4f6f8', tail = '#1d8a5a', s = 1) {
  const g = new THREE.Group(); const fus = mesh(vesselGeo([[-1, 0, 0], [-.3, 0, 0], [.6, 0, 0], [.95, -.02, 0]], .13, .07, 30, 16, 0), mat(color, { roughness: .3, clearcoat: 1, metalness: .2 })); g.add(fus);
  g.add(mesh(new THREE.SphereGeometry(.13, 16, 12), mat(color, { roughness: .3, clearcoat: 1 }), [-1, 0, 0]));
  const wing = new THREE.Shape(); wing.moveTo(.15, 0); wing.lineTo(-.15, .9); wing.lineTo(-.32, .9); wing.lineTo(-.25, 0); const wg = new THREE.ExtrudeGeometry(wing, { depth: .03, bevelEnabled: false }); wg.rotateX(Math.PI / 2);
  const wl = mesh(wg, mat(color, { roughness: .35 }), [0, 0, 0]); g.add(wl); const wr = wl.clone(); wr.scale.z = -1; g.add(wr);
  const fin = new THREE.Shape(); fin.moveTo(.7, 0); fin.lineTo(.95, .4); fin.lineTo(1.02, .4); fin.lineTo(.95, 0); const fg = new THREE.ExtrudeGeometry(fin, { depth: .03, bevelEnabled: false }); fg.translate(0, 0, -.015); g.add(mesh(fg, mat(tail, { roughness: .4 })));
  for (const z of [-.35, .35]) g.add(mesh(new THREE.CylinderGeometry(.06, .06, .22, 12).rotateZ(Math.PI / 2), mat('#9aa4ad', { metalness: .5, roughness: .3 }), [-.05, -.1, z]));
  g.rotation.y = Math.PI; g.scale.setScalar(s); const w = new THREE.Group(); w.add(g); return w;
}
function ship(s = 1) {
  const g = new THREE.Group(); const hs = new THREE.Shape(); hs.moveTo(-1.2, .3); hs.lineTo(1.0, .3); hs.lineTo(1.35, .55); hs.lineTo(1.35, .6); hs.lineTo(-1.25, .6); hs.lineTo(-1.25, .3);
  const hull = new THREE.ExtrudeGeometry(hs, { depth: .55, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }); hull.translate(0, -.4, -.275);
  g.add(mesh(hull, mat('#b8332e', { roughness: .45, clearcoat: .6 }))); g.add(mesh(new THREE.BoxGeometry(2.55, .08, .6), mat('#2f3a44'), [0, .22, 0]));
  g.add(mesh(new THREE.BoxGeometry(.35, .45, .5), mat('#f2f2ee'), [-1.0, .45, 0])); g.add(mesh(new THREE.BoxGeometry(.37, .08, .4), glass('#7ec1e6', .9), [-1.0, .62, 0]));
  const cols = ['#d0463a', '#2f6fb2', '#2e9a5b', '#e0a32a', '#7a4ab0', '#c9c9c9'];
  const byC = {}; const cg = new THREE.BoxGeometry(.3, .18, .24); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) (byC[cols[(i * 3 + j + k * 2) % cols.length]] ||= []).push([cg, [-.6 + i * .32, .35 + k * .19, -.13 + j * .26]]);
  for (const [c, l] of Object.entries(byC)) g.add(mesh(mergeAt(l), mat(c, { roughness: .55 })));
  g.scale.setScalar(s); return g;
}
function box(w, h, d, color, o) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o)); }
/** مبنى بنوافذ */
function building(w, h, d, color, winColor = '#8ec5e8', rows = 3, cols = 3) {
  const g = new THREE.Group(); const b = mesh(new THREE.BoxGeometry(w, h, d), mat(color, { roughness: .7 }), [0, h / 2, 0]); g.add(b);
  const wm = mat(winColor, { roughness: .15, clearcoat: 1, bump: false }); const wl = [], wgeo = new THREE.BoxGeometry(w / cols * .55, h / (rows + .4) * .5, .02);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) wl.push([wgeo, [-w / 2 + (c + .5) * w / cols, (r + .6) * h / (rows + .4), d / 2 + .01]]);
  g.add(mesh(mergeAt(wl), wm));
  g.add(mesh(new THREE.BoxGeometry(w * 1.04, .05, d * 1.04), mat('#d9d4c8'), [0, h + .025, 0]));
  g.userData.main = b; return g;
}
/** نخلة */
function palm(s = 1) {
  const g = new THREE.Group(); const tr = mesh(vesselGeo([[0, 0, 0], [.03, .5, 0], [.06, 1.0, 0], [.04, 1.4, 0]], .07, .05, 24, 10, .12), mat('#8a6a44', { roughness: .95 })); g.add(tr);
  const lm = mat('#3f8a3a', { roughness: .7, side: THREE.DoubleSide }); const fr = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(V(Math.cos(a) * t * .75 + .04, 1.42 + Math.sin(t * 2.2) * .22 - t * t * .45, Math.sin(a) * t * .75)); }
    const c = curve(pts), seg = 16, pos = [], idx = []; for (let k = 0; k <= seg; k++) { const t = k / seg, p = c.getPointAt(t), tan = c.getTangentAt(t), side = V(-tan.z, 0, tan.x).normalize().multiplyScalar(.12 * Math.sin(Math.PI * Math.min(1, t * 1.2))); pos.push(p.x + side.x, p.y - .02, p.z + side.z, p.x - side.x, p.y - .02, p.z - side.z); if (k < seg) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); fr.push(gg); }
  g.add(mesh(mergeGeos(fr), lm));
  g.add(mesh(new THREE.SphereGeometry(.09, 10, 8), mat('#a0522d'), [.06, 1.36, .05]));
  g.scale.setScalar(s); return g;
}

/* ═════════ ١) العلم الوطني (ص ٢٤–٢٥) ═════════ */
function flagModel(api) {
  const root = new THREE.Group();
  const tex = loadTex('models/flag.webp');
  const FW = 2.4, FH = 1.6;
  let wind = 1, raise = 1;
  // قطعة قماش مرفرفة: x من −FW (الطرف الحر) إلى 0 (جهة السارية)
  const wave = (u, v, t, ph) => { const a = (1 - u); return wind * .24 * a * Math.sin(a * 7.5 - t * (2.2 + wind * 1.6) + v * 1.4 + ph) + wind * .05 * a * Math.sin(a * 13 - t * 4.1 + ph); };
  function cloth(u0, u1, v0, v1, material, nx, ny, dz) {
    const g = new THREE.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position, uv = g.attributes.uv, base = [];
    for (let i = 0; i < P.count; i++) { const u = lerp(u0, u1, uv.getX(i)), v = lerp(v0, v1, uv.getY(i)); base.push([u, v]); uv.setXY(i, u, v); }
    const m = new THREE.Mesh(g, material); m.userData.base = base; m.userData.dz = dz; m.castShadow = true; m.frustumCulled = false; return m;
  }
  function applyWave(m, t, ph) { const P = m.geometry.attributes.position, b = m.userData.base;
    for (let i = 0; i < P.count; i++) { const [u, v] = b[i]; const sag = (1 - u) * (1 - u) * .18 * (1.6 - wind) * .6; P.setXYZ(i, -FW * (1 - u) + (1 - u) * .05 * Math.cos(v * 3 + t), (v - 1) * FH - sag * (1 - v * .3), wave(u, v, t, ph) + m.userData.dz); }
    P.needsUpdate = true; m.geometry.computeVertexNormals(); }
  const clothM = new THREE.MeshPhysicalMaterial({ map: tex, side: THREE.DoubleSide, roughness: .75, sheen: .8, sheenColor: new THREE.Color('#bfe8cc'), sheenRoughness: .5 });
  const flags = [], poles = [], greens = [], shahadas = [], swords = [];
  function makeFlag(x, z, h, ph) {
    const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
    const pole = mesh(new THREE.CylinderGeometry(.045, .055, h, 18), mat('#8a5a32', { roughness: .5, clearcoat: .4 }), [0, h / 2, 0]); g.add(pole);
    const knob = mesh(new THREE.SphereGeometry(.1, 20, 14), mat('#f3b733', { roughness: .25, metalness: .6 }), [0, h + .08, 0]); g.add(knob);
    const holder = new THREE.Group(); g.add(holder); holder.userData.top = h - .02;
    const c = cloth(0, 1, 0, 1, clothM, 30, 18, 0); holder.add(c);
    const sh = cloth(.17, .83, .41, .78, invis(), 14, 6, .004); holder.add(sh);
    const sw = cloth(.26, .76, .24, .36, invis(), 12, 2, .004); holder.add(sw);
    flags.push({ holder, ph, meshes: [c, sh, sw], h }); poles.push(pole, knob); greens.push(c); shahadas.push(sh); swords.push(sw);
    return g;
  }
  makeFlag(-2.15, 0, 4.1, 0); makeFlag(4.4, -.2, 4.1, 1.7);
  // الأرض (ربوة عشبية كما في رسم الكتاب)
  const gg = new THREE.CircleGeometry(4.6, 64); gg.rotateX(-Math.PI / 2); { const P = gg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, .12 * Math.exp(-(x * x + z * z) / 8) - .02); } gg.computeVertexNormals(); }
  const ground = mesh(gg, mat('#e9e27a', { roughness: .95 }), [1.1, 0, 0]); ground.scale.set(1.35, 1, .42); root.add(ground);
  for (const [x, z] of [[-2.15, 0], [4.4, -.2]]) root.add(mesh(new THREE.CylinderGeometry(.22, .3, .16, 24), mat('#cfc6b4', { roughness: .8 }), [x, .08, z]));
  const parts = [
    { id: 'flag', name: 'العلم', info: 'هو رمز الدولة وهُويّتها، نراه مرفوعًا على المدارس والميادين والوزارات والسفارات السعودية في الخارج. وعلم وطني لونه أخضر.', objs: greens, at: anchor(flags[0].holder, [-FW * .85, -FH * .15, .1]) },
    { id: 'shahada', name: 'كلمة التوحيد', info: 'في وسط العلم كلمة التوحيد (لا إله إلا الله محمد رسول الله)؛ ولذلك لا يُنكَّس العلم السعودي أبدًا.', objs: shahadas, at: anchor(flags[1].holder, [-FW * .5, -FH * .4, .12]) },
    { id: 'sword', name: 'السيف', info: 'تحت كلمة التوحيد سيف مسلول، يدل على العدل والقوة.', objs: swords, at: anchor(flags[0].holder, [-FW * .5, -FH * .72, .12]) },
    { id: 'pole', name: 'السارية', info: 'السارية: العمود الحامل للعلم.', objs: poles, at: anchor(root, [4.4, 1.4, -.2]) }
  ];
  const M = {
    root, parts,
    update(dt, t) { for (const f of flags) { f.holder.position.y = lerp(.9, f.h - .02, raise); for (const m of f.meshes) applyWave(m, t, f.ph); } },
    cam: { pos: [1.1, 2.6, 9.5], target: [1.1, 2.4, 0] }, inpage: { pos: [1.1, 2.2, 10], target: [1.1, 2.1, 0] }, pageBox: [-4.6, 0, -.4, 4.6, 4.3, .4], fit: .5, get fitPop() { return innerWidth < 700 ? 1.05 : .6; },
    controls: [
      { type: 'seg', label: 'الرياح', options: ['هادئة', 'معتدلة', 'قوية'], value: 1, on: k => { wind = [.35, 1, 1.5][k]; } },
      { type: 'button', label: 'تحية العلم: ارفع العلم', on: () => { api.animate(v => raise = v, 0, 1, 3.5); api.toast('يؤدي الطلبة تحية العلم السعودي (نشاط ١، ص ٢٤).'); } },
      { type: 'button', label: 'هل يُنكَّس العلم السعودي؟', on: () => { api.select('shahada'); api.toast('لا يُنكَّس العلم السعودي أبدًا؛ لاحتوائه على كلمة التوحيد. (تنكيس الأعلام: تُنزل الدول العلم إلى الثلث الأخير من السارية في حالة وفاة رئيس الدولة أو رئيس دولة صديقة أو وقوع كارثة.)'); } }
    ],
    quiz: [
      { q: 'المس كلمة التوحيد في العلم.', a: 'shahada' },
      { q: 'المس ما يدل على العدل والقوة في العلم.', a: 'sword' },
      { q: 'المس العمود الحامل للعلم.', a: 'pole' },
      { q: 'المس رمز الدولة وهويتها ذا اللون الأخضر.', a: 'flag' }
    ]
  };
  M.update(0, 0); return M;
}

/* ═════════ ٢) الكرة الأرضية: القارات والمحيطات وموقع وطني (ص ٦٨–٦٩) ═════════ */
// شبكة خلايا ٢°×٢° مشتقّة من خريطة العالم في الكتاب (ص ٦٨) وموقع المملكة من خريطة ص ٦٩/٨٠
const GRID_RLE = 'a99a99a99a99a99a99a16N6a99a49N38a99a42N11a2N25a56A2a83NaN7a3N26a60A2a68N4aNa4NaN8a10N20a38E2a15A11a62N5a3Na3N4aN6a11N17a37E2a12A19a2A2a55Na2N7a3N2a2N9a9N16a37Ea7A31aA9a23N13a2N16a2N4a2N3aN5a8N14a20E9a12E5A56a8N41a4N5a5N10a24E13a2E10A58p7N41p4N6t6N6t9E4t13E24A60p8N37p2N2p5N4t6N5t25E6pE19A59p8N36p8N3pt11N3t23E7tE20A48p2A6p13N5p6N23p8N4t2Nt34E7tpE18A42p4Ap4Ap20Np11N22p6N8t28E2t7E2t2E19A40p9A3p33N23p4N9t26E3t5E3t3E20A38p9A3p35N24pN12t23E2tE2t3E27A41p6A2p37N36t26E27A2E3A41p46N31t3N2t25E26A46p48N30t31E25A45p49N30t31E16pEp2E5A44p50N27t30E7t3E2tE6p6E4A42p4A2p46N26pt30E5t7EtE4A6pA44p54N25p2t30E5t10E2pA46p3A2p5Ap49N23p3t31E3t2F4t5p4A46p3Ap4A2p50N22p3t31F9t5p7EA42p6A2p53N19p5t30F12t3Fp6A43p5Ap56N17t36F22A2K2A39p63N9t6N2t34F23K6AiA35i13p50N8t8Nt33F24iK7iA34i13p53N5t41F25iK7Ai7A26i14p54N4t41F26iK7A3i5A24i15p54N4t4Nt5Nt29F27iK9Ai6A8i3A7i20p55N4t2N2t7N2t27F27iK7Ai8A6i4A7iAi18p56N7t36F27i2K3A3i9A5i6A6i7Ai12p57t3N5t33F29iA4i12A3i8A6i19p57t5N3t33F31i15A3i9A5i19p57t7Nt5St28F30iF2i12A3i11A3i19p57t8N2t2S7pt23F32i13A2i21Ai11p68S9t24F30i37A2i10p68S12t22F2t5F22i26Ai6A2i14p68S13t30F19i25A3i5A2i15p67S15t29F18i27A2i3A5i14p67S16t28F17i29A2i2A4i7Ai7p67S19t26F15i30A2i3A3iA2i6A3i3p67S21t24F14i32Ai16A4ip68S21t24F13i35Ai14A4p69S17t2St24F13i38U3iU2i7Ai2p6Up61S21t24F14i53p69S19t25F14i44U4i2Ui2p69S18t26F14i3F2i37U6i2U2ip71S16t26F13i3F3i36U12p15Up56S15t26F12i4F2i36U13p72S15t26F11i5F2i34U16p71S13t29F10i4F3i32U19p70S11t31F10i5Fi33U20p69S10t32F9i40U20p68S11t33F8i41U19p68S10t34F7i42U19p68S10t35F5i43U5i4U10p68S8t37Fi47U2i8U8p68S8t39i59U6p11Up56S8t39i60U3p14U2p54S6t41i63Up12U2p55S4t43i62U2p11U2p56S4t43i63p10U3p57S3t44i63p10U2p58S3t44i63p70S3t44i63p70S2t45i63p72t45i63p72t45i63p72t45i63p17s99s99s99s99s99s99s99s85Xs99s78X2s56X5s2Xs10X30s19X3s52X2s48Xs2X15s5X38s13X5s49X5s34X2sX28s2X45s9X5s34X3s11X7s24X91s3XsX99X99X99X99X99X99X99X99X99X99X90';
const GLABEL = {"NA": [-101.3, 46.6], "SA": [-58.5, -8.4], "EU": [36.8, 54.8], "AS": [92.7, 51.3], "AF": [15.4, 16.8], "AU": [133.2, -23.5], "ANT": [65.4, -76.0], "ARC": [15.4, 74.7], "PAC": [-137.0, 12.0], "PAC2": [159.4, 16.8], "ATL": [-13.2, -13.2], "IND": [83.2, -13.2], "SOU": [15.4, -56.0], "KSA": [44.3, 23.8]};
function decodeGrid() { const out = []; const re = /([A-Za-z])(\d*)/g; let m; while ((m = re.exec(GRID_RLE))) { const n = m[2] ? +m[2] : 1; for (let i = 0; i < n; i++) out.push(m[1]); } return out; }
function globeModel(api) {
  const root = new THREE.Group(); const G = new THREE.Group(); G.position.y = 1.35; root.add(G);
  const spin = new THREE.Group(); spin.rotation.z = 0; G.add(spin);
  let k = 0; // 0 كرة ← 1 خريطة مسطّحة
  const D2R = Math.PI / 180;
  const P = (lon, lat, r, out) => { const a = lon * D2R, b = lat * D2R; const sx = r * Math.cos(b) * Math.sin(a), sy = r * Math.sin(b), sz = r * Math.cos(b) * Math.cos(a);
    const fx = a * .6, fy = b * .6, fz = (r - 1) * 1.5; return out.set(lerp(sx, fx, k), lerp(sy, fy, k), lerp(sz, fz, k)); };
  const morphers = [];
  function llGeo(quads, r) { // quads: [[lon0,lat0,lon1,lat1,nx,ny], ...]
    const pos = [], ll = [], uv = [], idx = []; let o = 0;
    for (const [l0, a0, l1, a1, nx, ny] of quads) { for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const lon = lerp(l0, l1, i / nx), lat = lerp(a0, a1, j / ny); ll.push(lon, lat); uv.push((lon + 180) / 360, (lat + 90) / 180); pos.push(0, 0, 0); }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); } o += (nx + 1) * (ny + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData = { ll, r };
    morphers.push(g); return g; }
  const tmp = new THREE.Vector3();
  function morphAll() { for (const g of morphers) { const p = g.attributes.position, ll = g.userData.ll; for (let i = 0; i < p.count; i++) { P(ll[i * 2], ll[i * 2 + 1], g.userData.r, tmp); p.setXYZ(i, tmp.x, tmp.y, tmp.z); } p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); }
    for (const a of anchors) P(a.userData.lon, a.userData.lat, a.userData.r, a.position); }
  const tex = loadTex('models/globe.webp');
  const earth = new THREE.Mesh(llGeo([[-180, -90, 180, 90, 128, 64]], 1), new THREE.MeshPhysicalMaterial({ map: tex, roughness: .55, clearcoat: .35, clearcoatRoughness: .4, side: THREE.DoubleSide }));
  earth.castShadow = true; spin.add(earth);
  const camPos = new THREE.Vector3(0, 0, 10); earth.onBeforeRender = (r, s, c) => camPos.copy(c.position);
  // خلايا الأجزاء
  const cells = decodeGrid(); const byCls = {};
  cells.forEach((c, n) => { const i = n % 180, j = Math.floor(n / 180); const lon = -180 + i * 2, lat = 90 - (j + 1) * 2; (byCls[c] ||= []).push([lon, lat, lon + 2, lat + 2, 1, 1]); });
  const cellMesh = c => { const m = new THREE.Mesh(llGeo(byCls[c] || [], 1.006), invis()); spin.add(m); return m; };
  const anchors = [];
  const anc = (lon, lat, r = 1.1) => { const a = new THREE.Object3D(); a.userData = { lon, lat, r }; spin.add(a); anchors.push(a); return a; };
  const back = a => () => { if (k > .5) return false; a.getWorldPosition(tmp); const c = G.getWorldPosition(new THREE.Vector3()); return tmp.sub(c).normalize().dot(camPos.clone().sub(c).normalize()) < .12; };
  const L = GLABEL;
  // دبوس موقع وطني
  const pin = new THREE.Group(); spin.add(pin); const pinA = anc(L.KSA[0], L.KSA[1], 1.0);
  const pinHead = mesh(new THREE.SphereGeometry(.055, 20, 14), mat('#1f9a4a', { roughness: .25, clearcoat: 1 }), [0, .2, 0]); const pinStem = mesh(new THREE.CylinderGeometry(.008, .002, .2, 8), mat('#d8d8d8', { metalness: .7, roughness: .3 }), [0, .1, 0]); pin.add(pinHead, pinStem);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.06, .085, 32), new THREE.MeshBasicMaterial({ color: '#1f9a4a', transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); ring.userData.glow = true; pin.add(ring);
  const ksa = cellMesh('K'), asia = cellMesh('A');
  const C = (id, name, cls, lab, info) => ({ id, name, info, objs: cls.map(cellMesh), at: anc(lab[0], lab[1], 1.08) });
  const parts = [
    { id: 'ksa', name: 'وطني: المملكة العربية السعودية', info: 'يقع وطني المملكة العربية السعودية في أقصى الجنوب الغربي من قارة آسيا، ويربط بين قارات إفريقيا وأوروبا وآسيا.', objs: [ksa, pinHead, pinStem], at: anc(L.KSA[0], L.KSA[1], 1.32) },
    { id: 'asia', name: 'آسيا', info: 'قارة آسيا: يقع فيها وطني المملكة العربية السعودية.', objs: [asia, ksa], at: anc(L.AS[0], L.AS[1], 1.08) },
    C('africa', 'إفريقيا', ['F'], L.AF, 'قارة إفريقيا: يربط وطني بينها وبين قارتي أوروبا وآسيا.'),
    C('europe', 'أوروبا', ['E'], L.EU, 'قارة أوروبا: يربط وطني بينها وبين قارتي إفريقيا وآسيا.'),
    C('namerica', 'أمريكا الشمالية', ['N'], L.NA, 'قارة أمريكا الشمالية كما تظهر في خريطة العالم (ص ٦٨).'),
    C('samerica', 'أمريكا الجنوبية', ['S'], L.SA, 'قارة أمريكا الجنوبية كما تظهر في خريطة العالم (ص ٦٨).'),
    C('australia', 'أستراليا', ['U'], L.AU, 'قارة أستراليا كما تظهر في خريطة العالم (ص ٦٨).'),
    C('pacific', 'المحيط الهادئ', ['p'], L.PAC2, 'المحيط الهادئ كما يظهر في خريطة العالم (ص ٦٨).'),
    C('atlantic', 'المحيط الأطلسي', ['t'], L.ATL, 'المحيط الأطلسي كما يظهر في خريطة العالم (ص ٦٨).'),
    C('indian', 'المحيط الهندي', ['i'], L.IND, 'المحيط الهندي كما يظهر في خريطة العالم (ص ٦٨).'),
    C('arctic', 'المحيط المتجمد الشمالي', ['a'], L.ARC, 'المحيط المتجمد الشمالي كما يظهر في خريطة العالم (ص ٦٨).'),
    C('southern', 'المحيط المتجمد الجنوبي', ['s'], L.SOU, 'المحيط المتجمد الجنوبي كما يظهر في خريطة العالم (ص ٦٨).')
  ];
  parts.forEach(p => { if (p.id !== 'ksa') p.hidden = back(p.at); });
  parts[0].hidden = back(pinA);
  // حامل الكرة (للعرض فقط)
  const stand = new THREE.Group(); root.add(stand);
  const brass = mat('#c89b3c', { metalness: .75, roughness: .3, clearcoat: .6 });
  const mer = new THREE.Mesh(new THREE.TorusGeometry(1.1, .022, 10, 96, Math.PI * 1.25), brass); mer.rotation.set(0, Math.PI / 2, -100 * Math.PI / 180); mer.position.y = 1.35; stand.add(mer);
  stand.add(mesh(new THREE.CylinderGeometry(.03, .045, .5, 14), brass, [0, .02, 0]));
  stand.add(mesh(new THREE.CylinderGeometry(.55, .7, .14, 40), mat('#5a3b22', { roughness: .45, clearcoat: .8 }), [0, -.25, 0]));
  let rot = 0.9, auto = true, tgt = null;
  function setK(v) { k = v; morphAll(); stand.visible = k < .05; spin.rotation.y = rot * (1 - k); G.rotation.x = .18 * (1 - k); G.position.y = lerp(1.35, 1.0, k); }
  const M = {
    root, parts,
    update(dt) {
      if (tgt !== null) { const d = ((tgt - rot + Math.PI * 3) % (Math.PI * 2)) - Math.PI; rot += d * Math.min(1, dt * 3); if (Math.abs(d) < .01) tgt = null; }
      else if (auto && k < .01) rot += dt * .25;
      spin.rotation.y = rot * (1 - k); pin.position.copy(pinA.position); const n = pinA.position.clone().normalize().lerp(V(0, 0, 1), k).normalize(); pin.quaternion.setFromUnitVectors(V(0, 1, 0), n);
      ring.scale.setScalar(1 + .35 * Math.sin(performance.now() / 300));
    },
    cam: { pos: [0, 1.6, 4.6], target: [0, 1.3, 0] }, inpage: { pos: [0, 1.5, 6], target: [0, 1.2, 0] }, fit: .95,
    controls: [
      { type: 'button', label: 'أين يقع وطني؟', on: () => { auto = false; tgt = -L.KSA[0] * D2R; api.select('ksa'); api.toast('يقع وطني المملكة العربية السعودية في قارة آسيا، في أقصى الجنوب الغربي منها.'); } },
      { type: 'button', label: 'إيقاف الدوران', toggle: true, on: v => { auto = !v; tgt = null; } },
      { type: 'seg', label: 'العرض', options: ['كرة أرضية', 'خريطة العالم'], value: 0, on: i => { api.animate(setK, k, i, 1.6); api.flyTo(i ? [0, 1.1, 5.2] : [0, 1.6, 4.6], i ? [0, 1.0, 0] : [0, 1.3, 0]); if (i) api.toast('هذه خريطة العالم كما في الكتاب (ص ٦٨): الكرة الأرضية بعد فردها على سطح مستوٍ.'); } }
    ],
    quiz: [
      { q: 'المس القارة التي يقع فيها وطني المملكة العربية السعودية.', a: 'asia' },
      { q: 'المس موقع وطني على الكرة الأرضية.', a: 'ksa' },
      { q: 'المس قارة إفريقيا.', a: 'africa' },
      { q: 'المس قارة أوروبا.', a: 'europe' },
      { q: 'المس المحيط الهندي.', a: 'indian' },
      { q: 'المس المحيط الأطلسي.', a: 'atlantic' }
    ]
  };
  setK(0); M.update(0); return M;
}

/* ═════════ ٣) الجهات الأصلية والفرعية (ص ٧٠) ═════════ */
function compassModel(api) {
  const root = new THREE.Group();
  // أرض رملية بكثبان حول الدائرة
  const gg = new THREE.CircleGeometry(4.2, 96, 0, Math.PI * 2); gg.rotateX(-Math.PI / 2);
  { const P = gg.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color(); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); const dune = smooth(2.5, 3.3, r) * (1 - smooth(3.7, 4.2, r)) * (.25 + .35 * Math.sin(x * 1.3 + z * .7) ** 2 + .2 * fbm(x * .6, z * .6)); P.setY(i, dune - .02); c.set('#e8b26a').lerp(new THREE.Color('#d98a3e'), clamp(dune * 1.4)); col.set([c.r, c.g, c.b], i * 3); } gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals(); }
  root.add(mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })));
  // قرص البوصلة
  const disk = mesh(new THREE.CylinderGeometry(2.45, 2.5, .08, 96), mat('#f6f1e4', { roughness: .6 }), [0, .04, 0]); root.add(disk);
  const ringM = mat('#9aa0a6', { roughness: .4, metalness: .3 });
  for (const r of [2.05, 1.55]) { const t = mesh(new THREE.TorusGeometry(r, .02, 8, 120), ringM, [0, .09, 0], [Math.PI / 2, 0, 0]); root.add(t); }
  root.add(mesh(mergeAt([...Array(32).keys()].map(i => { const a = i / 32 * Math.PI * 2; return [new THREE.BoxGeometry(.025, .02, i % 4 ? .12 : .22), [Math.sin(a) * 1.8, .09, Math.cos(a) * 1.8], [0, a, 0]]; })), ringM));
  // نجمة البوصلة: رأس مدبّب له وجهان (فاتح وغامق) كما في رسم الكتاب
  function spike(len, w, h, cDark, cLight) {
    const g = new THREE.Group();
    const mk = (side, col) => { const geo = new THREE.BufferGeometry(); const v = [0, h, 0, len, .0, 0, len * .18, 0, side * w]; geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (side < 0) geo.setIndex([0, 1, 2]); else geo.setIndex([0, 2, 1]); geo.computeVertexNormals(); const m = mesh(geo, mat(col, { roughness: .4, clearcoat: .6, side: THREE.DoubleSide, bump: false })); return m; };
    g.add(mk(1, cDark), mk(-1, cLight)); g.position.y = .09; return g;
  }
  // الاتجاهات: الشمال −z، الشرق +x (كما في الكتاب: الشمال أعلى والشرق يمين)
  const DIRS = [
    ['north', 'الشمال', 0, 1, 'الشمال: يكون عن يساري حينما تكون الشمس أمامي في الصباح.'],
    ['east', 'الشرق', 90, 1, 'حينما تكون الشمس أمامي في الصباح، يكون الشرق أمامي.'],
    ['south', 'الجنوب', 180, 1, 'الجنوب: يكون عن يميني حينما تكون الشمس أمامي في الصباح.'],
    ['west', 'الغرب', 270, 1, 'حينما تكون الشمس أمامي في الصباح يكون الغرب خلفي.'],
    ['ne', 'الشمال الشرقي', 45, 0, 'جهة فرعية بين الشمال والشرق. لتحديد الجهات الفرعية نبدأ بجهتي الشمال والجنوب.'],
    ['se', 'الجنوب الشرقي', 135, 0, 'جهة فرعية بين الجنوب والشرق. لتحديد الجهات الفرعية نبدأ بجهتي الشمال والجنوب.'],
    ['sw', 'الجنوب الغربي', 225, 0, 'جهة فرعية بين الجنوب والغرب. لتحديد الجهات الفرعية نبدأ بجهتي الشمال والجنوب.'],
    ['nw', 'الشمال الغربي', 315, 0, 'جهة فرعية بين الشمال والغرب. لتحديد الجهات الفرعية نبدأ بجهتي الشمال والجنوب.']
  ];
  const parts = []; const spikes = {}; const sprites = []; const LW = liftWatch(disk);
  for (const [id, name, deg, main, info] of DIRS) {
    const a = deg * Math.PI / 180, dir = V(Math.sin(a), 0, -Math.cos(a));
    const sp = main ? spike(2.3, .3, .32, '#0e7468', '#5fb3a8') : spike(1.55, .22, .2, '#4f9a2f', '#9ccf6a');
    sp.rotation.y = Math.atan2(-dir.z, dir.x); root.add(sp); spikes[id] = sp;
    const lbl = textSprite(name, { size: main ? .42 : .3, color: main ? '#0b5d54' : '#4f8a2a' }); const rr = main ? 2.85 : 2.25; lbl.position.set(dir.x * rr, main ? .35 : .3, dir.z * rr); root.add(lbl); sprites.push(lbl);
    const at = anchor(root, [dir.x * rr, main ? .4 : .35, dir.z * rr]);
    parts.push({ id, name, info, objs: sp.children, at });
  }
  // المركز
  root.add(mesh(new THREE.CylinderGeometry(.3, .3, .1, 40), mat('#0e7468', { roughness: .3, clearcoat: 1 }), [0, .42, 0]));
  root.add(mesh(new THREE.TorusGeometry(.22, .035, 10, 40), mat('#ffffff', { roughness: .3 }), [0, .48, 0], [Math.PI / 2, 0, 0]));
  // الطالب واقفًا في الوسط
  const boy = person({ s: .95 }); boy.position.set(0, .47, 0); root.add(boy);
  const { armR } = boy.userData; // armR على +z (جهة الجنوب ← يمين الطالب حين يواجه الشرق)
  // الشمس
  const sunG = new THREE.Group(); root.add(sunG);
  const sun = mesh(new THREE.SphereGeometry(.45, 32, 20), new THREE.MeshBasicMaterial({ color: '#ffb800', toneMapped: false })); sunG.add(sun);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(.7, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: .3, depthWrite: false, toneMapped: false })); halo.userData.glow = true; sunG.add(halo);
  const rays = new THREE.Group(); sunG.add(rays); { const r = new THREE.Mesh(mergeAt([...Array(16).keys()].map(i => { const a = i / 16 * Math.PI * 2; return [new THREE.ConeGeometry(.08, .32, 8), [Math.cos(a) * .66, Math.sin(a) * .66, 0], [0, 0, a - Math.PI / 2]]; })), new THREE.MeshBasicMaterial({ color: '#ff9f1a', toneMapped: false })); r.userData.glow = true; rays.add(r); }
  parts.push({ id: 'sun', name: 'الشمس', info: 'حينما تكون الشمس أمامي في الصباح يكون الغرب خلفي، والشمال عن يساري، والجنوب عن يميني.', objs: [sun], at: anchor(sunG, [0, .75, 0]) });
  let tday = .15, face = 90, faceT = 90;
  const sunPos = t => { const a = Math.PI * t; return [Math.cos(a) * 3.4, 1.2 + Math.sin(a) * 4.2, -.8 * Math.sin(a)]; };
  const FACE = { 0: ['الشمال', 'الجنوب', 'الغرب', 'الشرق'], 90: ['الشرق', 'الغرب', 'الشمال', 'الجنوب'], 180: ['الجنوب', 'الشمال', 'الشرق', 'الغرب'], 270: ['الغرب', 'الشرق', 'الجنوب', 'الشمال'] };
  const M = {
    root, parts,
    update(dt, t) {
      sunG.position.set(...sunPos(tday)); sprites.forEach(s => s.visible = !LW.lifted); rays.rotation.z = t * .3; halo.scale.setScalar(1 + .06 * Math.sin(t * 3));
      face += (faceT - face) * Math.min(1, dt * 4); const a = face * Math.PI / 180; boy.rotation.y = Math.PI / 2 - a; // +x للطالب = أمامه
      armR.rotation.z = lerp(armR.rotation.z, 1.25, Math.min(1, dt * 3)); armR.rotation.x = -.15;
    },
    cam: { pos: [0, 6.2, 6.6], target: [0, .9, -.2] }, inpage: { pos: [0, 7.2, 5.6], target: [0, 1, -.3] }, pageBox: [-3.4, 0, -3.3, 3.4, 4.4, 3.3], fit: .72,
    controls: [
      { type: 'slider', label: 'وقت النهار', min: 0, max: 1, step: .05, value: .15, fmt: v => v < .35 ? 'صباحًا' : v < .65 ? 'ظهرًا' : 'مساءً (إثراء)', on: v => { tday = v; if (v > .7) api.toast('إثراء: في المساء تكون الشمس جهة الغرب.'); } },
      { type: 'seg', label: 'أواجه جهة', options: ['الشرق', 'الشمال', 'الغرب', 'الجنوب'], value: 0, on: i => { faceT = [90, 0, 270, 180][i]; const f = FACE[faceT]; api.toast(`أمامي: ${f[0]} · خلفي: ${f[1]} · يساري: ${f[2]} · يميني: ${f[3]}`); } },
      { type: 'button', label: 'الجهات الفرعية', on: () => { api.select('ne'); api.toast('لتحديد الجهات الفرعية نبدأ بجهتي الشمال والجنوب، فيكون لدينا: الشمال الشرقي، الجنوب الشرقي، الشمال الغربي، الجنوب الغربي.'); } }
    ],
    quiz: [
      { q: 'الشمس أمامي في الصباح؛ المس الجهة التي تكون خلفي.', a: 'west' },
      { q: 'الشمس أمامي في الصباح؛ المس الجهة التي تكون عن يساري.', a: 'north' },
      { q: 'المس الجهة الفرعية بين الشمال والشرق.', a: 'ne' },
      { q: 'المس جهة الجنوب الغربي.', a: 'sw' },
      { q: 'الشمس أمامي في الصباح؛ المس الجهة التي تكون عن يميني.', a: 'south' }
    ]
  };
  M.update(0, 0); return M;
}

/* ═════════ ٤) شبكة المربعات: تحديد المواقع (ص ٧١) ═════════ */
function gridModel(api) {
  const root = new THREE.Group();
  const COLS = 6, ROWS = 5, S = 1; // العمود ١ يمين والعمود ٦ يسار؛ الصف أ في الأعلى (البعيد) والصف هـ في الأسفل (القريب)
  const cx = c => (COLS / 2 - .5) - (c - 1), rz = r => -(ROWS / 2 - .5) + r; // r: 0..4 = أ..هـ
  const LET = ['أ', 'ب', 'ج', 'د', 'هـ'];
  root.add(mesh(new THREE.BoxGeometry(COLS + .5, .12, ROWS + .5), mat('#e6e6e6', { roughness: .9 }), [0, -.06, 0]));
  const lineM = mat('#b5b8bb', { roughness: .5 });
  { const l = []; for (let i = 0; i <= COLS; i++) l.push([new THREE.BoxGeometry(.05, .05, ROWS + .9), [COLS / 2 - i, .02, .1]]); for (let j = 0; j <= ROWS; j++) l.push([new THREE.BoxGeometry(COLS + .9, .05, .05), [-.1, .02, -ROWS / 2 + j]]); root.add(mesh(mergeAt(l), lineM)); }
  for (let c = 1; c <= COLS; c++) { const s = textSprite(AR(c), { size: .42, color: '#222' }); s.position.set(cx(c), .25, -ROWS / 2 - .55); root.add(s); }
  for (let r = 0; r < ROWS; r++) { const s = textSprite(LET[r], { size: .42, color: '#222' }); s.position.set(COLS / 2 + .55, .25, rz(r)); root.add(s); }
  // الطرق
  const roadM = mat('#5d6166', { roughness: .85 }), dashM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 });
  function ribbon(c, w, y = .03) { const n = 80, pos = [], idx = []; for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), s = V(-t.z, 0, t.x).normalize().multiplyScalar(w / 2); pos.push(p.x + s.x, y, p.z + s.z, p.x - s.x, y, p.z - s.z); if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, roadM); m.receiveShadow = true; return m; }
  function dashes(c, y = .045) { const L = c.getLength(), n = Math.floor(L / .3), bx = new THREE.BoxGeometry(.14, .01, .035), l = []; for (let i = 0; i < n; i++) { const p = c.getPointAt((i + .25) / n), t = c.getTangentAt((i + .25) / n); l.push([bx, [p.x, y, p.z], [0, Math.atan2(-t.z, t.x), 0]]); } return mesh(mergeAt(l), dashM); }
  // الطريق العلوي: الصف أ من العمود ٦ إلى العمود ٢ ثم ينحني نازلًا إلى الطريق الرئيس في الصف د
  const zA = rz(0), xC2 = cx(2), zD = rz(3);
  const pts = [V(cx(6) - .55, 0, zA), V(xC2 - .7, 0, zA)]; for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(V(xC2 - .7 + Math.sin(a) * .7, 0, zA + .7 - Math.cos(a) * .7)); } pts.push(V(xC2, 0, zD - .35));
  const topC = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1);
  const mainC = new THREE.CatmullRomCurve3([V(-COLS / 2 - .3, 0, zD), V(COLS / 2 + .3, 0, zD)]);
  const roadTop = ribbon(topC, .5), roadMain = ribbon(mainC, .8, .031); root.add(roadTop, roadMain, dashes(topC), dashes(mainC, .046));
  // الأشجار على جانبي الطريق الرئيس
  for (const [x, z] of [[-2.6, zD - .5], [-.9, zD - .5], [.6, zD - .5], [2.1, zD - .5], [-2.1, zD + .5], [-.6, zD + .5], [1.1, zD + .5]]) { const tr = tree(.32, '#5fa83a'); tr.position.set(x, 0, z); root.add(tr); }
  // المباني
  const bank = new THREE.Group(); bank.position.set(cx(6), 0, rz(4)); root.add(bank);
  const bb = building(.72, .55, .6, '#9fb3c4', '#5d8fb3', 3, 4); bank.add(bb);
  const bs = signPlane('بنك', .6, .16, '#1d6b3a'); bs.position.set(0, .66, .31); bank.add(bs);
  const hotel = new THREE.Group(); hotel.position.set(cx(3), 0, rz(2)); root.add(hotel);
  const hb = building(.8, .62, .6, '#c98a4b', '#f0d9a8', 2, 4); hotel.add(hb);
  const roof = mesh(new THREE.ConeGeometry(.6, .3, 4), mat('#8a5a3a'), [0, .78, 0], [0, Math.PI / 4, 0]); roof.scale.set(1, 1, .75); hotel.add(roof);
  const hs = signPlane('فندق', .5, .15, '#6b3f22'); hs.position.set(0, .82, .32); hotel.add(hs);
  const hosp = new THREE.Group(); hosp.position.set(cx(5), 0, rz(2)); root.add(hosp);
  const pb = building(.66, .7, .55, '#f2f2f2', '#8ec5e8', 3, 3); hosp.add(pb);
  const ps = signPlane('مستشفى', .6, .14, '#7d8a96'); ps.position.set(0, .8, .28); hosp.add(ps);
  const cres = new THREE.Mesh(new THREE.RingGeometry(.07, .1, 24, 1, Math.PI * .3, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: '#d42a2a', side: THREE.DoubleSide })); cres.position.set(0, .45, .285); hosp.add(cres);
  const park = new THREE.Group(); park.position.set(cx(1), 0, rz(1)); root.add(park);
  park.add(mesh(new THREE.BoxGeometry(.9, .02, .9), mat('#cfd3d6', { roughness: .9 }), [0, .02, 0]));
  { const l = [], bx = new THREE.BoxGeometry(.3, .012, .02); for (let i = 0; i <= 4; i++) l.push([bx, [-.2, .035, -.4 + i * .2]], [bx, [.2, .035, -.4 + i * .2]]); park.add(mesh(mergeAt(l), dashM)); }
  const pcol = ['#3a8fd0', '#e8a33a', '#7a4ab0', '#38a169', '#d0463a', '#c9c9c9', '#3a8fd0', '#e8a33a'];
  const parked = []; for (let i = 0; i < 8; i++) { const cc = car(pcol[i], .26); cc.position.set(i < 4 ? -.2 : .2, .02, -.3 + (i % 4) * .2); cc.rotation.y = i < 4 ? 0 : Math.PI; park.add(cc); parked.push(cc); }
  const psg = signPlane('مواقف', .36, .12, '#2f4f6f'); psg.position.set(0, .2, .46); park.add(psg);
  // سيارات متحركة
  const movers = []; [['#e8a33a', mainC, .05, .18, 1], ['#9aa4ad', mainC, .45, .13, -1], ['#3a8fd0', mainC, .7, .16, 1], ['#e05a5a', mainC, .2, .11, -1], ['#d9d9d9', topC, .3, .1, 1], ['#a05ad0', topC, .75, .12, -1]].forEach(([c, cv, t, sp, dir]) => { const m = car(c, .28); root.add(m); movers.push({ m, cv, t, sp, dir }); });
  // تظليل الصف والعمود
  const hlM = new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: .0, depthWrite: false });
  const rowHL = new THREE.Mesh(new THREE.PlaneGeometry(COLS, 1), hlM); rowHL.rotation.x = -Math.PI / 2; rowHL.position.y = .06; rowHL.userData.glow = true; root.add(rowHL);
  const colHL = new THREE.Mesh(new THREE.PlaneGeometry(1, ROWS), hlM.clone()); colHL.rotation.x = -Math.PI / 2; colHL.position.y = .061; colHL.userData.glow = true; root.add(colHL);
  let hlA = 0;
  const PL = { bank: [6, 4], hotel: [3, 2], hosp: [5, 2], park: [1, 1] };
  const loc = id => { const [c, r] = PL[id]; return LET[r] + AR(c); };
  function show(id) { const [c, r] = PL[id]; rowHL.position.z = rz(r); colHL.position.x = cx(c); hlA = 1; }
  const parts = [
    { id: 'bank', name: 'البنك', info: `موقع البنك على الشبكة: ${loc('bank')} (الصف هـ، العمود ٦).`, objs: [bb, bs], at: anchor(bank, [0, .95, 0]) },
    { id: 'hotel', name: 'الفندق', info: `موقع الفندق على الشبكة: ${loc('hotel')} (الصف ج، العمود ٣).`, objs: [hb, roof, hs], at: anchor(hotel, [0, 1.1, 0]) },
    { id: 'park', name: 'مواقف السيارات', info: `موقع مواقف السيارات على الشبكة: ${loc('park')} (الصف ب، العمود ١).`, objs: [park.children[0], ...parked], at: anchor(park, [0, .5, 0]) },
    { id: 'hosp', name: 'المستشفى', info: `موقع المستشفى على الشبكة: ${loc('hosp')} (الصف ج، العمود ٥).`, objs: [pb, ps], at: anchor(hosp, [0, 1.1, 0]) }
  ];
  const M = {
    root, parts,
    update(dt) {
      for (const v of movers) { v.t = (v.t + dt * v.sp * v.dir + 1) % 1; const p = v.cv.getPointAt(v.t), tg = v.cv.getTangentAt(v.t).multiplyScalar(v.dir); const off = V(-tg.z, 0, tg.x).normalize().multiplyScalar(v.cv === mainC ? -.2 : -.12); v.m.position.set(p.x + off.x, .03, p.z + off.z); v.m.rotation.y = Math.atan2(-tg.z, tg.x); }
      const o = hlA * (.35 + .12 * Math.sin(performance.now() / 250)); rowHL.material.opacity = o; colHL.material.opacity = o;
    },
    cam: { pos: [0, 7.2, 5.2], target: [0, 0, .1] }, inpage: { pos: [0, 9, 3.2], target: [0, 0, 0] }, fit: .97,
    controls: [
      { type: 'seg', label: 'حدّد موقع', options: ['البنك', 'الفندق', 'المواقف', 'المستشفى'], value: -1, on: i => { const id = ['bank', 'hotel', 'park', 'hosp'][i]; show(id); api.select(id); api.toast(`${parts.find(p => p.id === id).name}: الصف ${LET[PL[id][1]]} والعمود ${AR(PL[id][0])} ← ${loc(id)}`); } },
      { type: 'button', label: 'إخفاء التظليل', on: () => { hlA = 0; } }
    ],
    quiz: [
      { q: 'المس المكان الموجود في المربع هـ٦.', a: 'bank' },
      { q: 'المس المكان الموجود في المربع ج٣.', a: 'hotel' },
      { q: 'المس المكان الموجود في المربع ب١.', a: 'park' },
      { q: 'المس المكان الموجود في المربع ج٥.', a: 'hosp' }
    ]
  };
  M.update(0); return M;
}

/* ═════════ ٥) بيئة محافظ عليها وبيئة غير محافظ عليها (ص ٧٧) ═════════ */
function envModel(api) {
  const root = new THREE.Group(); reseed(77);
  const W = 10, D = 4.2;
  // الأرض: يسار = بيئة محافظ عليها، يمين = بيئة غير محافظ عليها
  let desert = 0;
  const h = (x, z) => .12 * fbm(x * .7 + 5, z * .7) + .08 * Math.sin(x * .9) * Math.cos(z * 1.3);
  const land = terrain({ w: W, d: D, nx: 120, nz: 50, h, color: (x, z) => x < 0 ? '#e7b45a' : '#e4b462', bottom: -.6, top: .4, sideColor: '#b98446' }); root.add(land);
  const divider = mesh(new THREE.BoxGeometry(.08, .05, D + .02), mat('#ffffff'), [0, .2, 0], [0, -.12, 0]); root.add(divider);
  // صخور حمراء (تكوينات رملية كما في الرسم)
  const rockM = mat('#c0643e', { roughness: .9 }), rockM2 = mat('#a9532f', { roughness: .9 });
  function mesa(x, z, s, k) { const g = organGeo(1, v => { v.y = Math.max(v.y, -.3); v.multiplyScalar(1 + fbm3(v.x * 2 + k, v.y * 3, v.z * 2) * .22); if (v.y > .45) v.y = .45 + (v.y - .45) * .2; }, 36, 24); const m = mesh(g, k % 2 ? rockM : rockM2, [x, h(x, z) + .2 * s, z], null, [1.2 * s, 1 * s, .7 * s]); root.add(m); return m; }
  const rocksL = [mesa(-3.8, -1.2, .9, 1), mesa(-2.7, -1.5, .6, 2)], rocksR = [mesa(1.6, -1.3, .95, 3), mesa(2.8, -1.5, .6, 4)];
  const hillM = mat('#6b6460', { roughness: .95 }); for (const [x, z, s] of [[-1.2, -1.8, .9], [4.2, -1.7, 1]]) root.add(mesh(organGeo(1, v => { v.y = Math.max(v.y, 0); v.multiplyScalar(1 + fbm3(v.x * 2, v.y * 2, v.z * 2) * .2); }, 30, 20), hillM, [x, 0, z], null, [1.4 * s, .9 * s, .6 * s]));
  // يسار: أشجار ونباتات وحيوانات برية
  const treesL = []; for (const [x, z, s] of [[-4.1, -.2, .85], [-1.8, -1.1, .7], [-.7, -.6, .55]]) { const t = tree(s, '#4f9a32', '#6b4a2a'); t.position.set(x, h(x, z), z); t.children.slice(1).forEach(c => c.scale.y *= .6); root.add(t); treesL.push(t); }
  const grassM = mat('#5aa83a', { roughness: .7, side: THREE.DoubleSide });
  const grassGeo = (() => { const gs = []; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, c = new THREE.ConeGeometry(.025, .28 + srnd() * .12, 4); c.translate(0, .15, 0); c.rotateZ(Math.cos(a) * .4); c.rotateX(Math.sin(a) * .4); gs.push(c); } return mergeGeos(gs); })();
  const grassL = [], grassR = [];
  { const l = []; for (let i = 0; i < 46; i++) { const x = -4.7 + srnd() * 4.5, z = -1 + srnd() * 2.9; l.push([grassGeo, [x, h(x, z), z], [0, srnd() * 6, 0], .9 + srnd() * .6]); } const g = mesh(mergeAt(l), grassM); root.add(g); grassL.push(g); }
  { const l = []; for (let i = 0; i < 24; i++) { const x = .3 + srnd() * 4.4, z = -1 + srnd() * 2.9; const s = .7 + srnd() * .5; l.push([grassGeo, [x, h(x, z), z], [0, srnd() * 6, 0], [s, s * .7, s]]); } const g = mesh(mergeAt(l), grassM); root.add(g); grassR.push(g); }
  const gaz = creature('🦌', 1.0); gaz.position.set(-1.6, h(-1.6, .5) + .45, .5); gaz.rotation.y = -.3; root.add(gaz);
  const leo = creature('🐆', .9); leo.position.set(-3.7, h(-3.7, .5) + .32, .6); leo.rotation.y = .5; root.add(leo);
  const bird = creature('🦅', .6); root.add(bird);
  // يمين: مخلّفات، أشجار مقطوعة، نار، كتابة على الصخور
  const trash = new THREE.Group(); root.add(trash);
  const tm = [mat('#d63b30', { roughness: .3, metalness: .5 }), mat('#c9c9c9', { roughness: .25, metalness: .7 }), mat('#2e8bd0', { roughness: .3, metalness: .5 })];
  { const L3 = [[], [], []], cg = new THREE.CylinderGeometry(.06, .06, .18, 14); for (let i = 0; i < 9; i++) { const x = .6 + srnd() * 3.8, z = -.2 + srnd() * 1.9; L3[i % 3].push([cg, [x, h(x, z) + .06, z], [Math.PI / 2, srnd() * 3, 0]]); } L3.forEach((l, k) => trash.add(mesh(mergeAt(l), tm[k]))); }
  const bottleG = new THREE.LatheGeometry([[0, 0], [.07, 0], [.075, .2], [.03, .28], [.025, .36], [0, .36]].map(([a, b]) => new THREE.Vector2(a, b)), 16);
  { const l = []; for (let i = 0; i < 5; i++) { const x = .7 + srnd() * 3.6, z = -.1 + srnd() * 1.8; l.push([bottleG, [x, h(x, z) + .07, z], [Math.PI / 2, srnd() * 3, 0]]); } trash.add(mesh(mergeAt(l), glass('#7cc08a', .75))); }
  { const bag = organGeo(.13, v => v.multiplyScalar(1 + fbm3(v.x * 18, v.y * 18, v.z * 18) * .5), 16, 12), l = []; for (let i = 0; i < 6; i++) { const x = .6 + srnd() * 3.8, z = -.2 + srnd() * 2; l.push([bag, [x, h(x, z) + .08, z], null, [1.2, .6, 1]]); } trash.add(mesh(mergeAt(l), mat('#eef3f6', { roughness: .4 }))); }
  { const l = [], bx = new THREE.BoxGeometry(.22, .14, .16); for (let i = 0; i < 4; i++) { const x = 1 + srnd() * 3, z = .3 + srnd() * 1.4; l.push([bx, [x, h(x, z) + .07, z], [0, srnd() * 3, 0]]); } trash.add(mesh(mergeAt(l), mat('#d9c39a', { roughness: .8 }))); }
  const stumps = [], saplings = [];
  for (const [x, z] of [[1.0, -.6], [3.7, -.5], [4.4, .6]]) { const s = new THREE.Group(); s.position.set(x, h(x, z), z); s.add(mesh(new THREE.CylinderGeometry(.11, .14, .22, 16), mat('#6b4a2a', { roughness: .9 }), [0, .11, 0])); s.add(mesh(new THREE.CylinderGeometry(.105, .105, .01, 16), mat('#d8b27a'), [0, .225, 0])); root.add(s); stumps.push(s);
    const sp = tree(.35, '#5fb03a'); sp.position.set(x + .25, h(x + .25, z), z + .1); sp.scale.setScalar(.001); root.add(sp); saplings.push(sp); }
  const dead = []; { const geos = []; twigs(geos, V(0, .3, 0), V(0, 1, 0), .35, .03, 3, 1.0); geos.push(vesselGeo([[0, 0, 0], [0, .3, 0]], .05, .035, 8, 8)); const g = mergeGeos(geos); for (const [x, z] of [[4.6, -1.0]]) { const d = mesh(g, mat('#5b4330', { roughness: .9 }), [x, h(x, z), z]); root.add(d); dead.push(d); } }
  const fire = new THREE.Group(); fire.position.set(2.3, h(2.3, .9), .9); root.add(fire);
  for (let i = 0; i < 4; i++) { const l = mesh(new THREE.CylinderGeometry(.04, .04, .45, 10), mat('#3a2618', { roughness: .9 }), [0, .05, 0], [Math.PI / 2, i * Math.PI / 4, .2]); fire.add(l); }
  const flames = []; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.08 - i * .008, .3, 10), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ff9a1f' : '#ffd23a', transparent: true, opacity: .9 })); f.position.set(Math.cos(i * 2.4) * .06, .2, Math.sin(i * 2.4) * .06); fire.add(f); flames.push(f); }
  const smoke = []; const smM = new THREE.MeshStandardMaterial({ color: '#8a8a8a', transparent: true, opacity: .35, depthWrite: false }); for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), smM); s.userData.glow = true; fire.add(s); smoke.push(s); }
  // كتابة على الصخرة (خربشات)
  const wc = document.createElement('canvas'); wc.width = 256; wc.height = 128; { const g = wc.getContext('2d'); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.lineCap = 'round'; for (let k = 0; k < 4; k++) { g.beginPath(); let x = 20 + k * 55, y = 30 + (k % 2) * 40; g.moveTo(x, y); for (let i = 0; i < 8; i++) { x += 6 + Math.random() * 6; y += (Math.random() - .5) * 40; g.lineTo(x, Math.max(10, Math.min(118, y))); } g.stroke(); } g.strokeStyle = '#2b6fd6'; g.beginPath(); g.arc(200, 70, 30, 0, 5); g.stroke(); }
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace;
  const graffiti = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .55), new THREE.MeshStandardMaterial({ map: wt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); graffiti.position.set(1.6, .55, -.62); graffiti.rotation.x = -.15; root.add(graffiti);
  const wallProxy = proxy(root, [1.6, .55, -.7], [1.3, .7, .2], 'box');
  // الأجزاء (من نص الكتاب)
  const parts = [
    { id: 'trash', name: 'بقايا الطعام والفضلات', info: 'تعامل غير سليم: أترك بقايا الطعام في المكان، وأرمي الفضلات فيه. والتعامل السليم: أنظف المكان قبل أن أتركه.', objs: [trash], at: anchor(root, [3.2, .5, 1.2]) },
    { id: 'cut', name: 'قطع الأشجار', info: 'تعامل غير سليم: أقطع الأشجار لإشعال النار. والتعامل السليم: أستفيد من ظل الأشجار، وأستمتع برؤية النباتات، ولا أقطعها.', objs: [...stumps, fire, ...dead], at: anchor(root, [2.3, .8, .9]) },
    { id: 'graffiti', name: 'الكتابة على الأحجار', info: 'تعامل غير سليم: أكتب على الأحجار أو الأشجار.', objs: [graffiti, wallProxy], at: anchor(root, [1.6, 1.15, -.6]) },
    { id: 'desert', name: 'التصحّر', info: 'التصحّر: هو تحول الأراضي الخصبة إلى أراضٍ صحراوية مع مرور الزمن.', objs: [land.userData.surf], at: anchor(root, [3.6, .35, -.1]), hidden: () => desert < .3 },
    { id: 'plants', name: 'الأشجار والنباتات', info: 'تعامل سليم: أستفيد من ظل الأشجار، وأستمتع برؤية النباتات، ولا أقطعها.', objs: [...treesL], at: anchor(root, [-1.8, 1.25, -1.1]) },
    { id: 'wild', name: 'الحياة الفطرية', info: 'الحياة الفطرية: هي المخلوقات الحية من حيوانات ونباتات طبيعية تعيش دون تدخل الإنسان. أشاهد الحيوانات البرية ولا أؤذيها أو أصطادها. نحافظ على الحياة الفطرية من أجل: حماية بيئتنا، والاستمتاع بطبيعتها، وحماية الحيوانات النادرة.', objs: [gaz, leo, bird], at: anchor(root, [-2.6, 1.1, .6]) }
  ];
  let clean = 0;
  function apply() {
    trash.children.forEach((c, i) => { const s = Math.max(.001, 1 - clamp(clean * 1.4 - i * .06)); c.scale.setScalar(s); });
    fire.visible = clean < .3; graffiti.material.opacity = 1 - clean; stumps.forEach(s => s.visible = clean < .6); saplings.forEach(s => s.scale.setScalar(Math.max(.001, smooth(.4, 1, clean)))); dead.forEach(d => d.visible = clean < .8);
    const f = desert * (1 - clean); grassR.forEach(g => g.scale.set(1, Math.max(.001, 1 - f), 1));
    const sc = land.userData.surf.geometry.attributes.color, sp = land.userData.surf.geometry.attributes.position; if (!land.userData.c0) land.userData.c0 = sc.array.slice();
    const c0 = land.userData.c0; for (let i = 0; i < sc.count; i++) { if (sp.getX(i) > 0) { const k = f * smooth(0, .6, sp.getX(i)); sc.setXYZ(i, lerp(c0[i * 3], .95, k), lerp(c0[i * 3 + 1], .78, k), lerp(c0[i * 3 + 2], .5, k)); } } sc.needsUpdate = true;
    divider.visible = true;
  }
  const M = {
    root, parts,
    update(dt, t) {
      const a = t * .35; bird.position.set(-2.3 + Math.cos(a) * 1.2, 2.2 + Math.sin(t) * .1, -.6 + Math.sin(a) * .5); bird.rotation.y = -a;
      flames.forEach((f, i) => { f.scale.y = .8 + .4 * Math.abs(Math.sin(t * 9 + i * 1.7)); });
      smoke.forEach((s, i) => { const k = (t * .35 + i / smoke.length) % 1; s.position.set(Math.sin(k * 6 + i) * .1, .3 + k * 1.4, -k * .2); s.scale.setScalar(.6 + k * 1.8); s.material.opacity = .3 * (1 - k); });
      gaz.rotation.y = -.3 + Math.sin(t * .6) * .15;
    },
    cam: { pos: [0, 3.4, 8.2], target: [0, .5, 0] }, inpage: { pos: [0, 2.2, 9.5], target: [0, .45, 0] }, pageBox: [-5, -.6, -2.1, 5, 1.6, 2.1], fit: .5, get fitPop() { return innerWidth < 700 ? .95 : .7; },
    controls: [
      { type: 'seg', label: 'انظر إلى', options: ['البيئتين', 'المحافظ عليها', 'غير المحافظ عليها'], value: 0, on: i => api.flyTo([[0, 3.4, 8.2], [-2.6, 2.2, 4.8], [2.6, 2.2, 4.8]][i], [[0, .5, 0], [-2.6, .5, 0], [2.6, .5, 0]][i]) },
      { type: 'button', label: 'أتعامل بشكل سليم: نظّف المكان وازرع', toggle: true, on: v => { api.animate(x => { clean = x; apply(); }, clean, v ? 1 : 0, 2.5); if (v) api.toast('أنظف المكان قبل أن أتركه، ولا أقطع الأشجار، ولا أكتب على الأحجار، وأتبع النظام المحدد للمكان.'); } },
      { type: 'slider', label: 'مرور الزمن على الأرض غير المحافظ عليها', min: 0, max: 1, step: .05, value: 0, fmt: v => v < .3 ? 'الآن' : v < .7 ? 'بعد سنوات' : 'بعد زمن طويل', on: v => { desert = v; apply(); if (v > .6) { api.select('desert'); api.toast('التصحّر: هو تحول الأراضي الخصبة إلى أراضٍ صحراوية مع مرور الزمن.'); } } }
    ],
    quiz: [
      { q: 'المس ما يدل على أن الناس تركوا بقايا الطعام ورموا الفضلات.', a: 'trash' },
      { q: 'المس الحياة الفطرية التي نحافظ عليها.', a: 'wild' },
      { q: 'المس دليل قطع الأشجار لإشعال النار.', a: 'cut' },
      { q: 'المس الكتابة على الأحجار.', a: 'graffiti' },
      { q: 'المس الأشجار التي نستفيد من ظلها ولا نقطعها.', a: 'plants' }
    ]
  };
  apply(); M.update(0, 0); return M;
}

/* ═════════ ٦) الحركة: انتقال الناس والبضائع (ص ٧٩) ═════════ */
function moveModel(api) {
  const root = new THREE.Group(); reseed(79);
  const XS = 5.2, XT = -5.2; // المكان المنطلق يمين، المكان الهدف يسار (كما في مخطط الكتاب)
  const ringM = mat('#7cb342', { roughness: .4, clearcoat: .6 });
  function place(x, label) {
    const g = new THREE.Group(); g.position.x = x; root.add(g);
    const base = mesh(new THREE.CylinderGeometry(1.25, 1.35, .25, 56), mat('#f3efe3', { roughness: .8 }), [0, -.02, 0]); g.add(base);
    const rim = mesh(new THREE.TorusGeometry(1.3, .07, 12, 72), ringM, [0, .1, 0], [Math.PI / 2, 0, 0]); g.add(rim);
    const s = textSprite(label, { size: .42, color: '#5a8f2a' }); s.position.set(0, 2.05, .6); g.add(s);
    return { g, base, rim, s };
  }
  const S = place(XS, 'المكان المنطلق'), T = place(XT, 'المكان الهدف'); const LW = liftWatch(S.base);
  // المكان المنطلق: نخيل ومستودع بضائع
  for (const [x, z, s] of [[.55, -.5, .55], [.9, .1, .45], [-.7, -.6, .5]]) { const p = palm(s); p.position.set(x, .1, z); S.g.add(p); }
  const wh = building(.9, .5, .6, '#d9d2c2', '#9fb3c4', 1, 3); wh.position.set(-.2, .1, .1); S.g.add(wh);
  S.g.add(mesh(mergeAt([0, 1, 2, 3].map(i => [new THREE.BoxGeometry(.18, .16, .18), [-.55 + i * .22, .18, .65]])), mat('#c8a46a')));
  const hs = new THREE.Group(); S.g.add(hs); for (const [x, z] of [[.3, .75], [.8, .55]]) { const h = building(.32, .32, .3, '#efe7d4', '#8ec5e8', 1, 2); h.position.set(x, .1, z); hs.add(h); }
  // المكان الهدف: مدينة
  const city = new THREE.Group(); T.g.add(city);
  for (const [x, z, w, h, c] of [[-.5, -.4, .45, 1.3, '#9fb6c8'], [.1, -.55, .4, .9, '#d8c7a8'], [.55, -.2, .35, .7, '#c9d6de'], [-.15, .25, .38, .55, '#efe7d4'], [.5, .5, .3, .4, '#e6d8bd']]) { const b = building(w, h, w * .9, c, '#7fb0d6', Math.max(1, Math.round(h * 3)), 2); b.position.set(x, .1, z); city.add(b); }
  // الطريق بين المكانين
  const roadM = mat('#5d6166', { roughness: .85 }); const road = mesh(new THREE.BoxGeometry(XS - XT - 2.4, .06, 1.1), roadM, [0, .03, 0]); root.add(road);
  const sea = mesh(new THREE.BoxGeometry(XS - XT - 2.4, .05, 1.5), mat('#2f86c9', { roughness: .15, metalness: .1, transparent: true, opacity: .9 }), [0, .02, 0]); root.add(sea);
  const dash = (() => { const l = [], bx = new THREE.BoxGeometry(.22, .01, .04); for (let x = XT + 1.6; x < XS - 1.4; x += .5) l.push([bx, [x, .065, 0]]); return mesh(mergeAt(l), new THREE.MeshStandardMaterial({ color: '#ffffff' })); })(); root.add(dash);
  // أسهم الحركة (مثلثات كما في الكتاب) تتجه من المنطلق إلى الهدف
  const arrows = []; const arM = mat('#e2725b', { emissive: '#e2725b', emissiveIntensity: .3 });
  for (let i = 0; i < 6; i++) { const a = mesh(new THREE.ConeGeometry(.13, .3, 3), arM, [0, 1.6, 0], [0, 0, Math.PI / 2]); a.userData.glow = true; root.add(a); arrows.push(a); }
  const hl = textSprite('الحركة', { size: .48, color: '#d0563c' }); hl.position.set(0, 2.15, 0); root.add(hl);
  // وسائل المواصلات
  const carM = car('#e8a33a', .6), truckM = truck('#2f7fb8', '#e9e3d6', .6);
  const ferry = (() => { const g = new THREE.Group(); const hsh = new THREE.Shape(); hsh.moveTo(-.6, 0); hsh.lineTo(.5, 0); hsh.lineTo(.7, .2); hsh.lineTo(-.65, .2); const hull = new THREE.ExtrudeGeometry(hsh, { depth: .36, bevelEnabled: false }); hull.translate(0, -.05, -.18); g.add(mesh(hull, mat('#f2f2ee', { roughness: .4 }))); g.add(mesh(new THREE.BoxGeometry(.7, .2, .3), mat('#ffffff'), [-.05, .28, 0])); for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(.08, .07, .31), glass('#7ec1e6', .9), [-.3 + i * .13, .3, 0])); g.scale.setScalar(.9); return g; })();
  const cargoShip = ship(.5);
  const pPlane = plane('#f4f6f8', '#1d8a5a', .55), cPlane = plane('#e9edf0', '#2f6fb2', .5);
  const veh = { land: [carM, truckM], sea: [ferry, cargoShip], air: [pPlane, cPlane] };
  Object.values(veh).flat().forEach(v => root.add(v));
  let mode = 'land', tp = .1, tg = .55, speed = 1;
  const pAt = new THREE.Object3D(), gAt = new THREE.Object3D(); root.add(pAt, gAt);
  function setMode(m) { mode = m; for (const [k, vs] of Object.entries(veh)) vs.forEach(v => v.visible = k === m); road.visible = dash.visible = m === 'land'; sea.visible = m === 'sea'; }
  const pathX = t => lerp(XS - 1.2, XT + 1.2, t);
  function place2(v, t, lane, kind) { const x = pathX(t);
    if (kind === 'air') { const y = .5 + Math.sin(t * Math.PI) * 1.6 + (lane > 0 ? 0 : .3); v.position.set(x, y, lane * .5); v.rotation.z = -Math.cos(t * Math.PI) * .35; }
    else { v.position.set(x, kind === 'sea' ? .07 : .06, lane * .28); v.rotation.z = kind === 'sea' ? Math.sin(performance.now() / 500 + lane) * .03 : 0; }
    v.rotation.y = kind === 'air' ? 0 : Math.PI; }
  const parts = [
    { id: 'move', name: 'الحركة', info: 'الحركة: هي انتقال الناس والبضائع من مكان إلى آخر، بمساعدة الطرق ووسائل المواصلات. وبالحركة تُعرف الأماكن والمنتجات، ويحصل الناس على احتياجاتهم.', objs: [road, sea, ...arrows], at: anchor(root, [0, 1.9, 0]) },
    { id: 'start', name: 'المكان المنطلق', info: 'المكان الذي تبدأ منه حركة الناس والبضائع. مثل: يُصدَّر النفط إلى دول العالم، وتُصدَّر التمور لكثرة النخيل في وطني.', objs: [S.base, S.rim, wh.userData.main], at: anchor(S.g, [0, 1.7, .4]) },
    { id: 'target', name: 'المكان الهدف', info: 'المكان الذي يصل إليه الناس والبضائع؛ فيحصل الناس على احتياجاتهم.', objs: [T.base, T.rim, city], at: anchor(T.g, [0, 1.9, .4]) },
    { id: 'people', name: 'الإنسان', info: 'حركة الإنسان: ينتقل كثير من الناس للعمل، ويأتي المسلمون إلى وطني لأداء الحج والعمرة وزيارة المدينة المنورة، ويسافر بعض المواطنين لأجل السياحة، ويسافر الطلبة للدراسة في بعض الدول.', objs: [carM, ferry, pPlane], at: pAt },
    { id: 'goods', name: 'البضائع', info: 'حركة البضائع: تُستورد السلع التي يحتاجها الأفراد إذا كانت غير متوفرة أو بها ندرة، مثل الإلكترونيات وبعض الفواكه. وتُصدَّر السلع التي تزيد عن حاجتنا، مثل النفط والتمور.', objs: [truckM, cargoShip, cPlane], at: gAt }
  ];
  const M = {
    root, parts,
    update(dt, t) {
      [S.s, T.s, hl].forEach(s => s.visible = !LW.lifted); tp = (tp + dt * .09 * speed) % 1; tg = (tg + dt * .07 * speed) % 1;
      const [pv, gv] = veh[mode]; place2(pv, tp, -1, mode); place2(gv, tg, 1, mode);
      pAt.position.copy(pv.position).add(V(0, .7, 0)); gAt.position.copy(gv.position).add(V(0, .75, 0));
      arrows.forEach((a, i) => { const k = (i / arrows.length + t * .12) % 1; a.position.set(pathX(k), 1.55, 0); a.scale.setScalar(Math.min(1, k / .1, (1 - k) / .1)); });
    },
    cam: { pos: [0, 4.2, 9.5], target: [0, .6, 0] }, inpage: { pos: [0, 3.0, 12], target: [0, .7, 0] }, pageBox: [-6.6, -.2, -1.4, 6.6, 2.4, 1.4], fit: .27, get fitPop() { return innerWidth < 700 ? 1.15 : .85; },
    controls: [
      { type: 'seg', label: 'وسيلة المواصلات', options: ['الطرق', 'البحر', 'الجو'], value: 0, on: i => { setMode(['land', 'sea', 'air'][i]); api.toast(['حركة الناس والبضائع على الطرق بالسيارات والشاحنات.', 'محطة الشحن البحري في ميناء جدة الإسلامي (ص ٧٩): تنقل السفن البضائع.', 'تنقل الطائرات الناس والبضائع من مكان إلى آخر (ص ٦٦).'][i]); } },
      { type: 'slider', label: 'السرعة', min: 0, max: 3, step: .5, value: 1, fmt: v => v === 0 ? 'متوقفة' : v + '×', on: v => { speed = v; } }
    ],
    quiz: [
      { q: 'المس المكان الذي تبدأ منه الحركة.', a: 'start' },
      { q: 'المس المكان الذي تصل إليه الحركة.', a: 'target' },
      { q: 'المس وسيلة تنقل البضائع.', a: 'goods' },
      { q: 'المس وسيلة تنقل الإنسان.', a: 'people' }
    ]
  };
  setMode('land'); M.update(0, 0); return M;
}

/* ═════════ التسجيل ═════════ */
/* ═════════ ٧) شعار الدولة (الرموز الوطنية، ص ٢٦) ═════════ */
function emblemModel(api) {
  const root = new THREE.Group(), E = new THREE.Group(); root.add(E);
  const gold = mat('#8d7a3c', { metalness: .75, roughness: .32, clearcoat: .6, clearcoatRoughness: .2 });
  const goldD = mat('#6f5f2c', { metalness: .7, roughness: .4 });
  // اللوحة البيضاء ذات الإطار الزيتوني كما في بطاقة الكتاب
  const rr = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; };
  const frame = mesh(new THREE.ExtrudeGeometry(rr(5.5, 5.9, .7), { depth: .14, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }), mat('#8c7d46', { roughness: .5 }), [0, 1.35, -.62]);
  const card = mesh(new THREE.ExtrudeGeometry(rr(5.3, 5.7, .62), { depth: .1, bevelEnabled: false }), mat('#fbfaf5', { roughness: .8 }), [0, 1.35, -.42]);
  root.add(frame, card);
  // ── النخلة: جذع بحلقات + سعف متدلٍّ
  const palmG = new THREE.Group(); E.add(palmG);
  const tg = new THREE.CylinderGeometry(.11, .15, 2.1, 20, 42, true); { const P = tg.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const ring = 1 + .1 * Math.pow(Math.abs(Math.sin((v.y + 1.05) * 14)), 3); v.x *= ring; v.z *= ring; P.setXYZ(i, v.x, v.y, v.z); } tg.computeVertexNormals(); }
  const trunk = mesh(tg, gold, [0, 1.6, 0]); palmG.add(trunk);
  const base = mesh(new THREE.CylinderGeometry(.16, .24, .14, 20), goldD, [0, .58, 0]); palmG.add(base);
  const crownC = V(0, 2.62, 0); const fr = [];
  const frond = (ang, tilt, len, droop) => { // ang: زاوية من الأعلى في مستوى xy، tilt: ميل نحو العمق
    const dir = V(Math.sin(ang), Math.cos(ang), 0).applyAxisAngle(V(0, 1, 0), tilt); const pts = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(crownC.clone().addScaledVector(dir, t * len).add(V(0, -droop * t * t, 0))); }
    const c = curve(pts), seg = 40, pos = [], idx = [];
    for (let k = 0; k <= seg; k++) { const t = k / seg, p = c.getPointAt(t), tn = c.getTangentAt(t); const side = V(0, 0, 1).cross(tn).normalize();
      const w = .25 * Math.pow(Math.sin(Math.PI * (t * .9 + .05)), .7) * (k % 2 ? 1 : .7) + .02; // حواف مسنّنة (الخوص)
      const up = V().crossVectors(tn, side).normalize().multiplyScalar(.035);
      pos.push(p.x + side.x * w, p.y + side.y * w, p.z, p.x + up.x, p.y + up.y, p.z + .05, p.x - side.x * w, p.y - side.y * w, p.z);
      if (k < seg) { const q = k * 3; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, q + 5, q + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); fr.push(g); };
  const N = 19; for (let i = 0; i < N; i++) { const a = -2.3 + i / (N - 1) * 4.6; const s = Math.abs(a) / 2.3; frond(a, (i % 3 - 1) * .3, 1.0 + .15 * s, .2 + .9 * s * s); }
  for (let i = 0; i < 8; i++) { const a = -1.9 + i / 7 * 3.8; frond(a, (i % 2 ? 1 : -1) * .55, .85, .35 + .5 * Math.abs(a) / 1.9); } // سعف للأمام والخلف ليكتمل التاج
  const leaves = mesh(mergeGeos(fr), new THREE.MeshPhysicalMaterial({ color: '#8d7a3c', metalness: .7, roughness: .35, clearcoat: .5, side: THREE.DoubleSide })); palmG.add(leaves);
  const heart = mesh(new THREE.SphereGeometry(.17, 20, 14), goldD, [0, 2.6, 0]); palmG.add(heart);
  // ── السيفان المتقاطعان: نصل مقوّس، واقية، ومقبض معقوف
  function sword(sx) {
    const g = new THREE.Group(); const c = curve([[1.05 * sx, -.6, 0], [.55 * sx, -.28, 0], [0, 0, 0], [-1.05 * sx, .48, 0], [-1.75 * sx, .8, 0], [-2.2 * sx, .98, 0]]);
    const L = [], R = [], n = 48; for (let k = 0; k <= n; k++) { const t = .1 + .9 * k / n, p = c.getPointAt(t), tn = c.getTangentAt(t), nm = V(-tn.y, tn.x, 0).multiplyScalar(sx > 0 ? 1 : -1);
      const u = (t - .1) / .9, w = .2 * Math.pow(1 - u, .6) * (.8 + .5 * Math.sin(Math.PI * Math.min(1, u * 1.3))) + .008; L.push(p.clone().addScaledVector(nm, w * .35)); R.push(p.clone().addScaledVector(nm, -w)); }
    const sh = new THREE.Shape(); sh.moveTo(L[0].x, L[0].y); L.forEach(p => sh.lineTo(p.x, p.y)); R.reverse().forEach(p => sh.lineTo(p.x, p.y)); sh.closePath();
    const bladeG = new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 2, curveSegments: 4 }); bladeG.translate(0, 0, -.02);
    const blade = mesh(bladeG, gold); g.add(blade);
    const gp = c.getPointAt(.1), gt = c.getTangentAt(.1), gn = V(-gt.y, gt.x, 0);
    const guard = mesh(vesselGeo([gp.clone().addScaledVector(gn, .2).add(V(0, 0, 0)), gp.clone().addScaledVector(gn, .05), gp.clone().addScaledVector(gn, -.05), gp.clone().addScaledVector(gn, -.2)], .045, .045, 20, 10, 0), goldD); g.add(guard);
    for (const s of [1, -1]) g.add(mesh(new THREE.TorusGeometry(.06, .025, 8, 16), goldD, gp.clone().addScaledVector(gn, .23 * s).toArray()));
    const h0 = c.getPointAt(.1), hp = [h0, h0.clone().add(V(.2 * sx, -.12, 0)), h0.clone().add(V(.36 * sx, -.26, 0)), h0.clone().add(V(.36 * sx, -.42, 0)), h0.clone().add(V(.24 * sx, -.48, 0))];
    const grip = mesh(vesselGeo(hp, .075, .07, 30, 12, .01), goldD); g.add(grip);
    const pommel = mesh(new THREE.SphereGeometry(.1, 16, 12), gold, hp[4].clone().add(V(-.04 * sx, .02, 0)).toArray()); g.add(pommel);
    g.position.z = sx * .07; return { g, objs: [blade, guard, grip, pommel] };
  }
  const swA = sword(1), swB = sword(-1); const swG = new THREE.Group(); swG.add(swA.g, swB.g); E.add(swG);
  // ── لافتتا المعنى (تظهر على الصفحة فقط)
  let grow = 1, cross = 1, spin = false, spinA = 0;
  const parts = [
    { id: 'palm', name: 'النخلة', info: 'النخلة في شعار المملكة العربية السعودية: رمز النماء. والشعار سيفان متقاطعان تعلوهما نخلة.', objs: [trunk, base, leaves, heart], at: anchor(palmG, [0, 3.55, .2]) },
    { id: 'swords', name: 'السيفان المتقاطعان', info: 'السيفان في شعار المملكة العربية السعودية: رمز الحق. وهما سيفان متقاطعان تعلوهما نخلة.', objs: [...swA.objs, ...swB.objs], at: anchor(root, [-1.7, .35, .3]) },
    { id: 'emblem', name: 'الشعار الوطني', info: 'الشعار الوطني: هو شكل يرمز إلى معانٍ ترتبط بالوطن. شعار المملكة العربية السعودية سيفان متقاطعان تعلوهما نخلة.', objs: [card, frame], at: anchor(root, [1.9, -1.15, 0]) }
  ];
  const M = {
    root, parts,
    update(dt, t) {
      palmG.scale.set(1, Math.max(.001, ease(grow)), 1); palmG.visible = grow > .01;
      swA.g.position.x = (1 - ease(cross)) * 1.6; swB.g.position.x = -(1 - ease(cross)) * 1.6; swA.g.rotation.z = (1 - ease(cross)) * -.5; swB.g.rotation.z = (1 - ease(cross)) * .5;
      if (spin) spinA += dt * .8; else spinA *= Math.max(0, 1 - dt * 3);
      E.rotation.y = spinA % (Math.PI * 2) ? Math.sin(spinA) * .9 : 0; leaves.rotation.y = Math.sin(t * .8) * .03;
    },
    cam: { pos: [0, 1.5, 9], target: [0, 1.35, 0] }, inpage: { pos: [0, 1.35, 10], target: [0, 1.35, 0] }, pageBox: [-2.8, -1.6, -.5, 2.8, 4.3, .4], fit: .9, get fitPop() { return innerWidth < 700 ? 1.05 : .7; },
    controls: [
      { type: 'steps', value: -1, steps: [
        { t: '١) سيفان متقاطعان', d: 'يتكوّن شعار المملكة العربية السعودية من سيفين متقاطعين. السيفان: رمز الحق.' },
        { t: '٢) تعلوهما نخلة', d: 'تعلو السيفين نخلة. النخلة: رمز النماء.' },
        { t: '٣) الشعار الوطني', d: 'الشعار الوطني: هو شكل يرمز إلى معانٍ ترتبط بالوطن.' }
      ], on: i => { if (i === 0) { grow = 0; api.animate(v => cross = v, 0, 1, 1.8); api.select('swords'); } else if (i === 1) { cross = 1; api.animate(v => grow = v, 0, 1, 2); api.select('palm'); } else { cross = 1; grow = 1; api.select('emblem'); } } },
      { type: 'button', label: 'تدوير الشعار', toggle: true, on: v => { spin = v; } },
      { type: 'button', label: 'معنى الشعار', on: () => { api.select('emblem'); api.toast('السيفان: رمز الحق · النخلة: رمز النماء'); } }
    ],
    quiz: [
      { q: 'المس رمز النماء في شعار المملكة.', a: 'palm' },
      { q: 'المس رمز الحق في شعار المملكة.', a: 'swords' },
      { q: 'المس ما يعلو السيفين في الشعار.', a: 'palm' },
      { q: 'المس الشكل الذي يرمز إلى معانٍ ترتبط بالوطن.', a: 'emblem' }
    ]
  };
  M.update(0, 0); return M;
}

export const DEFS = [
  { id: 'flag', title: 'العلم الوطني', lesson: 'الدرس الرابع: الرموز الوطنية', page: 25, cover: [115, 478, 862, 800], keep: [[372, 600, 612, 676]], bg: 'radial-gradient(ellipse at 50% 55%, #d3ecf8 0 58%, #ffffff 75%)' },
  { id: 'globe', title: 'الكرة الأرضية: القارات والمحيطات وموقع وطني', lesson: 'الدرس التاسع: مفهوم الجغرافيا', page: 68, cover: [143, 412, 882, 748], keep: [], bg: 'radial-gradient(circle at 50% 45%, #d8f0fa, #9fd6ec)' },
  { id: 'compass', title: 'الجهات الأصلية والفرعية', lesson: 'الدرس العاشر: الموقع', page: 70, cover: [140, 180, 515, 760], keep: [], bg: 'linear-gradient(#cfe9f7 0%, #f6e7c8 55%, #f0c88a 100%)' },
  { id: 'grid', title: 'تحديد المواقع على شبكة المربعات', lesson: 'الدرس العاشر: الموقع', page: 71, cover: [118, 662, 612, 1028], keep: [], bg: '#f5f5f5' },
  { id: 'env', title: 'بيئة محافظ عليها وبيئة غير محافظ عليها', lesson: 'الدرس الثاني عشر: البيئة', page: 77, cover: [120, 478, 860, 735], keep: [[150, 682, 425, 730], [520, 682, 800, 730]], bg: 'linear-gradient(110deg, #a3cf55 0 50%, #ef7474 50% 100%)' },
  { id: 'move', title: 'الحركة: انتقال الناس والبضائع', lesson: 'الدرس الثالث عشر: الحركة', page: 79, cover: [118, 690, 862, 822], keep: [], bg: 'linear-gradient(#ffffff, #eef6ea)' },
  { id: 'emblem', title: 'شعار المملكة العربية السعودية', lesson: 'الدرس الرابع: الرموز الوطنية', page: 26, cover: [190, 926, 298, 1038], keep: [], bg: '#e9e9e7' }
];
export const BUILD = { flag: flagModel, globe: globeModel, compass: compassModel, grid: gridModel, env: envModel, move: moveModel, emblem: emblemModel };

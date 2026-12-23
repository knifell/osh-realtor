// 3D-макет города для первого экрана. Дома условные, шесть кварталов подписаны районами Оша.
import * as THREE from './vendor/three.module.min.js';

const FH = 0.62; // высота этажа
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const col = h => new THREE.Color(h);

const LOOK = {
  dusk: { hemiS: col('#a9c2ea'), hemiG: col('#8b7f86'), hemi: 1.9, sunC: col('#ffbd8c'), sun: 2.2, fog: col('#e3aa8c'), win: 1.15, lamp: 1 },
  day: { hemiS: col('#e4f0fb'), hemiG: col('#b9ae96'), hemi: 1.7, sunC: col('#fff1d8'), sun: 2.7, fog: col('#dbe8ef'), win: 0, lamp: 0 }
};

export function createScene({ stage, canvas, tagsEl, getFrame }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#fff', 100, 260);
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 700);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  const sun = new THREE.DirectionalLight('#fff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 1, far: 130 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun);

  const lit = [];      // материалы со светом в окнах
  const anchors = {};  // точка объекта для ценника
  const homes = {};    // светящаяся часть объекта
  const solid = [];    // занятые места, чтобы деревья не росли в домах
  const bank = {};     // одинаковые цвета берём из одного материала
  const std = (c, o = {}) => bank[c + JSON.stringify(o)] ??= new THREE.MeshStandardMaterial({ color: c, roughness: .92, ...o });
  const add = (m, x, y, z, parent = scene) => { m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, m, shadow = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = shadow; b.receiveShadow = true; return b; };

  // Мягкое свечение
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,214,120,1)'); r.addColorStop(.35, 'rgba(255,190,90,.35)'); r.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const glow = size => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size); return s; };

  // Фасад панельного дома: окна, балконы, орнамент
  function facade(cols, floors, seed, base, band) {
    const R = rng(seed), S = 40, W = cols * S, H = floors * S;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const a = mk(), e = mk(), g = a.getContext('2d'), q = e.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, W, H); q.fillStyle = '#000'; q.fillRect(0, 0, W, H);
    for (let x = 0; x < cols; x++) {
      const deco = cols > 5 && x % 4 === 2;
      if (deco) { g.fillStyle = band; g.fillRect(x * S, 0, S, H); }
      for (let y = 0; y < floors; y++) {
        const X = x * S, Y = y * S;
        g.strokeStyle = 'rgba(20,40,70,.13)'; g.strokeRect(X + .5, Y + .5, S, S);
        if (deco) {
          g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(X + 20, Y + 5); g.lineTo(X + 35, Y + 20); g.lineTo(X + 20, Y + 35); g.lineTo(X + 5, Y + 20); g.closePath(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(X + 16, Y + 16, 8, 8); g.lineWidth = 1; continue;
        }
        g.fillStyle = '#f7fafc'; g.fillRect(X + 6, Y + 6, 28, 26);
        g.fillStyle = R() < .5 ? '#33536f' : '#46698a'; g.fillRect(X + 9, Y + 9, 22, 20);
        g.fillStyle = '#f7fafc'; g.fillRect(X + 19, Y + 9, 2, 20);
        if (x % 3 === 1) { g.fillStyle = band; g.fillRect(X + 3, Y + 24, 34, 11); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(X + 3, Y + 24, 34, 2); }
        if (R() < .4) { q.fillStyle = ['#ffc36b', '#ffd694', '#f3a24d', '#cfe0ff'][R() * 3.3 | 0]; q.globalAlpha = .45 + R() * .5; q.fillRect(X + 9, Y + 9, 22, x % 3 === 1 ? 15 : 20); q.globalAlpha = 1; }
      }
    }
    const map = new THREE.CanvasTexture(a), em = new THREE.CanvasTexture(e);
    map.colorSpace = em.colorSpace = THREE.SRGBColorSpace; map.anisotropy = em.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#fff', roughness: .85 });
    lit.push(m); return m;
  }

  const roofM = std('#7d8791'), white = std('#f4f7f9');
  function mark(id, group, x, y, z, w, h, g = 3.4) {
    const m = new THREE.MeshStandardMaterial({ color: '#2a4660', emissive: '#ffc04a', emissiveIntensity: 0, roughness: .5 });
    const frame = add(box(w + .16, h + .16, .08, white, false), x, y, z, group);
    const pane = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), m), x, y, z + .03, group);
    for (let i = 1; i < Math.round(w / .6); i++) add(box(.05, h, .13, white, false), x - w / 2 + i * w / Math.round(w / .6), y, z + .03, group);
    const s = add(glow(g), x, y, z + .5, group);
    group.updateMatrixWorld(true);
    anchors[id] = pane.getWorldPosition(new THREE.Vector3());
    homes[id] = { m, s, frame, on: 1, now: 0 };
  }

  function tower(x, z, w, d, floors, base, band, seed, obj, rot = 0) {
    const h = floors * FH, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const cols = Math.max(3, Math.round(w / .62)), side = Math.max(2, Math.round(d / .8));
    const f = facade(cols, floors, seed, base, band), s = facade(side, floors, seed + 9, base, band);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [s, s, roofM, roofM, f, f]);
    b.castShadow = b.receiveShadow = true; add(b, 0, h / 2, 0, g);
    add(box(w + .14, .16, d + .14, white), 0, h + .06, 0, g);
    add(box(w * .22, .5, d * .5, white), w * .18, h + .36, 0, g);
    for (let i = -1; i <= 1; i += 2) add(box(.9, .12, .7, std(band)), i * w * .25, .62, d / 2 + .3, g);
    if (obj) { const cw = w / cols; mark(obj.id, g, -w / 2 + (obj.c + 1.5) * cw, (obj.f - .5) * FH, d / 2 + .06, cw * 3 - .14, FH - .18); }
    solid.push([x, z, w / 2 + .8, d / 2 + .9]);
  }

  function house(x, z, w, d, wall, roof, id, floors = 1, rot = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const h = .95 * floors;
    add(box(w, h, d, std(wall)), 0, h / 2, 0, g);
    const sh = new THREE.Shape(); sh.moveTo(-d / 2 - .25, 0); sh.lineTo(0, .95); sh.lineTo(d / 2 + .25, 0); sh.closePath();
    const r = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: w + .4, bevelEnabled: false }), std(roof));
    r.castShadow = r.receiveShadow = true; r.rotation.y = Math.PI / 2; add(r, -w / 2 - .2, h, 0, g);
    add(box(.24, .7, .24, std('#a5553f')), w * .28, h + .75, -d * .15, g);
    add(box(.42, .68, .06, std('#6b4a35'), false), w * .32, .34, d / 2 + .03, g);
    if (id) mark(id, g, -w * .14, floors > 1 ? h * .72 : h * .55, d / 2 + .05, w * .5, .44, 3.6);
    else { const m = new THREE.MeshStandardMaterial({ color: '#33536f', emissive: '#ffcf86', roughness: .6 }); lit.push(m); add(box(w * .4, .4, .06, m, false), -w * .16, h * .55, d / 2 + .03, g); }
    const fence = std('#e9e4da');
    const fx = w / 2 + .9, fz = d / 2 + 1.1;
    add(box(fx * 2, .34, .06, fence), 0, .17, -fz, g); add(box(.06, .34, fz * 2, fence), -fx, .17, 0, g); add(box(.06, .34, fz * 2, fence), fx, .17, 0, g);
    add(box(fx * 1.2, .34, .06, fence), -fx * .4, .17, fz, g);
    solid.push([x, z, fx, fz]);
  }

  // Земля, дороги, река
  const flat = (w, d, c, x, z, y, o) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std(c, o)); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return add(p, x, y, z); };
  flat(900, 500, '#a9b48c', 0, -60, 0);
  [[-14, -7.6], [0, -7.6], [15.4, -7.6], [-14, 6.4], [0, 6.4], [15.4, 6.4]].forEach(([x, z]) => flat(12, 12, '#b9c29c', x, z, .015));
  const road = '#69747e', dash = std('#eef2f4');
  const roadsH = [-15.2, -.6, 13.6], roadsV = [-7, 22.6, -21.8];
  roadsV.forEach(x => flat(1.9, 60, road, x, 2, .03));
  flat(2.6, 90, '#5d9dbb', 7.6, 0, .02, { roughness: .18, metalness: .25 });
  flat(.35, 90, '#d9d6c8', 6.15, 0, .05); flat(.35, 90, '#d9d6c8', 9.05, 0, .05);
  roadsH.forEach(z => {
    flat(120, 1.9, road, 0, z, .06);
    add(box(3.4, .22, .1, white), 7.6, .2, z - 1); add(box(3.4, .22, .1, white), 7.6, .2, z + 1);
  });
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(.8, .02, .07), dash, 150);
  const M = new THREE.Matrix4(); let n = 0;
  roadsH.forEach(z => { for (let x = -58; x < 58 && n < 150; x += 2.4) dashes.setMatrixAt(n++, M.makeTranslation(x, .08, z)); });
  dashes.count = n; scene.add(dashes);

  // Кварталы
  const C = { blue: '#7fa9c9', rose: '#d99a86', sand: '#dcc59a', green: '#86b0a2', pale: '#e9edf0', cream: '#efe6d8' };
  tower(-17, -9.4, 4.96, 3, 12, C.pale, C.blue, 3, { id: 9, f: 7, c: 0 });
  tower(-11.2, -7.4, 6.2, 2.6, 9, C.cream, C.rose, 5, { id: 1, f: 4, c: 6 });
  tower(-16.6, -3.7, 4.3, 1.8, 2, C.pale, C.sand, 7);
  tower(-2.7, -9.6, 4.96, 3, 10, C.pale, C.green, 11, { id: 3, f: 6, c: 3 });
  tower(3.5, -12, 4.3, 2.6, 9, C.cream, C.sand, 13);
  house(2.6, -5.2, 3.4, 2.3, '#f3f1ec', '#46586a', 12, 2);
  tower(13.4, -11, 6.2, 2.6, 9, C.pale, C.rose, 17, { id: 7, f: 5, c: 3 });
  tower(17, -4.9, 7.4, 2.4, 5, C.cream, C.blue, 19, { id: 4, f: 2, c: 7 });
  tower(-18.2, 4.4, 4.96, 2.8, 9, C.cream, C.green, 23, { id: 5, f: 3, c: 3 });
  house(-11.4, 7.6, 3.6, 2.5, '#d9b69c', '#8d4a3a', 6, 2);
  house(-11.6, 3, 2.4, 1.9, '#efe9df', '#56707f');
  tower(-1.6, 3.8, 7.44, 2.4, 5, C.pale, C.sand, 29, { id: 11, f: 3, c: 7 });
  house(12.6, 3.8, 3, 2.2, '#f5f3ee', '#b8443a', 2);
  house(18.2, 3.4, 2.7, 2, '#e6d5be', '#5f7683');
  house(12.4, 9.8, 2.6, 2, '#eee7db', '#8a5a44');

  { // Помещение на первой линии
    const g = new THREE.Group(); g.position.set(1.4, 0, 9.8); scene.add(g);
    add(box(5, 1.35, 2.2, std('#e8e2d6')), 0, .67, 0, g); add(box(5.2, .14, 2.4, roofM), 0, 1.4, 0, g);
    const aw = add(box(5, .07, .8, std('#c25b45')), 0, 1.04, 1.42, g); aw.rotation.x = .32;
    mark(8, g, 0, .52, 1.13, 4.3, .72, 4.6); solid.push([1.4, 9.8, 3, 1.9]);
  }
  { // Участок под дом
    const g = new THREE.Group(); g.position.set(18.2, 0, 9.4); scene.add(g);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6), std('#8fae5f')); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; add(p, 0, .04, 0, g);
    const post = std('#f6f0e2');
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { add(box(.08, .45, .08, post), -2.3 + i * .766, .22, s * 1.8, g); if (i < 5) add(box(.08, .45, .08, post), s * 2.3, .22, -1.1 + i * .56, g); }
    add(box(.08, 1, .08, post), 0, .5, 0, g);
    mark(10, g, 0, 1.1, 0, 1.3, .6, 3.4); solid.push([18.2, 9.4, 2.7, 2.2]);
  }

  // Дальние кварталы, пять готовых фасадов на всех
  const far = [[C.pale, C.blue], [C.cream, C.rose], [C.pale, C.sand], [C.cream, C.green], [C.pale, C.rose]].map(([a, b], i) => facade(9, 5, 40 + i, a, b));
  const R = rng(77), farGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 74; i++) {
    const side = i % 3, x = side === 0 ? -26 - R() * 38 : side === 1 ? 27 + R() * 40 : -30 + R() * 62, z = side === 2 ? -18 - R() * 7 : -26 + R() * 38;
    if (roadsH.some(r => Math.abs(z - r) < 2.6) || (x > 4.6 && x < 10.6) || solid.some(s => Math.abs(x - s[0]) < s[2] + 2.8 && Math.abs(z - s[1]) < s[3] + 1.8)) continue;
    const m = far[i % 5], w = 4 + R() * 2.4, h = (R() < .3 ? 5.4 : 3.1), d = 2.1;
    const b = new THREE.Mesh(farGeo, [m, m, roofM, roofM, m, m]); b.scale.set(w, h, d); b.castShadow = b.receiveShadow = true; add(b, x, h / 2, z);
    solid.push([x, z, w / 2 + .5, d / 2 + .6]);
  }

  // Горы: скалистый гребень как у Сулайман-Тоо и снежный хребет вдали
  const noise = (x, z) => Math.sin(x * 1.7 + z * .9) * .5 + Math.sin(x * .63 - z * 1.9 + 2) * .6 + Math.sin(x * 3.1 + z * 2.7) * .25;
  function ridge(w, d, sx, sz, x, z, height, paint) {
    const g = new THREE.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-.3, height(p.getX(i), p.getZ(i))));
    const f = g.toNonIndexed(), q = f.attributes.position, c = new Float32Array(q.count * 3);
    for (let i = 0; i < q.count; i += 3) { const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, k = paint(y, q.getX(i)); for (let j = 0; j < 3; j++) k.toArray(c, (i + j) * 3); }
    f.setAttribute('color', new THREE.BufferAttribute(c, 3)); f.computeVertexNormals();
    const m = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })); return add(m, x, 0, z);
  }
  const peaks = [[-15, 6.2, 5], [-7, 9.4, 4.6], [1, 12.6, 5], [9, 10, 4.4], [16, 6.4, 5]];
  const rock = [col('#b5a797'), col('#a3968a'), col('#95a071')];
  ridge(56, 22, 64, 26, 1, -40, (x, z) => peaks.reduce((h, [px, a, s]) => Math.max(h, a * Math.exp(-(((x - px) / s) ** 2) - (z / 5.6) ** 2)), 0) * (1 + noise(x * .8, z * .8) * .16) - .25, (y, x) => y < 1.6 ? rock[2] : rock[Math.abs(x * 7 | 0) % 2]);
  const snow = col('#f6f9fc'), hill = col('#7f93a3'), low = col('#8f9f86');
  ridge(460, 70, 120, 18, 0, -150, (x, z) => (17 + Math.sin(x * .045) * 3 + Math.sin(x * .11 + 1) * 3.5 + noise(x * .13, z * .12) * 3.5) * Math.exp(-((z / 24) ** 2)) - 2, y => y > 11.5 ? snow : y > 5 ? hill : low);

  // Деревья: тополя и кроны
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 330; i++) {
    const x = -44 + R() * 90, z = -24 + R() * 44;
    if (roadsH.some(r => Math.abs(z - r) < 1.5) || roadsV.some(r => Math.abs(x - r) < 1.5) || (x > 5.8 && x < 9.4)) continue;
    if (solid.some(s => Math.abs(x - s[0]) < s[2] + .15 && Math.abs(z - s[1]) < s[3] + .15)) continue;
    trees.push([x, z, .7 + R() * .6, R() < .45]);
  }
  const leaf = [col('#5f8a4e'), col('#7a9d55'), col('#4d7a55'), col('#94a652')];
  [[true, new THREE.ConeGeometry(.3, 2.3, 7), 1.3], [false, new THREE.IcosahedronGeometry(.58, 1), .95]].forEach(([pop, geo, y]) => {
    const list = trees.filter(t => t[3] === pop), im = new THREE.InstancedMesh(geo, std('#fff', { flatShading: true }), list.length), tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .08, .6, 5), std('#6d5641'), list.length);
    list.forEach(([x, z, s], i) => { M.makeScale(s, s, s).setPosition(x, y * s, z); im.setMatrixAt(i, M); im.setColorAt(i, leaf[i % 4]); M.makeScale(s, s, s).setPosition(x, .3 * s, z); tr.setMatrixAt(i, M); });
    im.castShadow = im.receiveShadow = true; scene.add(im, tr);
  });

  // Фонари одним облаком точек
  const lampPos = [];
  roadsH.forEach(z => { for (let x = -40; x <= 42; x += 4.2) lampPos.push(x, 1.15, z + 1.25); });
  roadsV.forEach(x => { for (let z = -22; z <= 18; z += 4.6) lampPos.push(x + 1.2, 1.15, z); });
  const lampGeo = new THREE.BufferGeometry(); lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3));
  const lampM = new THREE.PointsMaterial({ map: glowTex, size: 2.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  scene.add(new THREE.Points(lampGeo, lampM));
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .04, 1.15, 5), std('#56626d'), lampPos.length / 3);
  for (let i = 0; i < lampPos.length / 3; i++) poles.setMatrixAt(i, M.makeTranslation(lampPos[i * 3], .57, lampPos[i * 3 + 2]));
  scene.add(poles);

  // Машины
  const cars = [], paint = ['#f4f6f8', '#c0463b', '#2f5f8d', '#e0b545', '#59626b'];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), m = std(paint[i % 5], { roughness: .45 });
    add(box(.95, .24, .44, m), 0, .22, 0, g); add(box(.52, .2, .4, std('#33475a', { roughness: .3 })), -.04, .43, 0, g);
    const h = add(glow(1), .55, .24, 0, g), dir = i % 2 ? 1 : -1, z = roadsH[i % 3];
    g.rotation.y = dir > 0 ? 0 : Math.PI; g.position.set(-50 + (i * 23) % 100, .06, z + dir * .45); scene.add(g); g.traverse(x => { x.userData.live = true; });
    cars.push({ g, h, v: dir * (2 + (i % 4) * .5) });
  }

  // Всё неподвижное склеиваем по материалам: вместо сотен деталей видеокарта рисует десятки
  (() => {
    scene.updateMatrixWorld(true);
    const packs = new Map(), gone = [];
    scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.live || o.material.vertexColors) return;
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      const mats = [].concat(o.material), parts = mats.length > 1 ? o.geometry.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
      parts.forEach(p => {
        const m = mats[p.materialIndex], key = m.uuid + o.castShadow + o.receiveShadow;
        if (!packs.has(key)) packs.set(key, { m, c: o.castShadow, r: o.receiveShadow, position: [], normal: [], uv: [] });
        const k = packs.get(key);
        [['position', 3], ['normal', 3], ['uv', 2]].forEach(([a, s]) => k[a].push(g.attributes[a].array.subarray(p.start * s, (p.start + p.count) * s)));
      });
      gone.push(o);
    });
    gone.forEach(o => o.removeFromParent());
    packs.forEach(k => {
      const g = new THREE.BufferGeometry();
      [['position', 3], ['normal', 3], ['uv', 2]].forEach(([a, s]) => {
        const out = new Float32Array(k[a].reduce((n, x) => n + x.length, 0)); let at = 0;
        k[a].forEach(x => { out.set(x, at); at += x.length; });
        g.setAttribute(a, new THREE.BufferAttribute(out, s));
      });
      const m = new THREE.Mesh(g, k.m); m.castShadow = k.c; m.receiveShadow = k.r; scene.add(m);
    });
  })();

  // Ценники поверх сцены
  const tags = OBJECTS.map(o => { const a = document.createElement('a'); a.className = 'tag'; a.href = '#o' + o.id; a.dataset.id = o.id; tagsEl.append(a); return { id: o.id, a, on: true, w: 60, v: new THREE.Vector3() }; });

  // Состояние
  let W = 1, H = 1, frame = { x: 0, y: 0, w: 1, h: 1, span: 50 }, D = 100, day = 0, dayTo = 0, filtered = false, dim = 1;
  let az = -.2, azTo = -.2, drag = null, zoom = 1, zoomTo = 1, running = false, visible = true, last = 0, time = 0;
  let quality = 1, slow = 0, seen = 0;
  const HOME = new THREE.Vector3(.5, 1.8, -1), target = HOME.clone(), targetTo = HOME.clone();

  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75) * quality);
    renderer.setSize(W, H, false);
    frame = getFrame(W, H);
    camera.aspect = W / H;
    D = H * frame.span / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * frame.w);
    measure(); once();
  }
  function measure() { tags.forEach(t => { t.w = t.a.offsetWidth || 60; t.h = t.a.offsetHeight || 26; }); }

  function mixLook(k) {
    const a = LOOK.dusk, b = LOOK.day;
    hemi.color.lerpColors(a.hemiS, b.hemiS, k); hemi.groundColor.lerpColors(a.hemiG, b.hemiG, k); hemi.intensity = a.hemi + (b.hemi - a.hemi) * k;
    sun.color.lerpColors(a.sunC, b.sunC, k); sun.intensity = a.sun + (b.sun - a.sun) * k;
    sun.position.set(-34 + 8 * k, 20 + 20 * k, 30); scene.fog.color.lerpColors(a.fog, b.fog, k);
    lampM.opacity = .95 * (1 - k); cars.forEach(c => { c.h.material.opacity = .9 * (1 - k); });
    renderer.shadowMap.needsUpdate = true;
  }

  function placeTags() {
    const done = [], list = tags.filter(t => t.on);
    list.forEach(t => { t.v.copy(anchors[t.id]).project(camera); t.x = (t.v.x + 1) / 2 * W; t.y = (1 - t.v.y) / 2 * H; });
    list.sort((a, b) => b.y - a.y).forEach(t => {
      const out = t.x < frame.x - 10 || t.x > frame.x + frame.w + 10;
      t.a.style.visibility = out ? 'hidden' : ''; if (out) return;
      const x = Math.max(frame.x + 4, Math.min(frame.x + frame.w - t.w - 4, t.x - t.w / 2));
      let y = t.y - t.h - 22;
      for (let k = 0; k < 12; k++) { const hit = done.find(r => x < r.x + r.w + 4 && x + t.w + 4 > r.x && y < r.y + r.h + 3 && y + t.h + 3 > r.y); if (!hit) break; y = hit.y - t.h - 4; }
      done.push({ x, y, w: t.w, h: t.h });
      t.a.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      t.a.style.setProperty('--stem', Math.max(0, t.y - y - t.h - 3).toFixed(1) + 'px');
      t.a.style.setProperty('--sx', Math.max(6, Math.min(t.w - 6, t.x - x)).toFixed(1) + 'px');
      t.a.style.zIndex = 100 - done.length;
    });
  }

  function step(dt) {
    const f = calm.matches ? 1 : 1 - Math.exp(-dt * 3.2);
    time += calm.matches ? 0 : dt;
    if (Math.abs(day - dayTo) > .002) { day += (dayTo - day) * f; if (Math.abs(day - dayTo) <= .002) day = dayTo; mixLook(day); }
    dim += ((filtered ? .22 : 1) - dim) * f;
    const wl = LOOK.dusk.win * (1 - day) * dim; lit.forEach(m => { m.emissiveIntensity = wl; });
    Object.values(homes).forEach(h => { h.now += (h.on - h.now) * f; h.m.emissiveIntensity = h.now * (1.9 - day * .5); h.s.material.opacity = h.now * (.85 - day * .45) * (filtered ? 1 : .75); });
    target.lerp(targetTo, f); zoom += (zoomTo - zoom) * f; az += (azTo - az) * f;
    const A = az + Math.sin(time * .16) * .13, el = frame.el, d = D * zoom;
    camera.position.set(target.x + Math.sin(A) * Math.cos(el) * d, target.y + Math.sin(el) * d, target.z + Math.cos(A) * Math.cos(el) * d);
    camera.lookAt(target);
    camera.setViewOffset(W, H, W / 2 - (frame.x + frame.w / 2), H / 2 - (frame.y + frame.h / 2), W, H);
    scene.fog.near = d + 14; scene.fog.far = d + 190;
    if (!calm.matches) cars.forEach(c => { c.g.position.x += c.v * dt; if (c.g.position.x > 52) c.g.position.x = -52; if (c.g.position.x < -52) c.g.position.x = 52; });
    camera.updateMatrixWorld();
    stage.style.setProperty('--hz', (frame.y + frame.h / 2 - Math.tan(el) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * H / 2).toFixed(0) + 'px');
    placeTags();
    renderer.render(scene, camera);
  }
  function loop(now) {
    if (!running) return;
    const gap = now - last; last = now;
    step(Math.min(.05, gap / 1000 || .016));
    // Телефон не успевает: снижаем чёткость, чтобы движение осталось плавным
    if (gap < 400) { seen++; slow += gap > 30 ? 1 : 0; }
    if (seen > 70) { if (slow > 35 && quality > .7) { quality -= .2; resize(); } seen = slow = 0; }
    requestAnimationFrame(loop);
  }
  function once() { if (!running) step(.016); }
  function toggle() {
    const go = visible && !document.hidden && !calm.matches;
    if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!go) { running = false; if (visible) once(); }
  }

  stage.addEventListener('pointerdown', e => { if (!e.target.closest('a,button')) drag = { x: e.clientX, a: azTo }; });
  addEventListener('pointermove', e => { if (drag) { azTo = Math.max(-.75, Math.min(.75, drag.a - (e.clientX - drag.x) * .005)); once(); } });
  ['pointerup', 'pointercancel'].forEach(k => addEventListener(k, () => { drag = null; }));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; toggle(); }, { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', toggle);
  calm.addEventListener('change', toggle);
  new ResizeObserver(resize).observe(stage);

  mixLook(0);
  return {
    setLabels(fn) { tags.forEach(t => { const x = fn(t.id); t.a.textContent = x.text; t.a.setAttribute('aria-label', x.label); }); measure(); once(); },
    setMatches(ids, active) {
      filtered = active;
      tags.forEach(t => { t.on = ids.includes(t.id); t.a.classList.toggle('off', !t.on); homes[t.id].on = t.on ? 1 : 0; });
      if (active && ids.length) {
        const b = new THREE.Box3(); ids.forEach(i => b.expandByPoint(anchors[i]));
        b.getCenter(targetTo); targetTo.y = Math.max(1.4, targetTo.y * .8);
        zoomTo = Math.max(.46, Math.min(W > 900 ? 1 : 1.4, (b.max.x - b.min.x + (W > 900 ? 14 : 9)) / frame.span));
      } else { targetTo.copy(HOME); zoomTo = 1; }
      once();
    },
    setDay(v) { dayTo = v ? 1 : 0; once(); },
    stats: () => { const t0 = performance.now(); for (let i = 0; i < 20; i++) step(.016); renderer.getContext().finish(); return { ms: (performance.now() - t0) / 20, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
    ready: () => { resize(); toggle(); }
  };
}

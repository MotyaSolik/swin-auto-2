'use strict';
// ---------- 3D-рендер Порт-Окорока (three.js) ----------
// Вся логика игры осталась на плоскости (x, y) как в первой части.
// Здесь мир просто показывается в 3D: x → X, y → Z, высота → Y.

const V3 = (x, y, h) => new THREE.Vector3(x, h, y);
let WINTER = false, SNOW_C = null;   // снежная карта (новогодний сезон)
let R3D_DT = 1 / 60;
const dtGlobal = () => R3D_DT;

// склейка кусочков (геометрия + матрица + цвет) в одну геометрию — меньше вызовов отрисовки
function mergeParts(parts) {
  parts.sort((a, b) => (a.group || 0) - (b.group || 0));
  const pos = [], nor = [], col = [], uv = [], groups = [];
  const tmpC = new THREE.Color();
  let cur = -1, start = 0, count = 0;
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.m) g.applyMatrix4(p.m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    tmpC.set(p.color || '#ffffff');
    const gr = p.group || 0;
    if (gr !== cur) { if (cur >= 0) groups.push([start, count, cur]); cur = gr; start += count; count = 0; }
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
      col.push(tmpC.r, tmpC.g, tmpC.b);
      uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    count += P.count;
    g.dispose();
  }
  if (cur >= 0) groups.push([start, count, cur]);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const [s, c, m] of groups) out.addGroup(s, c, m);
  out.computeBoundingSphere();
  return out;
}

// матрица: сдвиг, поворот (x, y, z) и масштаб
function M4(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  return m;
}

const GEO = {};
function geoInit() {
  GEO.box = new THREE.BoxGeometry(1, 1, 1);
  GEO.sph = new THREE.SphereGeometry(1, 14, 10);
  GEO.sphLo = new THREE.SphereGeometry(1, 9, 7);
  GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  GEO.cylLo = new THREE.CylinderGeometry(1, 1, 1, 8);
  GEO.cone = new THREE.ConeGeometry(1, 1, 8);
  GEO.wheel = new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2);
  GEO.wheelHi = new THREE.CylinderGeometry(1, 1, 1, 18).rotateX(Math.PI / 2);
  GEO.sphHi = new THREE.SphereGeometry(1, 22, 16);
  GEO.torus = new THREE.TorusGeometry(1, 0.32, 8, 20, Math.PI * 1.6);
  GEO.ico = new THREE.IcosahedronGeometry(1, 1);
  // конечность свинки: цилиндр, подвешенный за верхний конец
  GEO.limb = new THREE.CylinderGeometry(1, 0.85, 1, 8).translate(0, -0.5, 0);
}

// ---------- Модели машин ----------
const CarModel = {
  cache: {},
  // group 0 — краска (цвет машины), group 1 — постоянные детали (стёкла, колёса, фары)
  build(model) {
    if (this.cache[model]) return this.cache[model];
    const m = MODELS[model], L = m.l, Wd = m.w, parts = [];
    const B = (x0, x1, y0, y1, w, color, group, z = 0) =>
      parts.push({ geo: GEO.box, m: M4((x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, 0, x1 - x0, y1 - y0, w), color, group });
    const paint = 1, glass = '#253a52', glass2 = '#3b5a78', black = '#141416', chrome = '#c8c8c8';
    const hl = '#fff6c8', tl = '#d81e1e';
    const wheelR = model === 'truck' ? 6 : model === 'sports' ? 4.4 : 5;
    const wx = L / 2 - (model === 'truck' ? 12 : 9.5);
    for (const sx of [wx, -wx]) for (const sz of [-1, 1]) {
      parts.push({ geo: GEO.wheelHi, m: M4(sx, wheelR, sz * (Wd / 2 - 1.5), 0, 0, 0, wheelR, wheelR, 4.4), color: black, group: 1 });
      parts.push({ geo: GEO.wheelHi, m: M4(sx, wheelR, sz * (Wd / 2 + 0.72), 0, 0, 0, wheelR * 0.62, wheelR * 0.62, 0.5), color: chrome, group: 1 });
      parts.push({ geo: GEO.wheelHi, m: M4(sx, wheelR, sz * (Wd / 2 + 0.98), 0, 0, 0, wheelR * 0.25, wheelR * 0.25, 0.3), color: '#55575c', group: 1 });
    }
    if (m.bike) {   // мотоциклы: два колеса, бак, седло, руль и гонщик в шлеме
      parts.length = 0;
      const ch = model === 'chopper', wr = ch ? 4.6 : 4.2, ax = L / 2 - wr - 0.5;
      for (const sx of [ax, -ax]) {
        parts.push({ geo: GEO.wheelHi, m: M4(sx, wr, 0, 0, 0, 0, wr, wr, 2.4), color: black, group: 1 });
        parts.push({ geo: GEO.wheelHi, m: M4(sx, wr, 0, 0, 0, 0, wr * 0.55, wr * 0.55, 2.6), color: chrome, group: 1 });
      }
      B(-ax, ax, wr - 0.6, wr + 0.6, 1.6, '#333', 1);                                   // рама
      if (ch) {
        B(-2, 6, wr + 1, wr + 5, 6, paint, 0);                                          // бак
        B(-9, -2, wr + 1.2, wr + 3, 6.5, '#1a1a1a', 1);                                 // седло
        parts.push({ geo: GEO.cylLo, m: M4(ax - 2, wr + 6, 0, 0, 0, 0.6, 0.7, 12, 0.7), color: chrome, group: 1 });   // вилка
        B(ax - 6, ax - 5, wr + 10, wr + 15, 10, chrome, 1);                             // высокий руль
        B(-ax - 1, -2, 2.5, 3.5, 2, chrome, 1, 4);                                      // выхлоп
      } else {
        B(-3, 7, wr + 1, wr + 5.5, 6, paint, 0);
        B(-10, -3, wr + 2, wr + 4, 6, '#1a1a1a', 1);
        B(ax - 4, ax + 1, wr + 2, wr + 7, 7, paint, 0);                                  // обтекатель
        parts.push({ geo: GEO.cylLo, m: M4(ax - 1, wr + 4, 0, 0, 0, 0.35, 0.6, 9, 0.6), color: chrome, group: 1 });
        B(ax - 5, ax - 4, wr + 8, wr + 9, 9, '#222', 1);                                // руль
      }
      B(ax + 0.5, ax + 1.5, wr + 5, wr + 7, 3, hl, 1); B(-ax - 1.5, -ax - 0.5, wr + 3, wr + 4.5, 3, tl, 1);
      // гонщик
      parts.push({ geo: GEO.sph, m: M4(-4.5, wr + 9.5, 0, 0, 0, ch ? 0.25 : -0.35, 4.2, 6, 4.6), color: '#2a2a30', group: 1 });
      parts.push({ geo: GEO.sph, m: M4(ch ? -3.5 : -1.5, wr + 17, 0, 0, 0, 0, 3.6, 3.6, 3.6), color: ch ? '#26282c' : '#ff5c7a', group: 1 });
      B(ch ? -1 : 1, ch ? 0.2 : 2.2, wr + 16, wr + 18, 4, '#1a2a3a', 1);                // визор
      for (const z of [-3, 3]) parts.push({ geo: GEO.cylLo, m: M4(-1, wr + 6, z, 0, 0, 1.1, 1.3, 9, 1.3), color: '#2a2a30', group: 1 });
    } else if (m.boat) {   // катер: заострённый корпус, палуба, стекло, мотор
      parts.length = 0;
      const sh = new THREE.Shape(); sh.moveTo(-L / 2, -Wd / 2); sh.lineTo(L * 0.12, -Wd / 2); sh.quadraticCurveTo(L * 0.42, -Wd / 2, L / 2, 0); sh.quadraticCurveTo(L * 0.42, Wd / 2, L * 0.12, Wd / 2); sh.lineTo(-L / 2, Wd / 2); sh.closePath();
      const hull = new THREE.ExtrudeGeometry(sh, { depth: 7, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2);
      parts.push({ geo: hull, m: M4(0, 1, 0), color: paint, group: 0 });
      parts.push({ geo: hull, m: M4(0, 0.2, 0, 0, 0, 0, 1.02, 0.3, 1.02), color: '#1d3d8f', group: 1 });   // полоса у воды
      B(-L / 2 + 3, L * 0.2, 8.2, 9, Wd - 4, '#c9a27a', 1);                                               // палуба
      B(L * 0.05, L * 0.12, 9, 15, Wd - 5, glass2, 1);                                                    // ветровое стекло
      B(-L * 0.3, -L * 0.15, 9, 12, Wd - 6, '#2e6fd1', 1);                                                // сиденья
      B(-L / 2 - 3, -L / 2 + 1, 4, 14, 5, '#1a1a1e', 1);                                                  // мотор
      B(L * 0.3, L * 0.34, 9, 10, 2, hl, 1);
    } else if (model === 'heli') {
      parts.length = 0;
      parts.push({ geo: GEO.sph, m: M4(6, 16, 0, 0, 0, 0, 17, 11, 10), color: paint, group: 0 });              // кабина
      parts.push({ geo: GEO.sph, m: M4(14, 18, 0, 0, 0, 0, 10, 8, 8.4), color: glass, group: 1 });             // стекло
      parts.push({ geo: GEO.cyl, m: M4(-22, 18, 0, 0, 0, Math.PI / 2 + 0.06, 2.6, 34, 2.6), color: paint, group: 0 }); // хвост
      parts.push({ geo: GEO.box, m: M4(-38, 24, 0, 0, 0, 0.3, 7, 14, 1.4), color: paint, group: 0 });           // киль
      parts.push({ geo: GEO.box, m: M4(-36, 19, 0, 0, 0, 0, 5, 1.2, 12), color: paint, group: 0 });
      parts.push({ geo: GEO.box, m: M4(4, 27.5, 0, 0, 0, 0, 10, 3, 6), color: '#333', group: 1 });              // вал
      for (const z of [-8, 8]) {
        parts.push({ geo: GEO.cylLo, m: M4(4, 2, z, 0, 0, Math.PI / 2, 1.1, 34, 1.1), color: '#222', group: 1 });  // полозья
        parts.push({ geo: GEO.cylLo, m: M4(12, 5, z, 0, 0, 0, 0.8, 6, 0.8), color: '#222', group: 1 });
        parts.push({ geo: GEO.cylLo, m: M4(-4, 5, z, 0, 0, 0, 0.8, 6, 0.8), color: '#222', group: 1 });
      }
      parts.push({ geo: GEO.box, m: M4(6, 16, 10.1, 0, 0, 0, 12, 2, 0.4), color: '#ffffff', group: 1 });
      parts.push({ geo: GEO.box, m: M4(6, 16, -10.1, 0, 0, 0, 12, 2, 0.4), color: '#ffffff', group: 1 });
      return (this.cache[model] = mergeParts(parts));
    }
    if (model === 'truck') {
      const cab = L * 0.24;
      B(L / 2 - cab, L / 2, 4, 21, Wd - 1, paint, 0);                       // кабина
      B(L / 2 - cab * 0.45, L / 2 + 0.3, 13, 20, Wd - 3, glass, 1);           // лобовое
      B(-L / 2, L / 2 - cab - 1, 5, 27, Wd, '#e3ddd0', 1);                    // кузов-холодильник
      B(-L / 2 - 0.2, L / 2 - cab - 1, 12, 18, Wd + 0.4, '#e25b7a', 1);       // розовая полоса «САЛО»
      B(-L / 2, L / 2, 3, 5.5, Wd - 2, '#3a3a3e', 1);                         // рама
      B(L / 2, L / 2 + 0.8, 7, 10, Wd - 6, chrome, 1);
      B(L / 2 - 0.4, L / 2 + 0.6, 7, 10, 3, hl, 1, Wd / 2 - 3); B(L / 2 - 0.4, L / 2 + 0.6, 7, 10, 3, hl, 1, -Wd / 2 + 3);
    } else if (model === 'van' || model === 'sausage' || model === 'swat') {
      B(-L / 2, L / 2, 3.5, 21, Wd, paint, 0);
      B(L / 2 - 9, L / 2 + 0.3, 13, 19.5, Wd - 2.5, glass, 1);                 // лобовое
      B(-L / 2 + 8, L / 2 - 10, 13.5, 18.5, Wd + 0.3, glass2, 1);              // боковые окна
      B(-L / 2 - 0.3, -L / 2 + 8, 6, 9, Wd - 4, '#2a2a2e', 1);                 // бампер
      B(L / 2 - 0.4, L / 2 + 0.6, 8, 11, 4, hl, 1, Wd / 2 - 3.5); B(L / 2 - 0.4, L / 2 + 0.6, 8, 11, 4, hl, 1, -Wd / 2 + 3.5);
      B(-L / 2 - 0.6, -L / 2 + 0.4, 9, 13, 3, tl, 1, Wd / 2 - 2.5); B(-L / 2 - 0.6, -L / 2 + 0.4, 9, 13, 3, tl, 1, -Wd / 2 + 2.5);
      if (model === 'swat') {   // Хрюцназ: броня, решётка, белая надпись-полоса
        B(-L / 2 - 0.2, L / 2 - 9, 12, 16, Wd + 0.4, '#e8e8e8', 1);
        B(L / 2 - 0.4, L / 2 + 1.6, 3, 9, Wd - 2, '#333', 1);
        for (let k = 0; k < 4; k++) B(L / 2 + 1.4, L / 2 + 2, 4 + k * 1.4, 4.6 + k * 1.4, Wd - 4, '#555', 1);
      }
      if (model === 'sausage') {   // огромная сосиска на крыше
        parts.push({ geo: GEO.cyl, m: M4(-2, 29, 0, 0, 0, Math.PI / 2, 7, L * 0.66, 7), color: '#c8553a', group: 1 });
        parts.push({ geo: GEO.sph, m: M4(-2 - L * 0.33, 29, 0, 0, 0, 0, 7, 7, 7), color: '#c8553a', group: 1 });
        parts.push({ geo: GEO.sph, m: M4(-2 + L * 0.33, 29, 0, 0, 0, 0, 7, 7, 7), color: '#c8553a', group: 1 });
        parts.push({ geo: GEO.box, m: M4(-2, 36.2, 0, 0, 0, 0, L * 0.5, 1.2, 1.6), color: '#ffd23f', group: 1 });
        B(-6, 2, 21, 22.5, 4, '#555', 1);
        B(-L / 2 - 0.2, L / 2 - 9, 6, 11, Wd + 0.4, '#d83030', 1);
      }
    } else {
      // легковые: силуэт кузова «выдавлен» из бокового профиля со скруглёнными краями
      const sports = model === 'sports', pick = model === 'pickup';
      const h1 = sports ? 8.2 : pick ? 11 : 10, h2 = sports ? 14 : pick ? 18 : 16.8, y0 = 3;
      const cab0 = sports ? -L * 0.2 : pick ? -L * 0.04 : -L * 0.25, cab1 = sports ? L * 0.1 : pick ? L * 0.24 : L * 0.15;
      const r = -L / 2, f = L / 2, bev = 1.1, ws = sports ? 8 : 6;
      const shape = pts => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath(); return sh; };
      const ext = (sh, depth, bv) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 3 }).translate(0, 0, -depth / 2);
      const body = pick
        ? [[r + 1, y0], [f - 1, y0], [f, y0 + 2], [f, h1 - 2.5], [f - 2, h1 - 0.6], [cab1 + ws, h1 + 0.4], [cab1, h2], [cab0 + 1, h2], [cab0, h1 + 0.5], [r + 1, h1], [r, h1 - 2], [r, y0 + 2]]
        : [[r + 1, y0], [f - 1, y0], [f, y0 + 2], [f, h1 - 2.5], [f - 2, h1 - 0.6], [cab1 + ws, h1 + 0.4], [cab1, h2], [cab0 + 2.5, h2], [cab0 - (sports ? 6 : 3.5), h1 + 0.3], [r + 1.5, h1], [r, h1 - 2], [r, y0 + 2]];
      parts.push({ geo: ext(shape(body), Wd - bev * 2, bev), m: null, color: paint, group: 0 });
      // боковые окна (чуть шире кузова) и стойка между ними
      const gw = pick ? [[cab0 + 0.8, h1 + 1], [cab1 + ws * 0.72, h1 + 1], [cab1 - 0.4, h2 - 1], [cab0 + 1.4, h2 - 1]]
        : [[cab0 - (sports ? 4.6 : 2.4), h1 + 0.9], [cab1 + ws * 0.72, h1 + 0.9], [cab1 - 0.4, h2 - 0.9], [cab0 + 2.8, h2 - 0.9]];
      parts.push({ geo: ext(shape(gw), Wd + 0.3, 0), m: null, color: glass, group: 1 });
      if (!sports && !pick) B((cab0 + cab1) / 2 - 0.7, (cab0 + cab1) / 2 + 0.7, h1, h2 - 0.4, Wd + 0.5, paint, 0);
      // лобовое и заднее стекло по скату
      const slope = (x1, y1, x2, y2, w) => {
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, sgn = nx * (x1 > 0 ? 1 : -1) < 0 ? -1 : 1;
        parts.push({ geo: GEO.box, m: M4((x1 + x2) / 2 + nx * 0.45 * sgn, (y1 + y2) / 2 + ny * 0.45 * sgn, 0, 0, 0, Math.atan2(dy, dx), len * 0.88, 0.5, w), color: glass2, group: 1 });
      };
      slope(cab1 + ws, h1 + 0.4, cab1, h2, Wd - 3.4);
      if (!pick) slope(cab0 - (sports ? 6 : 3.5), h1 + 0.3, cab0 + 2.5, h2, Wd - 4);
      else B(cab0 - 0.3, cab0 + 0.3, h1 + 1.5, h2 - 1.5, Wd - 4, glass2, 1);
      if (pick) { B(r + 1.5, cab0 - 0.5, h1 - 4, h1 + 0.3, Wd - 2.6, '#3a2e22', 1); B(r + 1.5, cab0 - 0.5, h1, h1 + 1.6, 1, paint, 0, Wd / 2 - 1.3); B(r + 1.5, cab0 - 0.5, h1, h1 + 1.6, 1, paint, 0, -Wd / 2 + 1.3); }
      // фары с хромовой оправой, решётка, фонари, бамперы, номера, зеркала, ручки
      for (const z of [Wd / 2 - 3.6, -Wd / 2 + 3.6]) {
        B(f - 0.3, f + 0.5, h1 - 4.2, h1 - 1, 5.2, chrome, 1, z);
        B(f + 0.2, f + 0.8, h1 - 3.8, h1 - 1.4, 4.4, hl, 1, z);
        B(r - 0.8, r + 0.2, h1 - 4, h1 - 1.2, 4.6, tl, 1, z);
        parts.push({ geo: GEO.box, m: M4(cab1 + ws * 0.6, h1 + 1.6, Math.sign(z) * (Wd / 2 + 1.2), 0, 0, 0, 2.4, 1.8, 2.2), color: paint, group: 0 });
        B(-1.5, 0.5, h1 - 1.6, h1 - 0.9, Wd + 0.5, chrome, 1);
      }
      B(f + 0.1, f + 0.7, h1 - 4.4, h1 - 1.6, Wd - 11, '#18181c', 1);                       // решётка
      B(f - 0.4, f + 1.4, y0, y0 + 2.6, Wd - 1, '#2a2a2e', 1);                              // бамперы
      B(r - 1.4, r + 0.4, y0, y0 + 2.6, Wd - 1, '#2a2a2e', 1);
      B(f + 1.4, f + 1.8, y0 + 0.5, y0 + 2.2, 6.4, '#f2f2f2', 1);                           // номера
      B(r - 1.8, r - 1.4, y0 + 0.5, y0 + 2.2, 6.4, '#f2f2f2', 1);
      B(-L / 2 + 6, L / 2 - 6, y0 - 0.3, y0 + 0.4, Wd + 0.2, '#1a1a1e', 1);                 // пороги
      if (sports) {
        B(r + 0.5, r + 4.5, h1 + 3.2, h1 + 4.1, Wd - 1.6, black, 1);                         // антикрыло
        for (const z of [Wd / 2 - 3, -Wd / 2 + 3]) B(r + 1.5, r + 2.5, h1 + 0.3, h1 + 3.3, 1.4, black, 1, z);
        for (const z of [2, -2]) B(r + 2, f - 1, h1 + 0.35, h1 + 0.75, 1.8, '#ffffff', 1, z);
      }
      if (model === 'taxi') {
        B(-3, 3, h2 + 0.6, h2 + 4.2, 9, '#ffffff', 1); B(-2.6, 2.6, h2 + 1.2, h2 + 3.6, 9.3, '#111', 1);
        for (let k = 0; k < 6; k++) B(r + 6 + k * 6, r + 9 + k * 6, h1 - 3.6, h1 - 1.4, Wd + 0.4, k % 2 ? '#111' : '#f5c518', 1);
      }
      if (model === 'police') {
        B(r + 1, f - 1, h1 - 4.4, h1 - 1.6, Wd + 0.4, '#1d3d8f', 1);
        B(cab1 + 1, f - 3, h1 + 0.1, h1 + 0.5, 9, '#1d3d8f', 1);
      }
      if (model === 'gang') {
        for (const sz of [-1, 1]) parts.push({ geo: GEO.cone, m: M4(f + 3, h1 - 3, sz * (Wd / 2 - 3.5), 0, 0, -Math.PI / 2 - 0.3, 1.6, 8, 1.6), color: '#f3eedc', group: 1 });
        B(-L * 0.42, -L * 0.12, h1 + 0.3, h1 + 0.8, 4, '#b8a040', 1);
      }
    }
    // фары и задние фонари — свои материалы (светятся ночью)
    for (const q of parts) { if (q.color === hl) q.group = 2; else if (q.color === tl) q.group = 3; }
    const geo = mergeParts(parts);
    return (this.cache[model] = geo);
  },
};

// ---------- Модели свинок ----------
const PigModel = {
  cache: new Map(),
  // тело одной сборкой (вершинные цвета), конечности — отдельно для анимации
  body(shirt, skin, hat, kind, look) {
    const lk = kind === 'player' ? (look || { hat: 'gold', glasses: 'shades' }) : null;
    const key = shirt + skin + (hat || '') + kind + (lk ? lk.hat + lk.glasses : '');
    if (this.cache.has(key)) return this.cache.get(key);
    const parts = [], S = (geo, m, color) => parts.push({ geo, m, color });
    const dark = shade(skin, -0.22), eye = '#1a1012';
    S(GEO.sphHi, M4(0, 12.8, 0, 0, 0, 0, 6.3, 7.6, 7.1), shirt);                    // туловище
    S(GEO.torus, M4(1.2, 18.6, 0, Math.PI / 2, 0, 0, 4.6, 4.6, 3), shade(shirt, -0.3)); // воротник
    S(GEO.sph, M4(-0.6, 7.2, 0, 0, 0, 0, 5.4, 3.6, 6.4), kind === 'player' ? '#2a2a30' : shade(shirt, -0.25)); // штаны
    S(GEO.sphHi, M4(1.4, 22.6, 0, 0, 0, 0, 6.4, 6.1, 6.4), skin);                   // голова
    for (const z of [-1, 1]) S(GEO.sphLo, M4(5.2, 21, z * 3.9, 0, 0, 0, 1.4, 1, 1.2), '#ff8fa8');   // румянец
    S(GEO.wheelHi, M4(7.4, 21.8, 0, 0, Math.PI / 2, 0, 2.6, 3, 3.4), dark);          // пятачок
    S(GEO.wheelHi, M4(9.0, 21.8, 0, 0, Math.PI / 2, 0, 2.3, 2.6, 0.3), shade(skin, -0.3));
    S(GEO.sphLo, M4(9.05, 22.3, 1.1, 0, 0, 0, 0.6, 0.85, 0.55), '#5a2333');
    S(GEO.sphLo, M4(9.05, 22.3, -1.1, 0, 0, 0, 0.6, 0.85, 0.55), '#5a2333');
    for (const z of [-1, 1]) {
      S(GEO.cone, M4(-0.6, 28.2, z * 3.9, z * 0.45, 0, 0.25, 2.3, 4.6, 1.5), dark);  // уши
      if (!lk || lk.glasses === 'none') { S(GEO.sphLo, M4(6.0, 24.5, z * 2.5, 0, 0, 0, 1.0, 1.25, 1.0), '#ffffff'); S(GEO.sphLo, M4(6.85, 24.5, z * 2.45, 0, 0, 0, 0.5, 0.75, 0.55), eye); }
    }
    S(GEO.torus, M4(-6.9, 12, 0, 0, Math.PI / 2, 0, 1.4, 1.4, 1.4), skin);           // хвостик-закорючка
    if (lk) {   // одежда игрока из «Хрю-Шик»
      if (lk.glasses === 'shades') S(GEO.box, M4(6.4, 24.6, 0, 0, 0, 0, 1.3, 2.1, 8.4), '#0d0d0f');
      if (lk.glasses === 'hearts') for (const z of [-1, 1]) S(GEO.sphLo, M4(6.6, 24.6, z * 2.4, 0, 0, 0, 0.6, 1.7, 1.8), '#ff3d8b');
      hat = null;
      if (lk.hat === 'gold') { S(GEO.cyl, M4(0.8, 28.9, 0, 0, 0, 0, 4.6, 4.2, 4.6), '#c9a227'); S(GEO.cyl, M4(0.8, 27.1, 0, 0, 0, 0, 7.6, 0.7, 7.6), '#c9a227'); S(GEO.cyl, M4(0.8, 27.8, 0, 0, 0, 0, 4.7, 1.1, 4.7), '#1b1b1b'); }
      if (lk.hat === 'cap') { S(GEO.sphHi, M4(0.6, 27.6, 0, 0, 0, 0, 5.4, 3, 5.6), '#e74c3c'); S(GEO.box, M4(-5.4, 27.2, 0, 0, 0, 0.1, 5, 0.6, 6.4), '#c0392b'); }
      if (lk.hat === 'cowboy') { S(GEO.cyl, M4(0.8, 27.3, 0, 0, 0, 0, 9.5, 0.7, 9.5), '#8a5a2a'); S(GEO.cyl, M4(0.8, 29.5, 0, 0, 0, 0, 4.6, 4.4, 4.4), '#7a4a22'); S(GEO.cyl, M4(0.8, 28, 0, 0, 0, 0, 4.7, 0.8, 4.5), '#3a2a1a'); }
      if (lk.hat === 'crown') { S(GEO.cyl, M4(0.8, 28.8, 0, 0, 0, 0, 4.6, 2.8, 4.6), '#ffcc33'); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; S(GEO.cone, M4(0.8 + Math.cos(a) * 3.6, 31.6, Math.sin(a) * 3.6, 0, 0, 0, 1.2, 3.2, 1.2), '#ffcc33'); } S(GEO.sphLo, M4(5.3, 28.8, 0, 0, 0, 0, 0.9, 0.9, 0.9), '#d83030'); }
      if (lk.hat === 'santa') { S(GEO.cone, M4(-0.6, 31.5, 0, 0, 0, 0.5, 5.4, 9, 5.4), '#d42a2a'); S(GEO.cyl, M4(0.8, 27.4, 0, 0, 0, 0, 5.9, 1.8, 5.9), '#ffffff'); S(GEO.sphLo, M4(-4.8, 34.5, 0, 0, 0, 0, 1.7, 1.7, 1.7), '#ffffff'); }
      if (lk.hat === 'bow') { S(GEO.sphLo, M4(0.5, 29.2, 0, 0, 0, 0, 1.5, 1.4, 1.5), '#ff3d8b'); for (const z of [-1, 1]) S(GEO.cone, M4(0.5, 29.2, z * 2.6, z * Math.PI / 2, 0, 0, 2.2, 4, 1.2), '#ff3d8b'); }
    }
    if (kind === 'player') {
      S(new THREE.TorusGeometry(5.2, 0.55, 6, 18), M4(1.3, 17.2, 0, Math.PI / 2, 0, 0.25), '#ffd54a'); // цепь
    }
    if (kind === 'maxim') {   // бантик и блёстки
      S(GEO.sphLo, M4(0.5, 29.2, 0, 0, 0, 0, 1.5, 1.4, 1.5), '#ff3d8b');
      for (const z of [-1, 1]) S(GEO.cone, M4(0.5, 29.2, z * 2.6, z * Math.PI / 2, 0, 0, 2.2, 4, 1.2), '#ff3d8b');
      for (const z of [-1, 1]) S(GEO.sphLo, M4(6.6, 25.4, z * 2.5, 0, 0, 0, 0.9, 0.25, 1.1), '#3a1030');   // реснички
      S(GEO.torus, M4(1.2, 17.6, 0, Math.PI / 2, 0, 0.2, 5.1, 5.1, 2), '#ffffff');   // жемчужное ожерелье
      for (const z of [-1, 1]) { S(GEO.sphHi, M4(-3.6, 23.5, z * 6.2, 0, 0, 0, 2.6, 3.6, 2.6), '#e8b04a'); S(GEO.sphLo, M4(-2.2, 26, z * 5.6, 0, 0, 0, 1.2, 1.2, 1.2), '#ff3d8b'); }   // косички с резинками
      S(GEO.sphHi, M4(-1.2, 26.4, 0, 0, 0, 0, 5.6, 3.4, 6.2), '#e8b04a');   // чёлка-причёска
      S(GEO.box, M4(9.2, 20.4, 0, 0, 0, 0, 0.4, 0.6, 2.4), '#d81e5a');   // помада
      hat = null;
    }
    if (hat === 'santa') {   // новогодний колпак (и борода у Деда Хрюроза)
      S(GEO.cone, M4(-0.6, 31.5, 0, 0, 0, 0.5, 5.4, 9, 5.4), '#d42a2a');
      S(GEO.torus, M4(0.8, 27.4, 0, Math.PI / 2, 0, 0, 5.8, 5.8, 4), '#ffffff');
      S(GEO.cyl, M4(0.8, 27.4, 0, 0, 0, 0, 5.9, 1.6, 5.9), '#ffffff');
      S(GEO.sphLo, M4(-4.8, 34.5, 0, 0, 0, 0, 1.7, 1.7, 1.7), '#ffffff');
      if (kind === 'santa') { S(GEO.sphHi, M4(6.2, 18.6, 0, 0, 0, 0, 3.6, 5.2, 5.2), '#ffffff'); S(GEO.sphLo, M4(7.6, 22.8, 0, 0, 0, 0, 1.6, 1.2, 4.2), '#ffffff'); S(GEO.box, M4(0.4, 11, 0, 0, 0, 0, 13, 1.8, 14.6), '#1a1a1a'); }
      hat = null;
    }
    if (hat) {
      if (kind === 'cop') {
        S(GEO.cyl, M4(1, 28.4, 0, 0, 0, 0, 5.4, 3.2, 5.4), hat);
        S(GEO.box, M4(5.5, 27.1, 0, 0, 0, -0.15, 5, 0.8, 7.5), '#111');
        S(GEO.sphLo, M4(5.4, 28.6, 0, 0, 0, 0, 0.9, 0.9, 0.5), '#ffd54a');
      } else {
        S(GEO.cyl, M4(0.8, 28.9, 0, 0, 0, 0, 4.6, 4.2, 4.6), hat);
        S(GEO.cyl, M4(0.8, 27.1, 0, 0, 0, 0, 7.6, 0.7, 7.6), hat);
        if (kind === 'player') S(GEO.cyl, M4(0.8, 27.8, 0, 0, 0, 0, 4.7, 1.1, 4.7), '#1b1b1b');
      }
    }
    if (kind === 'cop') S(GEO.sphLo, M4(4.6, 15, 3.2, 0, 0, 0, 1.2, 1.2, 0.6), '#ffd54a');   // жетон
    if (kind === 'swat') {   // бронежилет, шлем с забралом, автомат
      S(GEO.box, M4(0.4, 13.5, 0, 0, 0, 0, 13, 9, 14.4), '#3a4a2e');
      S(GEO.sphHi, M4(0.8, 27.4, 0, 0, 0, 0, 6.2, 4.4, 6.6), '#15171a');
      S(GEO.box, M4(6.2, 24.6, 0, 0, 0, 0, 1, 2.6, 8.6), '#2a3a4a');
      S(GEO.box, M4(6, 14.5, -5.5, 0, 0, 0, 11, 1.6, 1.6), '#0d0d0f');
    }
    const g = mergeParts(parts);
    this.cache.set(key, g);
    return g;
  },
};

// ---------- Сам рендер ----------
const R3D = {
  ok: false, frameId: 0, markers: [], overlays: [],
  gfx: 'mid',

  init() {
    const cv = document.getElementById('gl');
    try {
      this.ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { console.error(e); return; }
    this.ok = true;
    try { this.gfx = localStorage.getItem('swinauto2.gfx') || (Touch.on ? 'mid' : 'high'); } catch (e) { /* по умолчанию */ }
    geoInit();
    WINTER = typeof NY !== 'undefined' && NY.on(); SNOW_C = new THREE.Color('#f2f6fa');
    const ren = this.ren;
    ren.setClearColor(0x8fc4f0, 1);
    ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.25;
    ren.shadowMap.enabled = this.gfx !== 'low';
    ren.shadowMap.type = this.gfx === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.sky = new THREE.Color('#9fd0ff');
    this.scene.fog = new THREE.Fog(this.sky, 1400, 3600);
    this.cam = new THREE.PerspectiveCamera(42, 1, 6, 5200);
    this.hemi = new THREE.HemisphereLight(0xeaf4ff, 0x7a6a55, 1.25);
    this.sun = new THREE.DirectionalLight(0xfff0dc, 2.0);
    this.sun.position.set(-0.55, 1, 0.3);
    // тени от солнца: «коробка» теней ездит за камерой
    const sm = this.gfx === 'high' ? 2048 : 1024, sc = this.sun.shadow.camera;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(sm, sm);
    sc.left = -950; sc.right = 950; sc.top = 950; sc.bottom = -950; sc.near = 10; sc.far = 3000;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 1.5;
    this.scene.add(this.sun.target);
    // вспышка взрыва: свет есть всегда (яркость 0), чтобы шейдеры не пересобирались
    this.flash = new THREE.PointLight(0xffa040, 0, 520, 1.6);
    this.scene.add(this.hemi, this.sun, this.flash);
    this.booms = [];
    this.mats();
    this.buildSky();
    this.buildWater();
    this.buildGround();
    this.buildBuildings();
    this.buildTrees();
    this.buildProps();
    this.buildLights();
    this.buildDynamic();
    this.buildClouds();
    this.player = this.makePig('#1b1b1b', '#ffb3c6', '#c9a227', 'player');
    this.scene.add(this.player.root);
    this.resize();
  },

  resize() {
    if (!this.ok) return;
    const pr = { high: Math.min(DPR, 2), mid: Math.min(DPR, 1.35), low: Math.min(DPR, 0.85) }[this.gfx] || 1;
    this.ren.setPixelRatio(pr);
    this.ren.setSize(W, H, false);
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
  },

  setGfx(q) {
    this.gfx = q;
    this.ren.shadowMap.enabled = q !== 'low';
    this.ren.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    try { localStorage.setItem('swinauto2.gfx', q); } catch (e) { /* без хранилища */ }
    this.resize();
  },

  // ---------- материалы ----------
  mats() {
    const L = o => new THREE.MeshLambertMaterial(o);
    this.cut = { cam: new THREE.Vector3(), focus: new THREE.Vector3(), on: { value: 0 } };
    this.nightU = { value: 0 };
    const cutU = { uCutA: { value: this.cut.cam }, uCutB: { value: this.cut.focus }, uCutOn: this.cut.on, uNight: this.nightU };
    // «просвет» в домах между камерой и свинкой, чтобы её не загораживало
    const addCut = (m, extraFrag) => {
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, cutU, { uGlass: { value: new THREE.Color('#7fa7c9') } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWPos; uniform vec3 uCutA; uniform vec3 uCutB; uniform float uCutOn; uniform vec3 uGlass; uniform float uNight;`)
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uCutOn > 0.5) {
  vec3 ab = uCutB - uCutA; float t = clamp(dot(vWPos - uCutA, ab) / dot(ab, ab), 0.0, 1.0);
  float d = length(vWPos - (uCutA + ab * t));
  if (t < 0.9 && vWPos.y > 9.0) {
    float k = d / 52.0;
    float pat = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
    if (k < 0.6 || (k < 1.0 && pat > 0.5)) discard;
  }
}`);
        if (extraFrag) sh.fragmentShader = extraFrag(sh.fragmentShader);
      };
      return m;
    };
    this.M = {
      walls: addCut(L({ map: this.windowTex(), vertexColors: true }), f => f
        .replace('#include <map_fragment>', `vec4 wt = texture2D(map, vMapUv);
diffuseColor.rgb = mix(vColor * wt.g, uGlass * (0.7 + 0.6 * wt.b), wt.r);
// ночью часть окон горит тёплым светом
vec2 wcell = floor(vMapUv) + floor(vWPos.xz / 61.0) * 7.0;
float wlit = step(0.52, fract(sin(dot(wcell, vec2(12.9898, 78.233))) * 43758.5453)) * step(0.5, wt.r);
totalEmissiveRadiance += vec3(1.0, 0.76, 0.4) * wlit * uNight * 0.85;`)
        .replace('#include <color_fragment>', '')),
      roofs: addCut(L({ vertexColors: true })),
      vcol: L({ vertexColors: true }),
      wreck: L({ color: '#3a3a3a' }),
      wreckV: L({ color: '#555555', vertexColors: true }),
      shadow: new THREE.MeshBasicMaterial({ map: this.blobTex(), transparent: true, depthWrite: false, opacity: 0.55, color: 0x000000 }),
      skid: new THREE.MeshBasicMaterial({ color: 0x101012, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      trunk: L({ color: '#6b4a2e' }),
      leaf: L({ color: '#ffffff' }),
      pole: L({ color: '#2c2c33' }),
      none: new THREE.MeshBasicMaterial({ visible: false }),
      hl: new THREE.MeshBasicMaterial({ color: '#fff6d8' }),     // фары светятся всегда
      tl: new THREE.MeshBasicMaterial({ color: '#9a1414' }),     // задние фонари: ночью ярче
    };
    this.colorMats = new Map();
  },

  // блестящая краска машин (блики от солнца и фонарей)
  paintMat(c) {
    this.paintMats = this.paintMats || new Map();
    let m = this.paintMats.get(c);
    if (!m) { m = new THREE.MeshPhongMaterial({ color: c, specular: '#666666', shininess: 70 }); this.paintMats.set(c, m); }
    return m;
  },

  colMat(c) {
    let m = this.colorMats.get(c);
    if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); this.colorMats.set(c, m); }
    return m;
  },

  // текстура окон: R — маска стекла, G — яркость стены, B — блик на стекле
  windowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgb(0,200,0)'; g.fillRect(0, 58, 64, 6);           // межэтажная полоса
    g.fillStyle = 'rgb(0,170,0)'; g.fillRect(13, 11, 38, 38);          // рама
    const gr = g.createLinearGradient(15, 13, 49, 47);
    gr.addColorStop(0, 'rgb(255,0,255)'); gr.addColorStop(0.45, 'rgb(255,0,90)'); gr.addColorStop(1, 'rgb(255,0,30)');
    g.fillStyle = gr; g.fillRect(15, 13, 34, 34);
    g.fillStyle = 'rgb(0,150,0)'; g.fillRect(31, 13, 2, 34);           // переплёт
    g.fillStyle = 'rgb(0,190,0)'; g.fillRect(11, 49, 42, 3);           // подоконник
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  },

  blobTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  },

  textTex(text, color, w, h, bg) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; rrect(g, 2, 2, w - 4, h - 4, h * 0.18); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 4; g.stroke(); }
    let fs = h * 0.56;
    g.font = `${fs}px ${FONT}`;
    while (g.measureText(text).width > w * 0.9 && fs > 8) { fs -= 2; g.font = `${fs}px ${FONT}`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = fs * 0.22; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText(text, w / 2, h / 2 + 2);
    g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  },

  // ---------- небо и вода ----------
  buildSky() {
    const geo = new THREE.SphereGeometry(4600, 24, 12), col = [], P = geo.attributes.position;
    const top = new THREE.Color('#3f8de0'), hor = new THREE.Color('#cfe8ff'), low = new THREE.Color('#9fc6e8');
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i) / 4600, c = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.6)) : hor.clone().lerp(low, Math.min(1, -y * 3));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.skyMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);
  },

  buildWater() {
    const M = World.N * T;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshPhongMaterial({ color: '#2b78bd', specular: '#9fc8ff', shininess: 90 }));
    w.receiveShadow = true;
    w.rotation.x = -Math.PI / 2; w.position.set(M / 2, -5, M / 2);
    this.scene.add(w);
    // блики волн
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.lineCap = 'round';
    const R = mulberry32(7);
    for (let k = 0; k < 40; k++) { const x = R() * 256, y = R() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 6, x + 18, y); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(55, 55);
    this.waveTex = t;
    const wv = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.5, depthWrite: false }));
    wv.rotation.x = -Math.PI / 2; wv.position.set(M / 2, -4.5, M / 2);
    this.scene.add(wv);
  },

  // ---------- земля: тайлы первой части, нарисованные в текстуры ----------
  buildGround() {
    const CT = 24, S = 0.5, n = World.N / CT, px = CT * T * S;
    const an = this.ren.capabilities.getMaxAnisotropy();
    if (!Lights.nodes) Lights.build();
    for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
      const c = document.createElement('canvas'); c.width = c.height = px;
      const g = c.getContext('2d');
      g.scale(S, S);
      for (let ty = 0; ty < CT; ty++) for (let tx = 0; tx < CT; tx++)
        Render.drawTile(g, cx * CT + tx, cy * CT + ty, tx * T, ty * T);
      g.translate(-cx * CT * T, -cy * CT * T);
      this.stopLines(g);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, an);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CT * T, CT * T), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }));
      mesh.receiveShadow = true;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((cx + 0.5) * CT * T, 0, (cy + 0.5) * CT * T);
      this.scene.add(mesh);
    }
  },

  stopLines(g) {
    g.fillStyle = 'rgba(245,245,245,0.85)';
    for (const nd of Lights.nodes.values()) {
      const cx = World.nodeX(nd.i), cy = World.nodeY(nd.j), x0 = cx - T, x1 = cx + T, y0 = cy - T, y1 = cy + T;
      g.fillRect(x0 - T - 6, cy, 5, T); g.fillRect(x1 + T + 1, y0, 5, T);
      g.fillRect(x0, y0 - T - 6, T, 5); g.fillRect(cx, y1 + T + 1, T, 5);
    }
  },

  // ---------- дома одной сборкой ----------
  floorH: 23, bay: 34,
  bHeight(b) { return Math.max(1, Math.round(b.hgt * 3)) * this.floorH + 5; },

  buildBuildings() {
    const W_ = { p: [], n: [], c: [], u: [] }, R_ = { p: [], n: [], c: [] };
    const col = new THREE.Color();
    const quad = (A, a, b, c, d, nrm, color, uvs) => {
      col.set(color);
      if (WINTER && nrm[1] > 0.5) col.lerp(SNOW_C, 0.85);   // зимой всё, что смотрит вверх, — под снегом
      for (const [v, k] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) {
        A.p.push(v[0], v[1], v[2]); A.n.push(nrm[0], nrm[1], nrm[2]); A.c.push(col.r, col.g, col.b);
        if (A.u) A.u.push(uvs[k][0], uvs[k][1]);
      }
    };
    // коробка в «крышной» сборке (без окон)
    const rbox = (x0, z0, x1, z1, y0, y1, color, sideCol) => {
      const s = sideCol || shade(color, -0.18);
      quad(R_, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], color);
      quad(R_, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], s);
      quad(R_, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], s);
      quad(R_, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], s);
      quad(R_, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], s);
    };
    this.bInfo = [];
    for (const b of World.buildings) {
      const x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T;
      if (b.cont) {   // контейнер: без окон, с рёбрами, иногда в два яруса
        const ch = b.hgt > 0.5 ? 52 : 26, c = b.wall, ins = 4;
        const cx0 = x0 + ins, cx1 = x1 - ins, cz0 = z0 + ins, cz1 = z1 - ins;
        for (let k = 0; k < (ch > 30 ? 2 : 1); k++) {
          const y0 = k * 26, col = k ? shade(c, 0.12) : c;
          rbox(cx0, cz0, cx1, cz1, y0, y0 + 25, col, shade(col, -0.12));
          for (let r = 1; r < 8; r++) { const xx = lerp(cx0, cx1, r / 8); rbox(xx - 0.6, cz0 - 0.5, xx + 0.6, cz1 + 0.5, y0 + 1, y0 + 24, shade(col, -0.25)); }
        }
        this.bInfo.push({ b, x0, z0, x1, z1, h: ch });
        continue;
      }
      const h = this.bHeight(b), fl = (h - 5) / this.floorH;
      const wc = shade(b.wall, 0.38 + (b.d === 4 ? 0.1 : 0));
      const ux = (x1 - x0) / this.bay, uz = (z1 - z0) / this.bay;
      // стены (окна по сетке: u — пролёты, v — этажи)
      quad(W_, [x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], wc, [[0, 0], [ux, 0], [ux, fl], [0, fl]]);
      quad(W_, [x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1], wc, [[0, 0], [ux, 0], [ux, fl], [0, fl]]);
      quad(W_, [x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [1, 0, 0], wc, [[0, 0], [uz, 0], [uz, fl], [0, fl]]);
      quad(W_, [x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [-1, 0, 0], wc, [[0, 0], [uz, 0], [uz, fl], [0, fl]]);
      // крыша и парапет
      quad(R_, [x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0], [0, 1, 0], b.roof);
      const pc = shade(b.roof, -0.28), e = 3.5;
      rbox(x0, z0, x1, z0 + e, h, h + 4, pc); rbox(x0, z1 - e, x1, z1, h, h + 4, pc);
      rbox(x0, z0, x0 + e, z1, h, h + 4, pc); rbox(x1 - e, z0, x1, z1, h, h + 4, pc);
      // цокольный этаж — тёмная полоса
      rbox(x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6, 0, 3, shade(b.wall, -0.1), shade(b.wall, -0.1));
      // кондиционеры и будки на крыше
      const R = mulberry32(b.seed);
      const nn = 1 + Math.floor(R() * Math.min(4, b.w * b.h / 3));
      for (let i = 0; i < nn; i++) {
        const w = 10 + R() * 14, d = 8 + R() * 12, hh = 5 + R() * 9;
        const px = x0 + 10 + R() * Math.max(1, x1 - x0 - 20 - w), pz = z0 + 10 + R() * Math.max(1, z1 - z0 - 20 - d);
        if (b.label && Math.abs(pz + d / 2 - (z0 + z1) / 2) < 22) continue;
        rbox(px, pz, px + w, pz + d, h, h + hh, shade(b.roof, 0.18));
      }
      this.bInfo.push({ b, x0, z0, x1, z1, h });
    }
    const mk = (A, mat, uv) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
      if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.scene.add(m); return m;
    };
    mk(W_, this.M.walls, true);
    mk(R_, this.M.roofs, false);
    // вывески: на крыше и на фасаде со стороны дороги
    for (const id in World.places) {
      const pl = World.places[id], bi = this.bInfo.find(o => o.b === pl.b);
      if (!bi) continue;
      const w = bi.x1 - bi.x0, d = bi.z1 - bi.z0;
      const roofT = this.textTex(pl.label, '#ffffff', 512, 96);
      const rp = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w, d * 5) * 0.9, Math.min(w, d * 5) * 0.9 * 96 / 512), new THREE.MeshBasicMaterial({ map: roofT, transparent: true, depthWrite: false }));
      rp.rotation.x = -Math.PI / 2; rp.position.set((bi.x0 + bi.x1) / 2, bi.h + 0.6, (bi.z0 + bi.z1) / 2);
      this.scene.add(rp);
      // фасад, ближайший к метке
      const mx = pl.x, mz = pl.y, cx = (bi.x0 + bi.x1) / 2, cz = (bi.z0 + bi.z1) / 2;
      const sides = [
        { d: Math.abs(mz - bi.z1), x: cx, z: bi.z1 + 1.2, ry: 0, len: w },
        { d: Math.abs(mz - bi.z0), x: cx, z: bi.z0 - 1.2, ry: Math.PI, len: w },
        { d: Math.abs(mx - bi.x1), x: bi.x1 + 1.2, z: cz, ry: Math.PI / 2, len: d },
        { d: Math.abs(mx - bi.x0), x: bi.x0 - 1.2, z: cz, ry: -Math.PI / 2, len: d },
      ].sort((a, c) => a.d - c.d)[0];
      const sw = Math.min(sides.len * 0.7, 110), sh = sw * 120 / 512;
      const st = this.textTex(pl.label, '#ffffff', 512, 120, pl.b.roof);
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: st, transparent: true }));
      sp.position.set(sides.x, Math.min(bi.h - sh / 2 - 3, 27 + sh / 2), sides.z); sp.rotation.y = sides.ry;
      this.scene.add(sp);
    }
  },

  // ---------- деревья (инстансы) ----------
  buildTrees() {
    const n = World.trees.length;
    const trunks = new THREE.InstancedMesh(GEO.cylLo, this.M.trunk, n);
    const crowns = new THREE.InstancedMesh(GEO.ico, this.M.leaf, n * 2);
    const c = new THREE.Color();
    World.trees.forEach((t, i) => {
      const r = t.r, th = 10 + r * 0.45;
      trunks.setMatrixAt(i, M4(t.x, th / 2, t.y, 0, 0, 0, 2.6, th, 2.6));
      crowns.setMatrixAt(i * 2, M4(t.x, th + r * 0.62, t.y, 0, t.c * 6, 0, r * 0.95, r * 0.88, r * 0.95));
      crowns.setMatrixAt(i * 2 + 1, M4(t.x - r * 0.25, th + r * 1.15, t.y - r * 0.2, 0.4, t.c * 3, 0, r * 0.6, r * 0.55, r * 0.6));
      crowns.setColorAt(i * 2, c.set(t.c < 0.5 ? '#2f7a33' : '#3a8a3a'));
      crowns.setColorAt(i * 2 + 1, WINTER ? c.set('#f2f6fa') : c.set(t.c < 0.5 ? '#43993f' : '#52a84a'));   // зимой верхушки в снегу
    });
    trunks.castShadow = crowns.castShadow = true; crowns.receiveShadow = true;
    this.scene.add(trunks, crowns);
  },

  // ---------- фонтаны, фонари, зонтики на пляже ----------
  buildProps() {
    const parts = [];
    const B = (x, y, z, sx, sy, sz, color, ry = 0) => parts.push({ geo: GEO.box, m: M4(x, y, z, 0, ry, 0, sx, sy, sz), color });
    for (const d of World.decor) {
      if (d.type === 'crane') {   // портовый кран: ноги на берегу, стрела над морем
        for (const [ox, oz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) B(d.x + ox, 55, d.y + oz, 4, 110, 4, '#f0b419');
        B(d.x, 108, d.y, 34, 6, 34, '#f0b419');
        B(d.x + 18, 122, d.y, 200, 7, 8, '#e0a010');
        B(d.x - 30, 118, d.y, 22, 16, 18, '#555b60');
        B(d.x - 8, 128, d.y, 12, 14, 12, '#d84a2a');
        B(d.x + 95, 95, d.y, 1.2, 50, 1.2, '#222');
        B(d.x + 95, 68, d.y, 16, 4, 10, '#333');
        continue;
      }
      if (d.type === 'lighthouse') {   // маяк в красно-белую полоску
        for (let k = 0; k < 6; k++) parts.push({ geo: GEO.cyl, m: M4(d.x + 20, 12 + k * 22, d.y, 0, 0, 0, 15 - k * 1.2, 22, 15 - k * 1.2), color: k % 2 ? '#ffffff' : '#d83030' });
        parts.push({ geo: GEO.cyl, m: M4(d.x + 20, 146, d.y, 0, 0, 0, 10, 12, 10), color: '#fff6b0' });
        parts.push({ geo: GEO.cone, m: M4(d.x + 20, 160, d.y, 0, 0, 0, 12, 14, 12), color: '#d83030' });
        this.lighthouse = { x: d.x + 20, y: d.y };
        continue;
      }
      parts.push({ geo: GEO.cyl, m: M4(d.x, 3, d.y, 0, 0, 0, 25, 6, 25), color: '#c9c6bb' });
      parts.push({ geo: GEO.cyl, m: M4(d.x, 5.2, d.y, 0, 0, 0, 20.5, 2, 20.5), color: '#4a9be0' });
      parts.push({ geo: GEO.cyl, m: M4(d.x, 10, d.y, 0, 0, 0, 3, 14, 3), color: '#c9c6bb' });
      parts.push({ geo: GEO.sph, m: M4(d.x, 20, d.y, 0, 0, 0, 5.5, 5, 5.5), color: '#ff9ec2' });
      parts.push({ geo: GEO.cyl, m: M4(d.x + 5.5, 19.5, d.y, 0, 0, Math.PI / 2, 2.2, 2.4, 2.2), color: '#e47a9b' });
    }
    // фонари вдоль тротуаров (места считает World.buildProps — там же их столкновения)
    const N = World.N;
    for (const l of World.lamps || []) {
      const { x, y: z, dx, dy } = l;
      parts.push({ geo: GEO.cylLo, m: M4(x, 19, z, 0, 0, 0, 1.1, 38, 1.1), color: '#34343b' });
      parts.push({ geo: GEO.box, m: M4(x + dx * 5, 38, z + dy * 5, 0, 0, 0, dx ? 12 : 2.4, 1.6, dy ? 12 : 2.4), color: '#34343b' });
      parts.push({ geo: GEO.box, m: M4(x + dx * 10, 37, z + dy * 10, 0, 0, 0, 5, 1.6, 5), color: '#fff2b0' });
      (this.lampPos = this.lampPos || []).push({ x: x + dx * 10, z: z + dy * 10 });
    }
    // пляжные зонтики
    for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
      if (World.type(tx, ty) !== TL.SAND || hash2(tx, ty) <= 0.8) continue;
      const x = (tx + 0.5) * T, z = (ty + 0.5) * T;
      parts.push({ geo: GEO.cylLo, m: M4(x, 12, z, 0, 0, 0, 0.9, 24, 0.9), color: '#eeeeee' });
      parts.push({ geo: GEO.cone, m: M4(x, 26, z, 0, 0, 0, 17, 7, 17), color: hash2(ty, tx) < 0.5 ? '#ff6fa8' : '#3fc8ff' });
    }
    // тюрьма: вышки по углам и колючая проволока по краю крыши
    const pr = World.places.prison && this.bInfo.find(o => o.b === World.places.prison.b);
    if (pr) {
      for (const [x, z] of [[pr.x0, pr.z0], [pr.x1, pr.z1]]) {
        parts.push({ geo: GEO.box, m: M4(x, pr.h + 18, z, 0, 0, 0, 5, 36, 5), color: '#5a5a62' });
        parts.push({ geo: GEO.box, m: M4(x, pr.h + 40, z, 0, 0, 0, 18, 10, 18), color: '#7a7a84' });
        parts.push({ geo: GEO.cone, m: M4(x, pr.h + 51, z, 0, Math.PI / 4, 0, 14, 10, 14), color: '#3a3a40' });
      }
      for (const [x0, z0, x1, z1] of [[pr.x0, pr.z0, pr.x1, pr.z0], [pr.x0, pr.z1, pr.x1, pr.z1], [pr.x0, pr.z0, pr.x0, pr.z1], [pr.x1, pr.z0, pr.x1, pr.z1]])
        parts.push({ geo: GEO.box, m: M4((x0 + x1) / 2, pr.h + 8, (z0 + z1) / 2, 0, 0, 0, Math.abs(x1 - x0) + 2, 3, Math.abs(z1 - z0) + 2), color: '#9aa0aa' });
    }
    // Мясокомбинат: гигантская сосиска, корона и трубы
    const fb = World.places.factory && this.bInfo.find(o => o.b === World.places.factory.b);
    if (fb) {
      const cx = (fb.x0 + fb.x1) / 2, cz = (fb.z0 + fb.z1) / 2, top = fb.h, len = Math.min(fb.x1 - fb.x0, 230) * 0.8;
      for (const [ox, oz] of [[-0.3, 0], [0.3, 0]]) parts.push({ geo: GEO.cylLo, m: M4(cx + ox * len, top + 14, cz + oz, 0, 0, 0, 3, 28, 3), color: '#555' });
      parts.push({ geo: GEO.cyl, m: M4(cx, top + 42, cz, 0, 0, Math.PI / 2, 17, len, 17), color: '#c8553a' });
      parts.push({ geo: GEO.sph, m: M4(cx - len / 2, top + 42, cz, 0, 0, 0, 17, 17, 17), color: '#c8553a' });
      parts.push({ geo: GEO.sph, m: M4(cx + len / 2, top + 42, cz, 0, 0, 0, 17, 17, 17), color: '#c8553a' });
      parts.push({ geo: GEO.box, m: M4(cx - len / 2 - 15, top + 42, cz, 0, 0, 0, 8, 4, 4), color: '#e8d8a0' });
      parts.push({ geo: GEO.box, m: M4(cx + len / 2 + 15, top + 42, cz, 0, 0, 0, 8, 4, 4), color: '#e8d8a0' });
      parts.push({ geo: GEO.cyl, m: M4(cx, top + 70, cz, 0, 0, 0, 16, 10, 16), color: '#ffcc33' });
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; parts.push({ geo: GEO.cone, m: M4(cx + Math.cos(a) * 12, top + 82, cz + Math.sin(a) * 12, 0, 0, 0, 4.5, 14, 4.5), color: '#ffcc33' }); }
      for (const [ox, oz] of [[0.38, 0.3], [0.42, -0.25]]) {
        const x = lerp(fb.x0, fb.x1, ox + 0.5), z = lerp(fb.z0, fb.z1, oz + 0.5);
        parts.push({ geo: GEO.cyl, m: M4(x, top + 45, z, 0, 0, 0, 7, 90, 7), color: '#7a7470' });
        parts.push({ geo: GEO.cyl, m: M4(x, top + 82, z, 0, 0, 0, 7.4, 8, 7.4), color: '#c83030' });
        (this.chimneys = this.chimneys || []).push({ x, y: z, h: top + 92 });
      }
    }
    const props = new THREE.Mesh(mergeParts(parts), this.M.vcol); props.castShadow = props.receiveShadow = true;
    this.scene.add(props);
    this.buildCurbs();
    this.buildShips();
    this.buildNight();
  },

  // корабли на рейде за краем карты
  buildShips() {
    const M = World.N * T, parts = [], R = mulberry32(5);
    for (let k = 0; k < 4; k++) {
      const x = M + 420 + R() * 900, z = M * (0.15 + k * 0.23), L = 360 + R() * 200, Wd = 70;
      parts.push({ geo: GEO.box, m: M4(x, 14, z, 0, 0, 0, Wd, 36, L), color: k % 2 ? '#2a3a5a' : '#8a2a2a' });
      parts.push({ geo: GEO.box, m: M4(x, 33, z, 0, 0, 0, Wd - 4, 3, L - 4), color: '#9a9a9a' });
      for (let c = 0; c < 6; c++) parts.push({ geo: GEO.box, m: M4(x + (R() - 0.5) * 20, 46, z - L / 2 + 50 + c * (L - 120) / 6, 0, 0, 0, 50, 22, 40), color: ['#c0392b', '#2e6fd1', '#1fa37a', '#e67e22', '#f0c419'][Math.floor(R() * 5)] });
      parts.push({ geo: GEO.box, m: M4(x, 70, z + L / 2 - 40, 0, 0, 0, Wd - 10, 70, 40), color: '#eeeeee' });
      parts.push({ geo: GEO.cyl, m: M4(x, 115, z + L / 2 - 40, 0, 0, 0, 7, 24, 7), color: '#d84a2a' });
    }
    this.scene.add(new THREE.Mesh(mergeParts(parts), this.M.vcol));
  },

  // ---------- светофоры ----------
  buildLights() {
    const heads = [];
    for (const nd of Lights.nodes.values()) {
      const cx = World.nodeX(nd.i), cy = World.nodeY(nd.j), x0 = cx - T, x1 = cx + T, y0 = cy - T, y1 = cy + T, h = T / 2;
      heads.push({ nd, ew: true, x: x0 - h, y: y1 + h }, { nd, ew: true, x: x1 + h, y: y0 - h },
        { nd, ew: false, x: x0 - h, y: y0 - h }, { nd, ew: false, x: x1 + h, y: y1 + h });
    }
    const parts = [];
    for (const hd of heads) {
      parts.push({ geo: GEO.cylLo, m: M4(hd.x, 15, hd.y, 0, 0, 0, 1.3, 30, 1.3), color: '#26262c' });
      parts.push({ geo: GEO.box, m: M4(hd.x, 36, hd.y, 0, 0, 0, 6, 17, 6), color: '#1b1b20' });
    }
    this.scene.add(new THREE.Mesh(mergeParts(parts), this.M.vcol));
    const lamps = new THREE.InstancedMesh(GEO.sphLo, new THREE.MeshBasicMaterial({ color: 0xffffff }), heads.length * 3);
    heads.forEach((hd, i) => {
      for (let k = 0; k < 3; k++) lamps.setMatrixAt(i * 3 + k, M4(hd.x, 41.5 - k * 5.5, hd.y, 0, 0, 0, 3.4, 2.2, 3.4));
    });
    this.lampHeads = heads; this.lamps = lamps;
    this.scene.add(lamps);
  },

  updateLights() {
    const dim = new THREE.Color('#2a2a2e');
    const on = { r: new THREE.Color('#ff3b3b'), y: new THREE.Color('#ffd23f'), g: new THREE.Color('#3dff6e') };
    this.lampHeads.forEach((hd, i) => {
      const col = Lights.color(hd.nd, hd.ew);
      ['r', 'y', 'g'].forEach((k, j) => this.lamps.setColorAt(i * 3 + j, col === k ? on[k] : dim));
    });
    this.lamps.instanceColor.needsUpdate = true;
  },

  // ---------- динамика: тени, следы шин, метки ----------
  buildDynamic() {
    this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.M.shadow, 260);
    this.shadows.frustumCulled = false; this.shadows.count = 0; this.shadows.renderOrder = 1;
    this.scene.add(this.shadows);
    const MAXS = 700;
    this.skidGeo = new THREE.BufferGeometry();
    this.skidGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXS * 18), 3));
    this.skidMesh = new THREE.Mesh(this.skidGeo, this.M.skid);
    this.skidMesh.frustumCulled = false; this.skidMesh.renderOrder = 1;
    this.scene.add(this.skidMesh);
    this.skidLen = -1;
    // метки
    this.ringGeo = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0);
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    this.beamTex = new THREE.CanvasTexture(c);
    this.markerPool = [];
    this.arrowMesh = new THREE.Mesh(new THREE.ConeGeometry(9, 18, 4).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: '#ffd54a', emissive: '#6a5000' }));
    this.arrowMesh.visible = false;
    this.scene.add(this.arrowMesh);
    this.carMeshes = new Map(); this.pigMeshes = new Map();
  },

  marker(x, y, color, r = 46, label = null) { this.markers.push({ x, y, color, r, label }); },
  arrow(x, y) { this.arrowAt = { x, y }; },
  turnArrow(x, y, ang) { this.overlays.push({ k: 'turn', x, y, ang }); },

  placeMarkers() {
    const pool = this.markerPool;
    while (pool.length < this.markers.length) {
      const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      const disc = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.2 }));
      const beam = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ map: this.beamTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      ring.renderOrder = disc.renderOrder = 2; beam.renderOrder = 3;
      this.scene.add(ring, disc, beam);
      pool.push({ ring, disc, beam });
    }
    const p = 0.5 + 0.5 * Math.sin(G.time * 4);
    pool.forEach((o, i) => {
      const mk = this.markers[i], vis = !!mk;
      o.ring.visible = o.disc.visible = o.beam.visible = vis;
      if (!vis) return;
      const r = mk.r - p * 4;
      o.ring.position.set(mk.x, 1.2, mk.y); o.ring.scale.set(r, 1, r); o.ring.material.color.set(mk.color); o.ring.material.opacity = 0.9;
      o.disc.position.set(mk.x, 1, mk.y); o.disc.scale.set(mk.r, 1, mk.r); o.disc.material.color.set(mk.color); o.disc.material.opacity = 0.16 + p * 0.1;
      o.beam.position.set(mk.x, 0, mk.y); o.beam.scale.set(mk.r * 0.8, 70 + p * 10, mk.r * 0.8); o.beam.material.color.set(mk.color); o.beam.material.opacity = 0.35;
    });
    if (this.arrowAt) {
      const b = Math.sin(G.time * 5) * 5;
      this.arrowMesh.visible = true; this.arrowMesh.position.set(this.arrowAt.x, 62 + b, this.arrowAt.y); this.arrowMesh.rotation.y = G.time * 2;
    } else this.arrowMesh.visible = false;
  },

  // ---------- машины ----------
  carMesh(c) {
    let o = this.carMeshes.get(c);
    if (!o) {
      const geo = CarModel.build(c.model);
      const mesh = new THREE.Mesh(geo, [this.paintMat(c.color), this.M.vcol, this.M.hl, this.M.tl]);
      mesh.castShadow = true;
      mesh.rotation.order = 'YXZ';
      o = { mesh, color: c.color, wreck: false };
      if (c.model === 'heli') {
        const rm = new THREE.MeshLambertMaterial({ color: '#1b1b20' });
        o.rotor = new THREE.Group(); o.rotor.position.set(4, 29.5, 0);
        for (const r of [0, Math.PI / 2]) { const bl = new THREE.Mesh(GEO.box, rm); bl.scale.set(92, 0.8, 3.4); bl.rotation.y = r; o.rotor.add(bl); }
        o.tail = new THREE.Group(); o.tail.position.set(-38, 24, 2);
        const tb = new THREE.Mesh(GEO.box, rm); tb.scale.set(14, 1.6, 0.6); o.tail.add(tb);
        mesh.add(o.rotor, o.tail);
      }
      if (c.model === 'police' || c.model === 'swat') {
        const h = c.model === 'swat' ? 22 : 18.6;
        o.red = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: '#7a1010' }));
        o.blue = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: '#10207a' }));
        o.red.scale.set(5, 2.6, 7); o.red.position.set(-1, h, 4.2);
        o.blue.scale.set(5, 2.6, 7); o.blue.position.set(-1, h, -4.2);
        mesh.add(o.red, o.blue);
      }
      this.scene.add(mesh);
      this.carMeshes.set(c, o);
    }
    o.seen = this.frameId;
    return o;
  },

  updateCars() {
    const list = G.cars.slice();
    for (const id in Net.players) { const np = Net.players[id]; if (np.ghost) list.push(np.ghost); }   // машины друзей
    for (const c of list) {
      const vis = isOnScreen(c.x, c.y, 120);
      if (!vis) { const o = this.carMeshes.get(c); if (o) { o.mesh.visible = false; o.seen = this.frameId; } continue; }
      const o = this.carMesh(c), m = o.mesh;
      m.visible = true;
      const hide = this.fp && c === P.car;   // от первого лица кузов не рисуем (вместо него кабина), но лучи фар остаются
      if (hide !== !!o.hidden) { o.hidden = hide; if (hide) m.material = [this.M.none, this.M.none, this.M.none, this.M.none]; else { o.wreck = !o.wreck; } }
      const wreck = c.state === 'wreck';
      if (o.hidden) { /* кузов скрыт */ } else if (wreck !== o.wreck) { o.wreck = wreck; m.material = wreck ? [this.M.wreck, this.M.wreckV, this.M.wreckV, this.M.wreckV] : [this.paintMat(c.color), this.M.vcol, this.M.hl, this.M.tl]; }
      else if (!wreck && o.color !== c.color) { o.color = c.color; m.material = [this.paintMat(c.color), this.M.vcol, this.M.hl, this.M.tl]; }
      // крен в повороте и «клевок» при торможении
      const sp = c.speed, roll = clamp(-(c.av || 0) * sp * 0.00012, -0.07, 0.07);
      o.roll = lerp(o.roll || 0, roll, 0.2);
      m.position.set(c.x, (wreck ? -0.8 : 0) + (c.alt || 0), c.y);
      m.rotation.y = -c.a; m.rotation.x = o.roll; m.rotation.z = 0;
      if (c.m.bike) {
        o.lean = lerp(o.lean || 0, -(c.ctl.st || 0) * clamp(sp / 260, 0, 1) * 0.5, 0.15); m.rotation.x = o.lean;
        const th = c.pitch || 0;
        if (Math.abs(th) > 0.01) {   // поднимаем вокруг заднего (вилли) или переднего (стоппи) колеса
          const ax = c.m.l / 2 - 4.6, s = th > 0 ? -1 : 1, ca = Math.cos(c.a), sa = Math.sin(c.a);
          const dx = s * ax * (1 - Math.cos(th)), dy = ax * Math.abs(Math.sin(th));
          m.position.x += ca * dx; m.position.z += sa * dx; m.position.y += dy;
          m.rotation.z = th;
        }
      }
      if (c.m.boat) { m.position.y = -4 + Math.sin(G.time * 2.2 + c.x * 0.01) * 0.9; m.rotation.z = clamp(c.fwd() / 2500, -0.05, 0.12) + Math.sin(G.time * 1.7 + c.y * 0.01) * 0.03; m.rotation.x = Math.sin(G.time * 1.3) * 0.03; }
      if (o.rotor) {   // винты крутятся, вертолёт клюёт носом на скорости
        const spin = (c.rotor || 0) * 32 * dtGlobal();
        o.rotor.rotation.y += spin; o.tail.rotation.z += spin * 1.6;
        const fwd = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
        m.rotation.z = clamp(-fwd / 2600, -0.22, 0.16); m.rotation.x = clamp((c.av || 0) * 0.12, -0.25, 0.25);
      }
      if (o.red) {
        const on = c.siren && (G.time * 8 | 0) % 2;
        o.red.material.color.set(c.siren ? (on ? '#ff2a2a' : '#5a0a0a') : '#7a1010');
        o.blue.material.color.set(c.siren ? (!on ? '#3a6aff' : '#0a1450') : '#10207a');
      }
      this.headlights(c, o);
      const ah = (c.alt || 0) - World.heightAt(c.x, c.y);
      if (ah < 300) this.shadow(c.x + ah * 0.25, c.y + ah * 0.15, c.m.l * (1.25 + ah / 300), c.m.w * (1.5 + ah / 200), c.a, World.heightAt(c.x, c.y));
    }
    for (const [c, o] of this.carMeshes) {
      if (o.seen !== this.frameId) { this.scene.remove(o.mesh); this.carMeshes.delete(c); }
    }
  },

  // ---------- свинки ----------
  makePig(shirt, skin, hat, kind, look) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(PigModel.body(shirt, skin, hat, kind, look), this.M.vcol);
    body.castShadow = true;
    root.add(body);
    const sk = this.colMat(skin), pants = this.colMat(kind === 'player' ? '#2a2a30' : shade(shirt, -0.25)), sh = this.colMat(shirt);
    const limb = (x, y, z, r, len, mat) => { const m = new THREE.Mesh(GEO.limb, mat); m.position.set(x, y, z); m.scale.set(r, len, r); root.add(m); return m; };
    const legL = limb(0, 7.5, 3.2, 2.4, 7.5, pants), legR = limb(0, 7.5, -3.2, 2.4, 7.5, pants);
    const armL = limb(0.6, 17.5, 7, 1.9, 7.8, sh), armR = limb(0.6, 17.5, -7, 1.9, 7.8, sh);
    // копытца
    // копытца и ладошки — дочерние шарики на концах конечностей
    const tip = (parent, mat, r) => { const h = new THREE.Mesh(GEO.sphLo, mat); h.scale.set(r / parent.scale.x, r / parent.scale.y, r / parent.scale.z); h.position.set(0, -1, 0); parent.add(h); };
    const hoofM = this.colMat(shade(skin, -0.35));
    tip(legL, hoofM, 2.5); tip(legR, hoofM, 2.5); tip(armL, sk, 2.2); tip(armR, sk, 2.2);
    root.rotation.order = 'YXZ';
    return { root, legL, legR, armL, armR };
  },

  posePig(o, x, y, a, walk, punch, down, spin) {
    const r = o.root;
    r.position.set(x, down ? 6.5 : Math.abs(Math.sin(walk * 12)) * (walk ? 1.4 : 0), y);
    r.rotation.y = -(a + (spin || 0));
    r.rotation.z = down ? Math.PI / 2 : 0;
    const s = walk ? Math.sin(walk * 12) * 0.75 : 0;
    o.legL.rotation.z = s; o.legR.rotation.z = -s;
    o.armL.rotation.z = -s * 0.8;
    o.armR.rotation.z = punch ? Math.PI / 2 : s * 0.8;
    o.armL.rotation.x = 0.12; o.armR.rotation.x = -0.12;
    if (down) { o.legL.rotation.z = 0.3; o.legR.rotation.z = -0.2; o.armL.rotation.z = 1.2; o.armR.rotation.z = 1.4; }
  },

  updatePeds() {
    for (const p of G.peds) {
      if (!isOnScreen(p.x, p.y, 60)) { const o = this.pigMeshes.get(p); if (o) { o.root.visible = false; o.seen = this.frameId; } continue; }
      let o = this.pigMeshes.get(p);
      if (!o) {
        o = this.makePig(p.shirt, p.skin, p.swat ? '#111' : p.cop ? '#1d3d8f' : p.hat, p.swat ? 'swat' : p.cop ? 'cop' : p.vip === 'maxim' ? 'maxim' : p.vip === 'santa' ? 'santa' : 'ped');
        this.scene.add(o.root); this.pigMeshes.set(p, o);
      }
      o.seen = this.frameId;
      const down = p.state === 'down';
      o.root.visible = !(down && p.ko && p.downT < 0.35 && (G.time * 10 | 0) % 2);
      const walk = !down && p.state !== 'idle' ? p.t * (p.state === 'flee' || p.angry > 0 ? 1.8 : 1) : 0;
      this.posePig(o, p.x, p.y, p.a, walk, p.punchT > 0 && !p.cop, down);
      this.shadow(p.x, p.y, down ? 30 : 20, 20, p.a);
    }
    // свинки друзей в онлайне: рубашка их цвета, золотая шляпа как у главного героя
    for (const id in Net.players) {
      const np = Net.players[id];
      if (np.ghost || !isOnScreen(np.rx, np.ry, 60)) continue;
      const fl = Look.parse(np.lk), key = 'net:' + id + np.color + (np.lk || '');
      let o = this.pigMeshes.get(key);
      if (!o) { o = this.makePig(fl && fl.shirt !== '#1b1b1b' ? fl.shirt : np.color, '#ffb3c6', '#c9a227', 'player', fl); this.scene.add(o.root); this.pigMeshes.set(key, o); }
      o.seen = this.frameId; o.root.visible = true;
      const down = np.st === 'stun' || np.st === 'wasted';
      this.posePig(o, np.rx, np.ry, np.ra, Math.hypot(np.vx, np.vy) > 10 ? G.time * 0.8 : 0, false, down, np.st === 'stun' ? G.time * 10 : 0);
      this.shadow(np.rx, np.ry, 22, 22, np.ra);
    }
    for (const [p, o] of this.pigMeshes) if (o.seen !== this.frameId) { this.scene.remove(o.root); this.pigMeshes.delete(p); }
    const lkKey = Look.key();
    if (this.playerLook !== lkKey) {   // сменил одежду — пересобираем свина
      this.playerLook = lkKey; const L = Look.get();
      if (this.player) this.scene.remove(this.player.root);
      this.player = this.makePig(L.shirt, '#ffb3c6', '#c9a227', 'player', L); this.scene.add(this.player.root);
      if (this.heroPig && this.heroScene) { this.heroScene.remove(this.heroPig.root); this.heroPig = this.makePig(L.shirt, '#ffb3c6', '#c9a227', 'player', L); this.heroScene.add(this.heroPig.root); }
    }
    const pl = this.player;
    pl.root.visible = G.state !== 'title' && G.state !== 'splash' && G.state !== 'jail' && !P.car && !this.fp;
    if (pl.root.visible) {
      const stun = P.stun > 0;
      this.posePig(pl, P.x, P.y, P.a, stun ? 0 : P.walkT, P.punchT > 0, stun, stun ? G.time * 10 : 0);
      this.shadow(P.x, P.y, 22, 22, P.a);
    }
  },

  shadow(x, y, l, w, a, h = 0) {
    if (this.ren.shadowMap.enabled && !this.forceBlob) return;   // есть настоящие тени
    const s = this.shadows;
    if (s.count >= 260) return;
    s.setMatrixAt(s.count++, M4(x + 3, h + 0.6, y + 3, 0, -a, 0, l, 1, w));
  },

  updateSkids() {
    const s = G.skids;
    if (s.length === this.skidLen && s[0] === this.skid0) return;
    this.skidLen = s.length; this.skid0 = s[0];
    const P_ = this.skidGeo.attributes.position, A = P_.array, maxSeg = A.length / 18;
    const n = Math.min(maxSeg, s.length / 4);
    const off = s.length / 4 - n;
    for (let i = 0; i < n; i++) {
      const k = (off + i) * 4, x1 = s[k], y1 = s[k + 1], x2 = s[k + 2], y2 = s[k + 3];
      let dx = x2 - x1, dy = y2 - y1; const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l * 2, ny = dx / l * 2, h = 0.4, j = i * 18;
      const v = [x1 + nx, h, y1 + ny, x1 - nx, h, y1 - ny, x2 - nx, h, y2 - ny, x1 + nx, h, y1 + ny, x2 - nx, h, y2 - ny, x2 + nx, h, y2 + ny];
      for (let q = 0; q < 18; q++) A[j + q] = v[q];
    }
    P_.needsUpdate = true;
    this.skidGeo.setDrawRange(0, n * 6);
  },

  // ---------- камера ----------
  titleFocus() {
    const t = G.time * 0.045, M = World.N * T;
    return { t, x: M * 0.46 + Math.cos(t) * M * 0.22, y: M * 0.5 + Math.sin(t * 1.3) * M * 0.2 };
  },

  updateCamera(dt) {
    const c = G.cam, cam = this.cam;
    const shake = c.shake > 0.05 ? c.shake : 0;
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    let focus, pos, fogN, fogF;
    this.chase = false; this.fp = false;
    if (G.state === 'title' || G.state === 'splash') {
      // кинематографичный облёт города
      const { t, x: fx, y: fy } = this.titleFocus();
      focus = V3(fx, fy, 0);
      const oa = t * 2.2 + 1.2, R = 620;
      pos = V3(fx + Math.cos(oa) * R, fy + Math.sin(oa) * R, 330 + Math.sin(t * 3) * 60);
      fogN = 900; fogF = 2900;
    } else if (G.camMode === 'fp' && !P.car && G.state !== 'jail') {
      // пешком от первого лица: глаза свинки, лёгкое покачивание при ходьбе
      const ca = Math.cos(P.a), sa = Math.sin(P.a), bob = Math.sin(P.walkT * 12) * (P.vx || P.vy ? 0.8 : 0);
      this.chase = true; this.fp = true;
      pos = V3(P.x + ca * 4, P.y + sa * 4, 25 + bob);
      focus = V3(P.x + ca * 200, P.y + sa * 200, 18);
      fogN = 600; fogF = 1700;
    } else if (G.camMode === 'fp' && P.car) {
      // вид от первого лица: глаза водителя, видно капот и дорогу
      const car = P.car, E = { sports: [0.05, 12], pickup: [0.14, 15.5], van: [0.26, 18], sausage: [0.26, 18], truck: [0.32, 20], heli: [0.24, 19] }[car.model] || [0.05, 14];
      this.chase = true;
      const cx = Math.cos(car.a), cy = Math.sin(car.a), ex = car.m.l * E[0];
      pos = V3(car.x + cx * ex + sx * 0.3, car.y + cy * ex + sy * 0.3, E[1] + (car.alt || 0));
      focus = V3(car.x + cx * 220, car.y + cy * 220, E[1] - 6 + (car.alt || 0));
      fogN = 650; fogF = 1800;
      this.fp = true;
    } else if (G.camMode === 'locked' && P.car) {
      // камера за машиной
      const car = P.car;
      this.chase = true;
      if (this.yaw === undefined || this.lastMode !== 'chase') this.yaw = car.a;
      const back = car.fwd() < -40 ? 0 : 1;
      const k = 1 - Math.exp(-dt * (back ? 4.5 : 1.5));
      this.yaw += angDiff(this.yaw, car.a) * k;
      const sp = car.speed, hel = car.m.heli ? 1 : 0, dist = 118 + Math.min(70, sp * 0.1) + car.m.l * 0.6 + hel * 60, hh = 52 + car.m.l * 0.25 + (car.alt || 0) + hel * 40;
      const cx = Math.cos(this.yaw), cy = Math.sin(this.yaw);
      pos = V3(car.x - cx * dist + sx, car.y - cy * dist + sy, hh);
      focus = V3(car.x + cx * 60, car.y + cy * 60, 14 + (car.alt || 0));
      fogN = 700; fogF = 1900;
    } else {
      // наклонная камера сверху
      const z = c.z;
      const D = (H / 2 / z) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * 0.6;
      const pitch = THREE.MathUtils.degToRad(57);
      focus = V3(c.x + sx, c.y + sy - D * 0.05, P.car ? (P.car.alt || 0) * 0.5 : 0);
      pos = V3(focus.x, focus.z + Math.cos(pitch) * D, focus.y + Math.sin(pitch) * D);
      fogN = D + 500; fogF = D + 2600;
    }
    if (!this.fp) this.fp = false;
    const wantNear = this.fp ? 1.2 : 6;
    if (this.cam.near !== wantNear) { this.cam.near = wantNear; this.cam.updateProjectionMatrix(); }
    this.lastMode = this.fp ? 'fp' : this.chase ? 'chase' : 'top';
    if (this.camPos && G.state !== 'title' && G.state !== 'splash' && this.lastStateTitle) { this.camPos.copy(pos); this.camFocus.copy(focus); }
    this.lastStateTitle = G.state === 'title' || G.state === 'splash';
    if (!this.camPos) { this.camPos = pos.clone(); this.camFocus = focus.clone(); }
    const kk = this.fp ? 1 : this.chase ? 1 - Math.exp(-dt * 10) : 1;
    this.camPos.lerp(pos, kk); this.camFocus.lerp(focus, kk);
    cam.position.copy(this.camPos);
    cam.lookAt(this.camFocus);
    cam.updateMatrixWorld();
    this.scene.fog.near = fogN; this.scene.fog.far = fogF;
    this.skyMesh.position.copy(cam.position);
    // просвет: от камеры к игроку
    const o = playerPos();
    this.cut.cam.copy(cam.position);
    this.cut.focus.set(o.x, 12 + (o.alt || 0), o.y);
    this.cut.on.value = G.state === 'title' || G.state === 'splash' || this.fp ? 0 : 1;   // от первого лица просвет в домах не нужен
    this.computeView();
  },

  // видимая область на земле — для спавна и отсечения (как G.view в первой части)
  computeView() {
    const cam = this.cam, v = G.view, ray = new THREE.Vector3(), o = cam.position;
    let x0 = o.x, x1 = o.x, y0 = o.z, y1 = o.z;
    const maxD = this.chase ? 1700 : 3000;
    for (const [nx, ny] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, 0]]) {
      ray.set(nx, ny, 0.5).unproject(cam).sub(o).normalize();
      let t = ray.y < -0.02 ? -o.y / ray.y : maxD;
      const hx = ray.x, hz = ray.z, hl = Math.hypot(hx, hz) || 1;
      if (t * hl > maxD) t = maxD / hl;
      const px = o.x + ray.x * t, pz = o.z + ray.z * t;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, pz); y1 = Math.max(y1, pz);
    }
    v.x0 = x0; v.x1 = x1; v.y0 = y0; v.y1 = y1;
  },

  // ---------- проекция для 2D-слоя поверх 3D ----------
  _v: null,
  project(x, y, h = 0) {
    const v = this._v || (this._v = new THREE.Vector3());
    v.set(x, h, y).applyMatrix4(this.cam.matrixWorldInverse);
    const depth = -v.z;
    v.applyMatrix4(this.cam.projectionMatrix);
    const f = H / 2 / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, s: f / Math.max(1, depth), behind: depth < 1 };
  },

  // локальная «наземная» матрица: рисуем в мировых координатах около точки (x, y)
  groundXform(g, x, y, h) {
    const p0 = this.project(x, y, h), px = this.project(x + 1, y, h), py = this.project(x, y + 1, h);
    if (p0.behind) return false;
    const a = px.x - p0.x, b = px.y - p0.y, c = py.x - p0.x, d = py.y - p0.y;
    g.setTransform(DPR * a, DPR * b, DPR * c, DPR * d, DPR * (p0.x - a * x - c * y), DPR * (p0.y - b * x - d * y));
    return true;
  },

  billboardXform(g, x, y, h, maxS = 3) {
    const p = this.project(x, y, h);
    if (p.behind) return false;
    const s = Math.min(p.s, maxS);
    g.setTransform(DPR * s, 0, 0, DPR * s, DPR * (p.x - s * x), DPR * (p.y - s * y));
    return true;
  },

  // ---------- кадр ----------
  render(dt) {
    if (!this.ok) return;
    this.frameId++;
    R3D_DT = dt;
    this.shadows.count = 0;
    this.updateCamera(dt);
    this.updateCars();
    this.updatePeds();
    this.updateSkids();
    this.updateLights();
    this.placeMarkers();
    this.shadows.instanceMatrix.needsUpdate = true;
    this.ambient(dt);
    NY.render(dt);
    this.updateBooms(dt);
    if (this.ren.shadowMap.enabled) {   // тени — вокруг того места, куда смотрит камера
      const f = this.camFocus || this.cam.position, d = this.sunDir || new THREE.Vector3(-0.5, 1, 0.3).normalize();
      this.sun.target.position.set(Math.round(f.x / 16) * 16, 0, Math.round(f.z / 16) * 16);
      this.sun.position.copy(this.sun.target.position).addScaledVector(d, 1500);
    }
    this.dayNight();
    this.weather(dt);
    this.updatePoliceHeli(dt);
    if (this.waveTex) { this.waveTex.offset.x = G.time * 0.004; this.waveTex.offset.y = Math.sin(G.time * 0.3) * 0.01; }
    this.ren.render(this.scene, this.cam);
  },

  // витрина в меню: большой свин-герой крутится в своём окошке поверх фона
  hero(x, y, w, h) {
    if (!this.ok) return;
    if (!this.heroScene) {
      const sc = this.heroScene = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xfff0f6, 0x553344, 1.6));
      const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1, 1.4, 1.2); sc.add(key);
      const rim = new THREE.DirectionalLight(0xff8fc0, 2.5); rim.position.set(-1.2, 0.6, -1); sc.add(rim);
      const L0 = Look.get(); this.heroPig = this.makePig(L0.shirt, '#ffb3c6', '#c9a227', 'player', L0);
      sc.add(this.heroPig.root);
      this.heroCam = new THREE.PerspectiveCamera(30, 1, 1, 400);
    }
    const t = G.time, pig = this.heroPig;
    const dance = Math.sin(t * 5);
    this.posePig(pig, 0, 0, 0, 0, false, false, 0);
    pig.root.rotation.y = -0.6 + Math.sin(t * 0.7) * 0.9;
    pig.root.position.y = Math.abs(dance) * 1.2;
    pig.armR.rotation.z = Math.PI * 0.85 + Math.sin(t * 9) * 0.35;   // машет копытцем
    pig.armR.rotation.x = -0.5;
    pig.legL.rotation.z = dance * 0.15; pig.legR.rotation.z = -dance * 0.15;
    const cam = this.heroCam;
    cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(58, 26, 0); cam.lookAt(0, 15.5, 0);
    const ren = this.ren, pr = ren.getPixelRatio();
    void pr;
    ren.setScissorTest(true);
    ren.setScissor(x, H - y - h, w, h); ren.setViewport(x, H - y - h, w, h);
    ren.autoClear = false; ren.clearDepth();
    ren.render(this.heroScene, cam);
    ren.autoClear = true; ren.setScissorTest(false);
    ren.setViewport(0, 0, W, H);
  },

  // ---------- день и ночь ----------
  buildNight() {
    const lamps = this.lampPos || [], n = Math.max(1, lamps.length);
    this.bulbs = new THREE.InstancedMesh(GEO.box, new THREE.MeshBasicMaterial({ color: '#fff2b0' }), n);
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: this.blobTex(), color: '#ffcf7a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    lamps.forEach((l, i) => {
      this.bulbs.setMatrixAt(i, M4(l.x, 35.8, l.z, 0, 0, 0, 4.4, 1, 4.4));
      this.pools.setMatrixAt(i, M4(l.x, 0.9, l.z, 0, 0, 0, 95, 1, 95));
    });
    this.bulbs.count = this.pools.count = lamps.length;
    this.pools.renderOrder = 2;
    this.scene.add(this.bulbs, this.pools);
    // звёзды на небе
    const pos = [], R = mulberry32(3);
    for (let i = 0; i < 700; i++) { const a = R() * TAU, e = 0.12 + R() * 1.4, r = 4300; pos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.skyMesh.add(this.stars);
    // свет фар: пятно перед машиной
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 0, 4, 32, 10, 120);
    gr.addColorStop(0, 'rgba(255,250,220,0.9)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(26, 0); g.lineTo(38, 0); g.lineTo(64, 128); g.lineTo(0, 128); g.fill();
    this.beamGeoH = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0.5, 0, 0);
    this.beamMatH = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sunCol = new THREE.Color(); this.skyTint = new THREE.Color(); this.fogCol = new THREE.Color();
    this.C = { white: new THREE.Color('#fff0dc'), dusk: new THREE.Color('#ff9a5a'), moon: new THREE.Color('#7f9cff'), hemiDay: new THREE.Color('#eaf4ff'), hemiNight: new THREE.Color('#6a7cb8'),
      skyDusk: new THREE.Color(1.0, 0.72, 0.6), skyNight: new THREE.Color(0.1, 0.13, 0.3), fogDay: new THREE.Color('#9fd0ff'), fogDusk: new THREE.Color('#f0a888'), fogNight: new THREE.Color('#0e1834'),
      bulbOff: new THREE.Color('#8a8a7a'), bulbOn: new THREE.Color('#fff6c8') };
  },

  // время суток: общее для всех (по часам сервера), сутки в игре = 20 минут
  CYCLE: 1200, timeShift: 0,
  hours() {
    const now = Date.now() + (Net.tOff || 0);
    return ((now / 1000 / this.CYCLE * 24) + 8 + this.timeShift) % 24;
  },

  dayNight() {
    const C = this.C, h = this.hours(), sunA = Math.sin((h - 6) / 12 * Math.PI);
    const day = THREE.MathUtils.smoothstep(sunA, -0.18, 0.28), dusk = Math.exp(-Math.pow(sunA / 0.2, 2));
    const night = 1 - day;
    this.nightK = night;
    this.nightU.value = THREE.MathUtils.smoothstep(night, 0.35, 0.85);
    const ang = (h - 6) / 12 * Math.PI;
    this.sunDir = (this.sunDir || new THREE.Vector3()).set(Math.cos(ang) * -0.8, Math.max(0.42, Math.abs(Math.sin(ang)) * 0.9), -0.5).normalize();
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 1500);
    this.sunCol.copy(C.white).lerp(C.dusk, dusk * 0.8);
    if (sunA < 0) this.sunCol.lerp(C.moon, night);   // ночью светит луна
    this.sun.color.copy(this.sunCol);
    this.sun.intensity = 0.35 + 2.5 * day;
    this.hemi.intensity = 0.45 + 0.3 * day;
    this.hemi.color.copy(C.hemiDay).lerp(C.hemiNight, night);
    this.skyTint.setRGB(1, 1, 1).lerp(C.skyDusk, dusk * 0.7).lerp(C.skyNight, night * 0.92);
    this.skyMesh.material.color.copy(this.skyTint);
    this.fogCol.copy(C.fogDay).lerp(C.fogDusk, dusk * 0.6).lerp(C.fogNight, night * 0.92);
    this.scene.fog.color.copy(this.fogCol);
    this.stars.material.opacity = THREE.MathUtils.smoothstep(night, 0.5, 0.95);
    const L = this.nightU.value;
    this.bulbs.material.color.copy(C.bulbOff).lerp(C.bulbOn, L);
    this.pools.material.opacity = 0.42 * L;
    this.beamMatH.opacity = 0.55 * L;
    if (this.coneMatH) this.coneMatH.opacity = 0.09 * L;
    this.M.tl.color.set(L > 0.3 ? '#ff2a2a' : '#9a1414');
    if (this.lhBeam) this.lhBeam.material.opacity = 0.06 + 0.22 * L;
  },

  // фары у машин с водителем
  headlights(c, o) {
    const on = this.nightU.value > 0.05 && (c.driver || c === P.car) && c.state === 'ok' && !c.m.heli;
    if (on && !o.beam) {
      o.beam = new THREE.Group();
      const pool = new THREE.Mesh(this.beamGeoH, this.beamMatH); pool.position.set(c.m.l / 2, 0.8, 0); pool.scale.set(140, 1, 60); pool.renderOrder = 2;
      o.beam.add(pool);
      if (!this.coneGeoH) {
        this.coneGeoH = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2).rotateZ(-0.09);
        this.coneMatH = new THREE.MeshBasicMaterial({ color: '#fff3c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      }
      for (const z of [c.m.w / 2 - 3.6, -c.m.w / 2 + 3.6]) {   // лучи от каждой фары
        const cn = new THREE.Mesh(this.coneGeoH, this.coneMatH); cn.position.set(c.m.l / 2 + 1, 7, z); cn.scale.set(110, 11, 11); cn.renderOrder = 3; o.beam.add(cn);
      }
      o.mesh.add(o.beam);
    }
    if (o.beam) o.beam.visible = !!on;
  },

  // вертолёт ППС с прожектором
  updatePoliceHeli(dt) {
    this.phs = this.phs || [];
    const list = Police.helis || [];
    for (let i = 0; i < Math.max(list.length, this.phs.length); i++) { this.ph = this.phs[i]; this.drawPoliceHeli(dt, list[i]); this.phs[i] = this.ph; }
  },
  drawPoliceHeli(dt, h) {
    if (!h) { if (this.ph) this.ph.root.visible = this.ph.cone.visible = this.ph.spot.visible = false; return; }
    if (!this.ph) {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(CarModel.build('heli'), [this.colMat('#f4f4f4'), this.M.vcol]));
      const rm = new THREE.MeshLambertMaterial({ color: '#1b1b20' }), rotor = new THREE.Group(); rotor.position.set(4, 29.5, 0);
      for (const r of [0, Math.PI / 2]) { const bl = new THREE.Mesh(GEO.box, rm); bl.scale.set(92, 0.8, 3.4); bl.rotation.y = r; rotor.add(bl); }
      const stripe = new THREE.Mesh(GEO.box, this.colMat('#1d3d8f')); stripe.scale.set(30, 3, 20.5); stripe.position.set(4, 13, 0);
      const red = new THREE.Mesh(GEO.sphLo, new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); red.scale.setScalar(2.2); red.position.set(-6, 27, 3);
      const blue = new THREE.Mesh(GEO.sphLo, new THREE.MeshBasicMaterial({ color: '#3a6aff' })); blue.scale.setScalar(2.2); blue.position.set(-6, 27, -3);
      // луч прожектора — конус до земли и пятно света
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0),
        new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.blobTex(), color: '#fff6c8', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      root.add(rotor, stripe, red, blue);
      this.scene.add(root, cone, spot);
      this.ph = { root, rotor, red, blue, cone, spot };
    }
    const p = this.ph, o = playerPos();
    p.root.visible = p.cone.visible = p.spot.visible = true;
    p.root.position.set(h.x, h.alt, h.y); p.root.rotation.y = -h.a; p.root.rotation.z = -0.12;
    p.rotor.rotation.y += 30 * dt;
    const blink = (G.time * 4 | 0) % 2;
    p.red.visible = !!blink; p.blue.visible = !blink;
    const tx = h.leave ? h.x : o.x, ty = h.leave ? h.y : o.y, gy = Math.max(World.heightAt(tx, ty), o.alt || 0);
    // конус от вертолёта к точке на земле: ставим в середину, вытягиваем и поворачиваем
    const from = new THREE.Vector3(h.x, h.alt, h.y), to = new THREE.Vector3(tx, gy, ty), dir = to.clone().sub(from), len = Math.max(10, dir.length());
    p.cone.position.copy(from);
    p.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    p.cone.scale.set(42, len, 42);
    p.cone.material.opacity = 0.04 + 0.12 * this.nightU.value;
    p.spot.position.set(tx, gy + 1, ty); p.spot.scale.set(48, 1, 48); p.spot.material.opacity = 0.12 + 0.45 * this.nightU.value;
    if (!h.leave) this.shadow(h.x, h.y, 80, 40, h.a, World.heightAt(h.x, h.y));
  },

  // ---------- погода: дождь, туман, молнии, мокрый асфальт ----------
  weather(dt) {
    const Wt = Weather;
    if (!this.rainMesh) {
      const n = 1600, pos = new Float32Array(n * 6), R = mulberry32(9);
      this.rainDrops = [];
      for (let i = 0; i < n; i++) this.rainDrops.push({ x: (R() - 0.5) * 1400, y: R() * 700, z: (R() - 0.5) * 1400 });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rainMesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#b8d0ff', transparent: true, opacity: 0, depthWrite: false }));
      this.rainMesh.frustumCulled = false; this.scene.add(this.rainMesh);
      this.groundMats = [];
      this.scene.traverse(o => { if (o.material && o.material.map && o.material.alphaTest > 0) this.groundMats.push(o.material); });
    }
    const r = Wt.rain, m = this.rainMesh;
    m.visible = r > 0.02 && G.state !== 'title';
    if (m.visible) {
      const A = m.geometry.attributes.position.array, c = this.cam.position, fall = 900 * dt, wind = 120 * dt;
      this.rainDrops.forEach((d, i) => {
        d.y -= fall; d.x += wind;
        if (d.y < 0) { d.y += 700; d.x = (Math.random() - 0.5) * 1400; d.z = (Math.random() - 0.5) * 1400; }
        const x = c.x + d.x, y = c.y - 350 + d.y, z = c.z + d.z, j = i * 6;
        A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = x - 4; A[j + 4] = y + 26; A[j + 5] = z;
      });
      m.geometry.attributes.position.needsUpdate = true;
      m.material.opacity = 0.45 * r;
    }
    // мокрый асфальт темнее, туман гуще, при молнии всё вспыхивает
    const wet = 1 - r * 0.28;
    for (const gm of this.groundMats) gm.color.setRGB(wet, wet, wet * 1.04);
    if (Wt.fog > 0.01) { this.scene.fog.near *= 1 - Wt.fog * 0.75; this.scene.fog.far *= 1 - Wt.fog * 0.65; this.scene.fog.color.lerp(new THREE.Color('#b9c4cc'), Wt.fog * 0.6 * (1 - this.nightK * 0.7)); }
    if (r > 0.02) { this.sun.intensity *= 1 - r * 0.55; this.scene.fog.color.multiplyScalar(1 - r * 0.25); this.skyMesh.material.color.multiplyScalar(1 - r * 0.4); }
    if (Wt.flashT > 0) { const f = Wt.flashT / 0.35; this.hemi.intensity += 3 * f; this.skyMesh.material.color.lerp(new THREE.Color('#ffffff'), f * 0.6); }
  },

  // часы на экране
  drawClock(g) {
    if (!this.ok) return;
    const h = this.hours(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    const night = this.nightK > 0.5, t = `${night ? '🌙' : '☀'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${Weather.icon() ? ' ' + Weather.icon() : ''}`;
    g.font = `15px ${FONT}`; g.textAlign = 'center';
    const w = g.measureText(t).width + 22, x = W / 2, y = 8;
    g.fillStyle = 'rgba(0,0,0,0.45)'; rrect(g, x - w / 2, y, w, 24, 12); g.fill();
    g.fillStyle = night ? '#bcd0ff' : '#ffe08a'; g.fillText(t, x, y + 17);
  },

  // бордюры вдоль дорог
  buildCurbs() {
    const parts = [], N = World.N;
    for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
      if (World.type(tx, ty) !== TL.WALK) continue;
      for (const [dx, dy] of DIRV) {
        if (World.type(tx + dx, ty + dy) !== TL.ROAD) continue;
        const cx = (tx + 0.5 + dx * 0.47) * T, cz = (ty + 0.5 + dy * 0.47) * T;
        parts.push({ geo: GEO.box, m: M4(cx, 1.3, cz, 0, 0, 0, dx ? 4 : T, 2.6, dy ? 4 : T), color: WINTER ? '#f0f4f8' : '#c9c8c0' });
      }
    }
    const m = new THREE.Mesh(mergeParts(parts), this.M.vcol); m.receiveShadow = true;
    this.scene.add(m);
  },

  // облака высоко над городом (видно с камеры за машиной и в меню)
  buildClouds() {
    const parts = [], R = mulberry32(11), M = World.N * T;
    for (let k = 0; k < 26; k++) {
      const cx = -1500 + R() * (M + 3000), cz = -1500 + R() * (M + 3000), y = 1500 + R() * 500, s = 120 + R() * 160;
      for (let i = 0; i < 5; i++) parts.push({ geo: GEO.sphLo, m: M4(cx + (i - 2) * s * 0.55, y + R() * s * 0.25, cz + (R() - 0.5) * s * 0.5, 0, 0, 0, s * (0.6 + R() * 0.4), s * 0.42, s * 0.55), color: '#ffffff' });
    }
    this.clouds = new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8899aa', transparent: true, opacity: 0.92, fog: false }));
    this.scene.add(this.clouds);
  },

  // ---------- 3D-взрывы: огненный шар, дым, ударная волна, вспышка света ----------
  boom(x, y, h = 8, big = 1) {
    if (!this.ok) return;
    const fire = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const core = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const smoke = new THREE.Mesh(GEO.sph, new THREE.MeshLambertMaterial({ color: '#2a2a2a', transparent: true, depthWrite: false }));
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    for (const m of [fire, core, smoke]) m.position.set(x, h, y);
    ring.position.set(x, Math.max(1.5, h - 6), y);
    this.scene.add(smoke, fire, core, ring);
    this.booms.push({ fire, core, smoke, ring, t: 0, big });
    this.flash.position.set(x, h + 30, y); this.flashT = 0.6 * big;
  },
  updateBooms(dt) {
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i]; b.t += dt;
      const k = b.t / 1.6, B = b.big;
      b.fire.scale.setScalar((18 + 50 * Math.min(1, b.t * 3)) * B); b.fire.material.opacity = Math.max(0, 0.9 - k * 1.6);
      b.core.scale.setScalar((10 + 26 * Math.min(1, b.t * 4)) * B); b.core.material.opacity = Math.max(0, 1 - k * 3);
      b.smoke.scale.setScalar((20 + 70 * k) * B); b.smoke.position.y += dt * 30; b.smoke.material.opacity = Math.max(0, 0.75 * Math.min(1, b.t * 3) * (1 - k));
      b.ring.scale.set((20 + 220 * Math.min(1, b.t * 1.5)) * B, 1, (20 + 220 * Math.min(1, b.t * 1.5)) * B); b.ring.material.opacity = Math.max(0, 0.7 - b.t * 1.2);
      if (b.t > 1.6) { for (const m of [b.fire, b.core, b.smoke, b.ring]) { this.scene.remove(m); m.material.dispose(); } this.booms.splice(i, 1); }
    }
    this.flashT = Math.max(0, (this.flashT || 0) - dt);
    this.flash.intensity = this.flashT > 0 ? 60000 * this.flashT : 0;
  },

  // маяк крутит луч, трубы Мясокомбината дымят
  ambient(dt) {
    if (this.lighthouse && !this.lhBeam) {
      const g = new THREE.ConeGeometry(70, 900, 20, 1, true).translate(0, -450, 0).rotateZ(Math.PI / 2);
      this.lhBeam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      this.lhBeam.position.set(this.lighthouse.x, 146, this.lighthouse.y);
      this.scene.add(this.lhBeam);
    }
    if (this.lhBeam) this.lhBeam.rotation.y = G.time * 0.9;
    this.smokeT = (this.smokeT || 0) - dt;
    if (this.chimneys && this.smokeT <= 0) {
      this.smokeT = 0.25;
      for (const c of this.chimneys) if (isOnScreen(c.x, c.y, 200))
        FX.add({ type: 'smoke', x: c.x + rand(-4, 4), y: c.y + rand(-4, 4), vx: rand(8, 22), vy: rand(-6, 6), life: 0, max: rand(2.2, 3.2), size: rand(9, 13), grow: 12, c: 170, h: c.h });
    }
  },

  // витрина автосалона: выбранная машина крутится на подиуме
  showcase(model, color, x, y, w, h) {
    if (!this.ok) return;
    if (!this.shopScene) {
      const sc = this.shopScene = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xeaf8ff, 0x334455, 1.4));
      const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(1, 1.5, 1); sc.add(key);
      const rim = new THREE.DirectionalLight(0x00e0ff, 2.2); rim.position.set(-1, 0.5, -1.2); sc.add(rim);
      const pod = new THREE.Mesh(GEO.cyl, new THREE.MeshLambertMaterial({ color: '#1a2a38' })); pod.scale.set(60, 3, 60); pod.position.y = -1.5; sc.add(pod);
      this.shopCam = new THREE.PerspectiveCamera(30, 1, 1, 1000); this.shopMeshes = {};
    }
    const sc = this.shopScene;
    for (const k in this.shopMeshes) this.shopMeshes[k].visible = false;
    let m = this.shopMeshes[model];
    if (!m) { m = this.shopMeshes[model] = new THREE.Mesh(CarModel.build(model), [this.paintMat(color), this.M.vcol, this.M.hl, this.M.tl]); sc.add(m); }
    m.visible = true; m.material = [this.paintMat(color), this.M.vcol, this.M.hl, this.M.tl];
    m.rotation.y = G.time * 0.6;
    const L = MODELS[model].l, cam = this.shopCam, dist = L * 2.3 + 40;
    cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(dist * 0.8, dist * 0.45, dist * 0.6); cam.lookAt(0, 10, 0);
    const ren = this.ren;
    ren.setScissorTest(true); ren.setScissor(x, H - y - h, w, h); ren.setViewport(x, H - y - h, w, h);
    ren.autoClear = false; ren.setClearColor(0x0d2a3a, 1); ren.clear(true, true); ren.render(sc, cam);
    ren.setClearColor(0x8fc4f0, 1); ren.autoClear = true; ren.setScissorTest(false); ren.setViewport(0, 0, W, H);
  },

  beginFrame() { this.markers.length = 0; this.overlays.length = 0; this.arrowAt = null; },

  // пешком от первого лица: прицел и копытца (бьют при ударе)
  drawHooves(g) {
    const s = Math.min(W, H) / 400, punch = P.punchT > 0, bob = Math.sin(P.walkT * 12) * 6 * s;
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(W / 2 - 9, H / 2); g.lineTo(W / 2 - 3, H / 2); g.moveTo(W / 2 + 3, H / 2); g.lineTo(W / 2 + 9, H / 2);
    g.moveTo(W / 2, H / 2 - 9); g.lineTo(W / 2, H / 2 - 3); g.moveTo(W / 2, H / 2 + 3); g.lineTo(W / 2, H / 2 + 9); g.stroke();
    const hoof = (x, y, r) => {
      g.fillStyle = '#1b1b1b'; g.beginPath(); g.ellipse(x, y + r * 1.3, r * 0.95, r * 1.4, 0, 0, TAU); g.fill();   // рукав
      g.fillStyle = '#ffb3c6'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.fillStyle = '#d98a9e'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x, y - r * 0.2); g.lineWidth = r * 0.12; g.strokeStyle = '#d98a9e'; g.stroke();
    };
    const r = 34 * s;
    hoof(W * 0.2, H - r * 0.6 + bob, r);
    hoof(punch ? W * 0.56 : W * 0.8, (punch ? H * 0.62 : H - r * 0.6 - bob), punch ? r * 1.2 : r);
    g.restore();
  },

  // кабина для вида от первого лица: стойки, панель цвета машины, спидометр
  drawCockpit(g) {
    const c = P.car; if (!c) return;
    const col = c.color || '#444', dark = shade(col.startsWith('#') ? col : '#444444', -0.55);
    g.save();
    // стойки лобового стекла и крыша
    g.fillStyle = dark;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.11, 0); g.lineTo(W * 0.02, H * 0.78); g.lineTo(0, H * 0.82); g.fill();
    g.beginPath(); g.moveTo(W, 0); g.lineTo(W * 0.89, 0); g.lineTo(W * 0.98, H * 0.78); g.lineTo(W, H * 0.82); g.fill();
    g.fillRect(0, 0, W, H * 0.045);
    // торпедо
    const top = H * 0.8, gr = g.createLinearGradient(0, top, 0, H);
    gr.addColorStop(0, shade(dark.startsWith('#') ? dark : '#333333', 0.15)); gr.addColorStop(1, '#0c0c0e');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, top + H * 0.03); g.quadraticCurveTo(W / 2, top - H * 0.05, W, top + H * 0.03); g.lineTo(W, H); g.fill();
    // спидометр по центру
    const sp = Math.round(Math.abs(c.fwd()) * 0.36), cx = W / 2, cy = top + H * 0.08, r = Math.min(H * 0.07, 40);
    g.fillStyle = '#101014'; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.strokeStyle = '#3fe0c5'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 3, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * clamp(sp / 220, 0, 1))); g.stroke();
    g.fillStyle = '#fff'; g.font = `${Math.round(r * 0.55)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sp, cx, cy); g.textBaseline = 'alphabetic';
    // зеркало заднего вида
    g.fillStyle = '#1a1a1e'; rrect(g, W / 2 - W * 0.08, H * 0.05, W * 0.16, H * 0.06, 8); g.fill();
    g.fillStyle = '#3a4a5a'; rrect(g, W / 2 - W * 0.075, H * 0.056, W * 0.15, H * 0.048, 6); g.fill();
    g.restore();
  },

  // 2D-слой: подписи меток, частицы, пузыри реплик, полоски здоровья
  drawOverlay(g) {
    if (!this.ok) return;
    if (P.car && P.car.m.bike && P.car.trickT > 0.3 && G.state === 'play') {
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.font = `bold 26px ${FONT}`; g.textAlign = 'center';
      outlined(g, `🏍 ${P.car.trickKind} ${P.car.trickT.toFixed(1)} с`, W / 2, H * 0.3, '#ffd54a', '#000', 6);
    }
    const ok = G.state !== 'title' && G.state !== 'splash';
    for (const ov of this.overlays) {
      if (ov.k === 'turn' && this.groundXform(g, ov.x, ov.y, 2)) Render.turnArrow(g, ov.x, ov.y, ov.ang);
    }
    // частицы: дым и огонь поднимаются вверх
    for (const p of G.parts) {
      if (!isOnScreen(p.x, p.y, 60)) continue;
      const k = p.life / p.max;
      const h = (p.h || 0) + (p.type === 'smoke' ? 14 + k * 40 : p.type === 'fire' ? 10 + k * 14 : p.type === 'text' ? 30 + k * 26 : p.type === 'ring' ? 2 : 6);
      const flat = p.type === 'ring' || p.type === 'debris' || p.type === 'bill';
      if (flat ? this.groundXform(g, p.x, p.y, h) : this.billboardXform(g, p.x, p.y, h)) FX.drawOne(g, p, k);
    }
    if (ok) {
      if (this.groundXform(g, P.x, P.y, 12)) Weapons.draw(g);
      if (!P.car && !this.fp && this.groundXform(g, P.x, P.y, 15.5)) Weapons.drawHeld(g);
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!ok) return;
    // буквы на метках
    for (const mk of this.markers) {
      if (!mk.label) continue;
      const p = this.project(mk.x, mk.y, 92);
      if (p.behind) continue;
      const fs = clamp(30 * p.s, 14, 34);
      g.font = `${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      outlined(g, mk.label, p.x, p.y, mk.color, '#000', 5); g.textBaseline = 'alphabetic';
    }
    // полоски здоровья, «звёздочки» нокаута, «Такси!»
    for (const pd of G.peds) {
      if (!isOnScreen(pd.x, pd.y, 30)) continue;
      if (pd.state === 'down') {
        if (pd.vx * pd.vx + pd.vy * pd.vy < 400) {
          g.fillStyle = '#ffe14d';
          for (let k = 0; k < 3; k++) {
            const a = G.time * 4 + k * TAU / 3, q = this.project(pd.x + Math.cos(a) * 11, pd.y + Math.sin(a) * 11, 16);
            if (!q.behind) { g.beginPath(); g.arc(q.x, q.y, clamp(2.4 * q.s, 1.5, 4), 0, TAU); g.fill(); }
          }
        }
        continue;
      }
      const top = this.project(pd.x, pd.y, 40);
      if (top.behind) continue;
      if (pd.hpShow > 0 && !pd.ko) {
        g.globalAlpha = Math.min(1, pd.hpShow * 2);
        const w = clamp(34 * top.s, 22, 46), kk = clamp(pd.hp / pd.maxHp, 0, 1);
        g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(top.x - w / 2 - 1, top.y - 4, w + 2, 7);
        g.fillStyle = kk > 0.5 ? '#5fd36a' : kk > 0.25 ? '#ffb020' : '#ff4040'; g.fillRect(top.x - w / 2, top.y - 3, w * kk, 5);
        if (pd.angry > 0) { g.font = `bold 14px ${FONT}`; g.textAlign = 'center'; outlined(g, '💢', top.x, top.y - 10, '#ff4040', '#000', 2); }
        g.globalAlpha = 1;
      }
      if (pd.vip === 'santa') { g.font = `bold 13px ${FONT}`; g.textAlign = 'center'; outlined(g, '🎅 Дед Хрюроз', top.x, top.y - 12, '#ff3d5c', '#000', 3); }
      if (pd.vip === 'maxim') { g.font = `bold 13px ${FONT}`; g.textAlign = 'center'; outlined(g, '💅 Ксюша', top.x, top.y - 12, '#ff8fc0', '#000', 3); }
      if (pd.special === 'wait') {
        const kk = Math.sin(G.time * 8) > 0;
        g.font = `bold 15px ${FONT}`; g.textAlign = 'center'; outlined(g, kk ? '✋' : 'Такси!', top.x, top.y - 12, '#ffd23f', '#000', 3);
      }
    }
    // ники друзей, звёзды, корона самого богатого, реплики из чата
    for (const id in Net.players) {
      const np = Net.players[id];
      if (!isOnScreen(np.rx, np.ry, 60)) continue;
      const q = this.project(np.rx, np.ry, np.ghost ? 34 : 46);
      if (q.behind) continue;
      g.font = `bold 14px ${FONT}`; g.textAlign = 'center';
      const adm = Admin.isAdminUid(np.adm), mod = !adm && Mods.has(np.uid);
      outlined(g, (adm ? '🛡 ' : mod ? '🔰 ' : '') + (Net.richest() === id ? '👑 ' : '') + np.n + (np.w >= 6 ? ' ' + '🌈'.repeat(np.w - 5) : np.w ? ' ' + '★'.repeat(np.w) : ''), q.x, q.y, adm ? '#ff5050' : mod ? '#4fc3ff' : np.color, '#000', 4);
      const role = Roles.of(np.uid);
      if (role) { g.font = `bold 11px ${FONT}`; outlined(g, '[' + role.t + ']', q.x, q.y - 15, role.c || '#ffd54a', '#000', 3); }
      if (np.say && np.sayT > 0) {
        g.font = `bold 13px ${FONT}`;
        const w = g.measureText(np.say).width + 14;
        g.fillStyle = '#fff'; rrect(g, q.x - w / 2, q.y - 38, w, 21, 7); g.fill();
        g.fillStyle = '#222'; g.fillText(np.say, q.x, q.y - 23);
      }
    }
    // реплики
    g.font = `bold 13px ${FONT}`; g.textAlign = 'center';
    for (const b of G.bubbles) {
      const x = b.o ? b.o.x : b.x, y = b.o ? b.o.y : b.y;
      const p = this.project(x, y, b.o && b.o instanceof Car ? 30 : 46);
      if (p.behind) continue;
      const w = g.measureText(b.text).width + 14, bx = p.x, by = p.y - 8;
      g.globalAlpha = Math.min(1, b.t * 2);
      g.fillStyle = '#fff'; rrect(g, bx - w / 2, by - 16, w, 21, 7); g.fill();
      g.beginPath(); g.moveTo(bx - 5, by + 5); g.lineTo(bx + 5, by + 5); g.lineTo(bx, by + 11); g.fill();
      g.fillStyle = '#222'; g.fillText(b.text, bx, by);
      g.globalAlpha = 1;
    }
  },
};

'use strict';
// ---------- Генерация города Порт-Окорок ----------
const TL = { GRASS: 0, ROAD: 1, WALK: 2, BUILD: 3, WATER: 4, PARK: 5, LOT: 6, SAND: 7 };
const DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // 0=восток 1=юг 2=запад 3=север
const PED_OK = [false, false, true, false, false, true, true, true];

// районы Порт-Окорока (индексы: 0 центр, 1 остальное, 2 север, 3 юг, 4 побережье, 5 запад)
const DISTRICTS = [
  { name: TXT.districts[0], roof: ['#8a93a6', '#6f8aa8', '#a3b4c5', '#5d6f89', '#7f9ab0', '#9aa8bd'], wall: ['#3e5a78', '#46627e', '#55657a'], h: [1.6, 3.2], park: 0.05, lot: 0.07, max: 6 },
  { name: TXT.districts[1], roof: ['#b5654b', '#a0583f', '#c47a55', '#8f4f3c', '#b0805a'], wall: ['#7a4433', '#6e3e30', '#80553f'], h: [0.7, 1.4], park: 0.1, lot: 0.08, max: 4 },
  { name: TXT.districts[2], roof: ['#c0583a', '#3f7a5a', '#d9d1c0', '#7a4a8a', '#3a5f8f'], wall: ['#e8e0cc', '#d8c8b0', '#f0e6e0'], h: [0.4, 0.8], park: 0.32, lot: 0.04, max: 3 },
  { name: TXT.districts[3], roof: ['#7c7f80', '#93968f', '#a04040', '#a8a58f', '#86837a'], wall: ['#5c5f60', '#6a5550'], h: [0.6, 1.1], park: 0.03, lot: 0.25, max: 7 },
  { name: TXT.districts[4], roof: ['#8a5a3a', '#6f7a80', '#9b6b45', '#5a6a70', '#a07050'], wall: ['#5a4a40', '#4a5560'], h: [0.5, 0.9], park: 0.04, lot: 0.5, max: 4 },
  { name: TXT.districts[5], roof: ['#7d6045', '#8d6e4f', '#6f5a4a', '#5f6d4a', '#a07a5a'], wall: ['#6a5040', '#5a4a3a'], h: [0.45, 0.9], park: 0.16, lot: 0.06, max: 3 },
];

const STREETS = TXT.streets;

const World = {
  N: 96, L: 89,

  gen(seed) {
    const R = mulberry32(seed);
    const ri = (a, b) => Math.floor(a + R() * (b - a + 1));
    const N = this.N, L = N - 7;
    this.L = L;
    const t = (this.tiles = new Uint8Array(N * N));
    this.bmap = new Int16Array(N * N).fill(-1);
    this.stall = new Uint8Array(N * N);
    this.buildings = []; this.trees = []; this.parkSpots = []; this.places = {}; this.decor = [];

    for (let y = 0; y < N; y++) for (let x = L; x < N; x++) t[y * N + x] = x === L ? TL.SAND : TL.WATER;

    // Сетка дорог (двухполосные, ширина 2 тайла)
    const vx = [1]; for (;;) { const n = vx[vx.length - 1] + ri(10, 14); if (n > L - 13) break; vx.push(n); } vx.push(L - 3);
    const hy = [1]; for (;;) { const n = hy[hy.length - 1] + ri(10, 14); if (n > N - 13) break; hy.push(n); } hy.push(N - 3);
    this.vx = vx; this.hy = hy;
    const nI = vx.length, nJ = hy.length;
    const segH = [];
    for (let j = 0; j < nJ; j++) segH.push(new Array(nI - 1).fill(true));
    for (let j = 1; j < nJ - 1; j++) for (let i = 0; i < nI - 1; i++)
      if (R() < 0.18 && (i === 0 || segH[j][i - 1]) && segH[j - 1][i]) segH[j][i] = false;
    this.segH = segH;

    const rowRoad = (this.rowRoad = new Int16Array(N).fill(-1));
    const colRoad = (this.colRoad = new Int16Array(N).fill(-1));
    hy.forEach((y, j) => { rowRoad[y] = j; rowRoad[y + 1] = j; });
    vx.forEach((x, i) => { colRoad[x] = i; colRoad[x + 1] = i; });
    for (let j = 0; j < nJ; j++) for (let i = 0; i < nI - 1; i++) if (segH[j][i])
      for (let x = vx[i]; x <= vx[i + 1] + 1; x++) { t[hy[j] * N + x] = TL.ROAD; t[(hy[j] + 1) * N + x] = TL.ROAD; }
    for (let i = 0; i < nI; i++) for (let y = hy[0]; y <= hy[nJ - 1] + 1; y++) { t[y * N + vx[i]] = TL.ROAD; t[y * N + vx[i] + 1] = TL.ROAD; }

    // Тротуары
    for (let y = 0; y < N; y++) for (let x = 0; x < L; x++) {
      if (t[y * N + x] !== TL.GRASS) continue;
      let nr = false;
      for (let dy = -1; dy <= 1 && !nr; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < N && yy < N && t[yy * N + xx] === TL.ROAD) { nr = true; break; }
      }
      if (nr) t[y * N + x] = TL.WALK;
    }

    // Кварталы (связные области травы)
    const seen = new Uint8Array(N * N), blocks = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = y * N + x;
      if (seen[k] || t[k] !== TL.GRASS) continue;
      let x0 = x, x1 = x, y0 = y, y1 = y;
      const st = [k]; seen[k] = 1;
      while (st.length) {
        const c = st.pop(), cx = c % N, cy = (c / N) | 0;
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
        for (const [dx, dy] of DIRV) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const nk = ny * N + nx;
          if (!seen[nk] && t[nk] === TL.GRASS) { seen[nk] = 1; st.push(nk); }
        }
      }
      blocks.push({ x0, y0, x1, y1 });
    }
    this.blocks = blocks;

    for (const b of blocks) {
      const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
      if (w < 2 || h < 2) continue;
      const d = this.districtAt((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), D = DISTRICTS[d];
      const r = R();
      if (r < D.park || (w * h > 140 && R() < 0.3)) this.makePark(b, R);
      else if (r < D.park + D.lot) { if ((d === 4 || d === 3) && R() < 0.75) this.makeContainers(b, R); else this.makeLot(b, R); }
      else this.makeBuildings(b, d, R, ri);
    }

    this.placeSpecials();
    this.buildMinimap();
  },

  districtAt(tx, ty) {
    const L = this.L, N = this.N, dx = tx - L * 0.5, dy = ty - N * 0.5;
    if (dx * dx + dy * dy < 17 * 17) return 0;
    if (tx > L - 18) return 4;
    if (ty > N - 26) return 3;
    if (ty < 26) return 2;
    if (tx < 24) return 5;
    return 1;
  },

  set(x, y, v) { this.tiles[y * this.N + x] = v; },

  makePark(b, R) {
    const mx = Math.floor((b.x0 + b.x1) / 2), my = Math.floor((b.y0 + b.y1) / 2);
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
      const path = x === mx || y === my;
      this.set(x, y, path ? TL.WALK : TL.PARK);
      if (!path && R() < 0.42) {
        const n = R() < 0.3 ? 2 : 1;
        for (let k = 0; k < n; k++)
          this.trees.push({ x: (x + 0.2 + R() * 0.6) * T, y: (y + 0.2 + R() * 0.6) * T, r: 13 + R() * 13, c: R() });
      }
    }
    this.decor.push({ type: 'fountain', x: (mx + 0.5) * T, y: (my + 0.5) * T });
  },

  // контейнерный склад: ряды контейнеров 1×2 тайла с проездами
  makeContainers(b, R) {
    const cols = ['#c0392b', '#2e6fd1', '#1fa37a', '#e67e22', '#f0c419', '#7d4ad1', '#8a8f99', '#00acc1'];
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) this.set(x, y, TL.LOT);
    for (let y = b.y0; y <= b.y1; y += 2) for (let x = b.x0 + (y % 2); x + 1 <= b.x1; x += 3) {
      if (R() < 0.3) continue;
      const idx = this.buildings.length, c = cols[Math.floor(R() * cols.length)];
      this.buildings.push({ x, y, w: 2, h: 1, hgt: R() < 0.4 ? 0.7 : 0.35, d: 4, roof: c, wall: c, seed: (R() * 1e9) | 0, label: null, cont: true });
      for (let xx = x; xx <= x + 1; xx++) { this.set(xx, y, TL.BUILD); this.bmap[y * this.N + xx] = idx; }
    }
  },

  makeLot(b, R) {
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
      this.set(x, y, TL.LOT);
      if ((y - b.y0) % 2 === 0) {
        this.stall[y * this.N + x] = 1;
        for (const ox of [16, 48]) if (R() < 0.38)
          this.parkSpots.push({ x: x * T + ox, y: y * T + 32, a: R() < 0.5 ? Math.PI / 2 : -Math.PI / 2 });
      }
    }
  },

  makeBuildings(b, d, R, ri) {
    const D = DISTRICTS[d];
    const split = (x0, y0, x1, y1) => {
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const leaf = (w <= D.max && h <= D.max && (R() < 0.45 || (w <= 3 && h <= 3)));
      if (!leaf && w >= h && w >= 4) { const s = x0 + ri(2, w - 2) - 1; split(x0, y0, s, y1); split(s + 1, y0, x1, y1); return; }
      if (!leaf && h >= 4) { const s = y0 + ri(2, h - 2) - 1; split(x0, y0, x1, s); split(x0, s + 1, x1, y1); return; }
      if (!leaf && w >= 4) { const s = x0 + ri(2, w - 2) - 1; split(x0, y0, s, y1); split(s + 1, y0, x1, y1); return; }
      if (R() < 0.08) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, TL.PARK);
        this.trees.push({ x: ((x0 + x1) / 2 + 0.5) * T, y: ((y0 + y1) / 2 + 0.5) * T, r: 18 + R() * 10, c: R() });
        return;
      }
      this.addBuilding(x0, y0, x1, y1, d, R);
    };
    split(b.x0, b.y0, b.x1, b.y1);
  },

  addBuilding(x0, y0, x1, y1, d, R) {
    const D = DISTRICTS[d], w = x1 - x0 + 1, h = y1 - y0 + 1;
    let hgt = D.h[0] + R() * (D.h[1] - D.h[0]);
    if (d === 0 && w * h >= 9) hgt *= 1.15;
    const idx = this.buildings.length;
    this.buildings.push({
      x: x0, y: y0, w, h, hgt, d,
      roof: D.roof[Math.floor(R() * D.roof.length)],
      wall: D.wall[Math.floor(R() * D.wall.length)],
      seed: (R() * 1e9) | 0, label: null,
    });
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      this.set(x, y, TL.BUILD); this.bmap[y * this.N + x] = idx;
    }
  },

  markerFor(b) {
    let best = null, bd = 1e9;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (let y = b.y - 3; y <= b.y + b.h + 2; y++) for (let x = b.x - 3; x <= b.x + b.w + 2; x++) {
      if (this.type(x, y) !== TL.ROAD || this.isInter(x, y)) continue;
      const dd = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (dd < bd) { bd = dd; best = { x: (x + 0.5) * T, y: (y + 0.5) * T }; }
    }
    return best;
  },

  placeSpecials() {
    const L = this.L, N = this.N, used = [];
    const PLC = TXT.places;
    const defs = [
      ['bacon', L * 0.42, N * 0.6, PLC.bacon, '#d94f8a'],
      ['factory', L * 0.5, N * 0.86, PLC.factory, '#a83232'],
      ['bank', L * 0.5, N * 0.47, PLC.bank, '#e0b23a'],
      ['police', L * 0.27, N * 0.36, PLC.police, '#2f5fbf'],
      ['hospital', L * 0.68, N * 0.28, PLC.hospital, '#f0f0f0'],
      ['paint1', L * 0.2, N * 0.76, PLC.paint1, '#4fc94f'],
      ['paint2', L * 0.8, N * 0.6, PLC.paint2, '#4fc94f'],
      ['scrap', L * 0.7, N * 0.9, PLC.scrap, '#8a8a7a'],
      ['pizza', L * 0.66, N * 0.46, PLC.pizza, '#ff7a1a'],
      ['taxi', L * 0.28, N * 0.6, PLC.taxi, '#ffd23f'],
      ['race', L * 0.86, N * 0.75, PLC.race, '#3fc8ff'],
      ['arcade', L * 0.62, N * 0.72, PLC.arcade, '#a46bff'],
      ['home', L * 0.36, N * 0.46, PLC.home, '#9ccc65'],
      ['lawyer', L * 0.55, N * 0.3, PLC.lawyer, '#5b8cff'],
      ['gunshop', L * 0.18, N * 0.5, PLC.gunshop, '#c0392b'],
      ['prison', L * 0.12, N * 0.18, PLC.prison, '#6a6a72'],
      ['carshop', L * 0.4, N * 0.3, PLC.carshop, '#00acc1'],
      ['wash', L * 0.3, N * 0.82, 'АВТОМОЙКА', '#4fc3ff'],
      ['club', L * 0.62, N * 0.6, 'КЛУБ «СВИНАЯ ОТБИВНАЯ»', '#8e2bd8'],
      ['clothes', L * 0.46, N * 0.38, 'БУТИК «ХРЮ-ШИК»', '#ff6fa8'],
    ];
    for (const [id, px, py, label, roof] of defs) {
      const cands = this.buildings
        .filter(b => !b.label && !b.cont && b.w * b.h >= (id === 'factory' ? 9 : 4))
        .map(b => ({ b, s: Math.hypot(b.x + b.w / 2 - px, b.y + b.h / 2 - py) }))
        .filter(o => !used.some(u => Math.hypot(u.x - (o.b.x + o.b.w / 2), u.y - (o.b.y + o.b.h / 2)) < 11))
        .sort((a, c) => a.s - c.s);
      for (const { b } of cands) {
        const m = this.markerFor(b);
        if (!m) continue;
        b.label = label; b.roof = roof; b.special = id; b.hgt = id === 'factory' ? 1.4 : Math.min(b.hgt, 1.1);
        used.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
        this.places[id] = { x: m.x, y: m.y, id, label, b };
        break;
      }
    }
    // причал, портовые краны и маяк на побережье
    const coast = [];
    for (let y = 3; y < N - 3; y++) if (this.type(L, y) === TL.SAND && this.type(L - 1, y) !== TL.BUILD) coast.push(y);
    const py = coast.find(y => y > N * 0.62) || coast[Math.floor(coast.length * 0.6)];
    this.places.pier = { x: (L + 0.5) * T, y: (py + 0.5) * T, id: 'pier', label: TXT.places.pier };
    for (const y of coast) if (y > N * 0.45 && y % 11 === 3) this.decor.push({ type: 'crane', x: (L + 0.5) * T, y: (y + 0.5) * T });
    this.decor.push({ type: 'lighthouse', x: (L + 0.5) * T, y: (coast[1] + 0.5) * T });
    // вертолётная площадка: самая большая парковка поближе к центру
    let hp = null, hd = 1e9;
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < L - 2; x++) {
      if (this.type(x, y) !== TL.LOT || this.type(x + 1, y) !== TL.LOT || this.type(x, y + 1) !== TL.LOT || this.type(x + 1, y + 1) !== TL.LOT) continue;
      const d = Math.hypot(x - L * 0.45, y - N * 0.4);
      if (d < hd) { hd = d; hp = { x: (x + 1) * T, y: (y + 1) * T }; }
    }
    if (hp) this.places.heli = { x: hp.x, y: hp.y, id: 'heli', label: 'ВЕРТОЛЁТНАЯ ПЛОЩАДКА' };
  },

  buildMinimap() {
    const s = 4, N = this.N;
    const c = document.createElement('canvas'); c.width = c.height = N * s;
    const g = c.getContext('2d');
    const col = typeof NY !== 'undefined' && NY.on() ? ['#e8eef4', '#4a4a52', '#c4c8ce', '#222', '#2f7fc1', '#dfe8ef', '#7a7a82', '#e8eef4']   // зима
      : ['#5da150', '#3b3b44', '#8d8d95', '#222', '#2f7fc1', '#4f9a45', '#55555c', '#e6d39a'];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      g.fillStyle = col[this.tiles[y * N + x]]; g.fillRect(x * s, y * s, s, s);
    }
    for (const b of this.buildings) {
      g.fillStyle = b.label ? b.roof : shade(b.roof, -0.25);
      g.fillRect(b.x * s, b.y * s, b.w * s, b.h * s);
    }
    this.minimap = c;
  },

  // твёрдые мелочи: стволы деревьев, фонарные столбы, светофоры (круги x, y, r) + сетка по тайлам
  buildProps() {
    const N = this.N, props = [], grid = new Map();
    for (const t of this.trees) props.push({ x: t.x, y: t.y, r: 5, k: 'tree' });
    this.lamps = [];
    for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < this.L; tx++) {
      if (this.type(tx, ty) !== TL.WALK || (tx * 7 + ty * 3) % 5) continue;
      let dx = 0, dy = 0;
      if (this.type(tx + 1, ty) === TL.ROAD) dx = 1; else if (this.type(tx - 1, ty) === TL.ROAD) dx = -1;
      else if (this.type(tx, ty + 1) === TL.ROAD) dy = 1; else if (this.type(tx, ty - 1) === TL.ROAD) dy = -1;
      else continue;
      if (this.isInter(tx + dx, ty + dy) || this.isInter(tx + dx * 2, ty + dy * 2)) continue;
      const x = (tx + 0.5 + dx * 0.38) * T, y = (ty + 0.5 + dy * 0.38) * T;
      this.lamps.push({ x, y, dx, dy });
      props.push({ x, y, r: 3.5, k: 'lamp' });
    }
    if (!Lights.nodes) Lights.build();
    for (const nd of Lights.nodes.values()) {
      const cx = this.nodeX(nd.i), cy = this.nodeY(nd.j), h = T / 2;
      for (const [x, y] of [[cx - T - h, cy + T + h], [cx + T + h, cy - T - h], [cx - T - h, cy - T - h], [cx + T + h, cy + T + h]]) props.push({ x, y, r: 4, k: 'light' });
    }
    for (const p of props) {
      const k = Math.floor(p.y / T) * N + Math.floor(p.x / T);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(p);
    }
    this.props = props; this.propGrid = grid;
  },
  // вытолкнуть круг (x, y, r) из столбов/деревьев: вернёт {nx, ny, d} — нормаль и глубину, или null
  propHit(x, y, r) {
    if (!this.propGrid) return null;
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    let best = null;
    for (let j = ty - 1; j <= ty + 1; j++) for (let i = tx - 1; i <= tx + 1; i++) {
      const list = this.propGrid.get(j * this.N + i); if (!list) continue;
      for (const p of list) {
        const dx = x - p.x, dy = y - p.y, rr = r + p.r, dd = dx * dx + dy * dy;
        if (dd >= rr * rr) continue;
        const d = Math.sqrt(dd) || 0.01, pen = rr - d;
        if (!best || pen > best.d) best = { nx: dx / d, ny: dy / d, d: pen, p };
      }
    }
    return best;
  },

  // вода для катеров: водные тайлы и открытое море за краем карты (восток)
  waterAt(px, py) {
    const M = this.N * T;
    if (px > M) return px < M + 2400 && py > -1200 && py < M + 1200;
    if (px < 0 || py < 0 || py >= M) return false;
    return this.type(Math.floor(px / T), Math.floor(py / T)) === TL.WATER;
  },
  grip: 1,

  // высота дома (как в 3D): этажи по 23, плюс парапет; контейнеры — 26/52
  bHeightOf(b) { return b.cont ? (b.hgt > 0.5 ? 52 : 26) : Math.max(1, Math.round(b.hgt * 3)) * 23 + 9; },
  // высота поверхности в точке: крыша дома или 0 (земля/вода)
  heightAt(px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= this.N || ty >= this.N) return 0;
    const i = this.bmap[ty * this.N + tx];
    return i >= 0 ? this.bHeightOf(this.buildings[i]) : 0;
  },

  // ---------- Запросы ----------
  type(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.N || ty >= this.N) return TL.BUILD;
    return this.tiles[ty * this.N + tx];
  },
  solidT(tx, ty) { const t = this.type(tx, ty); return t === TL.BUILD || t === TL.WATER; },
  solid(px, py) { return this.solidT(Math.floor(px / T), Math.floor(py / T)); },
  isInter(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.N || ty >= this.N) return false;
    return this.rowRoad[ty] >= 0 && this.colRoad[tx] >= 0;
  },
  los(x1, y1, x2, y2) {
    const d = dist(x1, y1, x2, y2), n = Math.ceil(d / 24);
    for (let i = 1; i < n; i++) if (this.solid(lerp(x1, x2, i / n), lerp(y1, y2, i / n))) return false;
    return true;
  },
  laneY(d, j) { return (this.hy[j] + (d === 0 ? 1.5 : 0.5)) * T; },
  laneX(d, i) { return (this.vx[i] + (d === 1 ? 0.5 : 1.5)) * T; },
  nodeX(i) { return (this.vx[i] + 1) * T; },
  nodeY(j) { return (this.hy[j] + 1) * T; },

  randomRoadPoint(fx, fy, minD, maxD) {
    for (let k = 0; k < 400; k++) {
      const tx = randi(0, this.N - 1), ty = randi(0, this.N - 1);
      if (this.type(tx, ty) !== TL.ROAD || this.isInter(tx, ty)) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = dist(x, y, fx, fy);
      if (d >= minD && d <= maxD) return { x, y };
    }
    return { x: fx, y: fy };
  },

  nearestTile(x, y, types, maxR = 14) {
    const cx = Math.floor(x / T), cy = Math.floor(y / T);
    let best = null, bd = 1e9;
    for (let r = 0; r <= maxR; r++) {
      for (let ty = cy - r; ty <= cy + r; ty++) for (let tx = cx - r; tx <= cx + r; tx++) {
        if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== r) continue;
        if (!types.includes(this.type(tx, ty))) continue;
        const dd = d2((tx + 0.5) * T, (ty + 0.5) * T, x, y);
        if (dd < bd) { bd = dd; best = { x: (tx + 0.5) * T, y: (ty + 0.5) * T }; }
      }
      if (best) return best;
    }
    return { x, y };
  },

  // Привязка к ближайшей полосе для ИИ
  snapLane(x, y, a) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (this.type(tx, ty) !== TL.ROAD) return null;
    const j = this.rowRoad[ty], i = this.colRoad[tx];
    if (i >= 0) {
      if (j < 0 || Math.abs(Math.sin(a)) > Math.abs(Math.cos(a))) {
        const dir = Math.sin(a) >= 0 ? 1 : 3;
        return { x: this.laneX(dir, i), y, dir, road: i };
      }
    }
    if (j >= 0 && i < 0) {
      const dir = Math.cos(a) >= 0 ? 0 : 2;
      return { x, y: this.laneY(dir, j), dir, road: j };
    }
    if (i >= 0) { const dir = Math.sin(a) >= 0 ? 1 : 3; return { x: this.laneX(dir, i), y, dir, road: i }; }
    return null;
  },

  streetName(x, y) {
    const h = hash2(Math.floor(x / T / 6), Math.floor(y / T / 6));
    return STREETS[Math.floor(h * STREETS.length)] + ', ' + (1 + Math.floor(hash2(Math.floor(x), Math.floor(y)) * 98));
  },
};

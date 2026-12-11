'use strict';
// ---------- Ядро игры ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', () => { resize(); if (window.R3D) R3D.resize(); });
resize();

// ---------- Ввод ----------
const Keys = {}, Pressed = {};
const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace'];
const typing = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
window.addEventListener('keydown', e => {
  if (typing(e)) return;   // в поле ввода клавиши принадлежат тексту, а не игре
  if (!Keys[e.code]) Pressed[e.code] = true;
  Keys[e.code] = true;
  Sfx.init();
  if (BLOCK.includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { if (!typing(e)) Keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in Keys) Keys[k] = false; });
const down = (...c) => c.some(k => Keys[k]);
const hit = (...c) => c.some(k => Pressed[k]);

// Сенсорное управление (телефон/планшет): пешком — джойстик, в машине — руль и педали
const Touch = {
  on: !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches),
  stick: null, sx: 0, sy: 0, vx: 0, vy: 0, btn: {},
  wheel: null, wAng: 0, wLast: 0,
  WMAX: 2.0,  // максимальный поворот руля, рад

  layout() {
    const r = Math.min(W, H) * Controls.k(), pad = Math.max(16, Math.min(W, H) * 0.04);
    const L = { buttons: [], wheel: null };
    const sc = clamp(Math.min(W / 1100, H / 700), 0.65, 1.3), sr = r * 0.055;
    if (P.car) {
      const R = r * 0.2;
      if (Controls.mode === 'wheel') L.wheel = { x: pad + R, y: H - pad - R, r: R };
      else {
        const ar = r * 0.11;
        L.buttons.push({ id: 'ArrowLeft', x: pad + ar, y: H - pad - ar, r: ar, label: '◀' },
          { id: 'ArrowRight', x: pad + ar * 3.4, y: H - pad - ar, r: ar, label: '▶' });
      }
      const gw = r * 0.15, gh = r * 0.3, bw = r * 0.19, bh = r * 0.2, cr = r * 0.075;
      const gas = { id: 'ArrowUp', pedal: true, rect: true, x: W - pad - gw, y: H - pad - gh, w: gw, h: gh, label: 'ГАЗ', col: '#4fd36a' };
      const brake = { id: 'ArrowDown', pedal: true, rect: true, x: gas.x - pad * 0.8 - bw, y: H - pad - bh, w: bw, h: bh, label: 'ТОРМОЗ', col: '#ff5a5a' };
      L.buttons.push(gas, brake,
        P.car.m.heli || P.car.m.bike
          ? { id: 'Space', x: brake.x + bw / 2, y: brake.y - pad * 0.6 - cr, r: cr, label: P.car.m.bike ? 'ТРЮК' : 'ВВЕРХ' }
          : { id: 'Space', x: brake.x + bw / 2, y: brake.y - pad * 0.6 - cr, r: cr, label: 'РУЧНИК' },
        { id: 'KeyE', x: gas.x + gw / 2, y: gas.y - pad * 0.6 - cr, r: cr, label: 'ВЫЙТИ' },
        { id: 'KeyH', x: brake.x - pad * 1.2 - cr * 0.8, y: H - pad - cr * 0.8, r: cr * 0.8, label: 'БИП' });
    } else {
      const cr = r * 0.085;
      L.buttons.push(
        { id: 'KeyE', x: W - pad - cr, y: H - pad - cr * 3.4, r: cr, label: 'СЕСТЬ' },
        { id: 'ShiftLeft', x: W - pad - cr * 3.6, y: H - pad - cr, r: cr, label: 'БЕГ' },
        { id: 'KeyQ', x: W - pad - cr * 1.15, y: H - pad - cr * 1.15, r: cr * 1.15, label: Weapons.cur() === 'fist' || Weapons.cur() === 'scratch' ? 'УДАР' : 'ОГОНЬ' },
        { id: 'KeyR', x: W - pad - cr * 3.6, y: H - pad - cr * 3.4, r: cr * 0.85, label: WEAPONS[Weapons.cur()].icon });
    }
    // большая кнопка, пока вяжут
    if (Police.bust > 0.05) {
      const bw = 340 * sc, bh = 74 * sc;
      L.buttons.push({ id: 'KeyF', big: true, rect: true, x: W / 2 - bw / 2, y: H * 0.6, w: bw, h: bh, label: 'СОПРОТИВЛЯТЬСЯ!' });
    }
    // маленькие кнопки под звёздами розыска
    const yy = sc * 105 + sr;
    L.buttons.push(
      { id: 'Escape', x: W - pad - sr, y: yy, r: sr, label: 'II' },
      { id: 'KeyM', x: W - pad - sr * 3.4, y: yy, r: sr, label: 'КАРТА' },
      { id: 'Enter', x: W - pad - sr * 5.8, y: yy, r: sr, label: 'OK' });
    if (P.car && P.car.m.heli) { const cr = r * 0.075, b = L.buttons.find(q => q.id === 'Space'); L.buttons.push({ id: 'KeyC', x: b.x - cr * 2.4, y: b.y, r: cr, label: 'ВНИЗ' }); }
    if (P.car) L.buttons.push({ id: 'KeyG', x: W - pad - sr * 13, y: yy, r: sr, label: '📻' });
    if (!P.car) L.buttons.push({ id: 'KeyV', x: W - pad - sr * 10.6, y: yy, r: sr, label: 'КАМ' });
    if (P.car) L.buttons.push({ id: 'KeyV', x: W - pad - sr * 8.2, y: yy, r: sr, label: 'КАМ' });
    L.buttons.push({ id: 'KeyT', x: W - pad - sr * (P.car ? 10.6 : 8.2), y: yy, r: sr, label: '📱' });
    return L;
  },

  hitBtn(L, x, y) {
    return L.buttons.find(b => b.rect
      ? x > b.x - 10 && x < b.x + b.w + 10 && y > b.y - 10 && y < b.y + b.h + 10
      : Math.hypot(b.x - x, b.y - y) < b.r * 1.15);
  },

  press(id) { if (!Keys[id]) Pressed[id] = true; Keys[id] = true; },
  release(id) { if (!Object.values(this.btn).includes(id)) Keys[id] = false; },

  handle(e, type) {
    this.on = true; Sfx.init();
    e.preventDefault();
    if (G.state === 'minigame') {
      const t = e.changedTouches[0];
      if (type === 'start' && t) HJ.pointer(t.clientX, t.clientY, true);
      else if (type === 'end') HJ.pointer(-1, -1, e.touches.length > 0);
    }
    if (type === 'end') {   // отпускание пальца обрабатываем всегда, иначе кнопки «залипают» за меню
      for (const t of e.changedTouches) {
        const id = t.identifier, bid = this.btn[id];
        if (bid) { delete this.btn[id]; this.release(bid); }
        if (id === this.stick) { this.stick = null; this.vx = 0; this.vy = 0; }
        if (id === this.look) this.look = null;
        if (id === this.wheel) this.wheel = null;
      }
      return;
    }
    if (G.state === 'splash') { if (type === 'start') G.splashSkip = true; return; }
    if (G.state === 'title') { const t = e.changedTouches[0]; if (type === 'start' && t) G.click = { x: t.clientX, y: t.clientY }; return; }
    if (G.state === 'dialog') {
      if (type === 'start') { const t = e.changedTouches[0]; if (t && t.clientY > H * 0.5 && t.clientX < W * 0.3) Pressed.Escape = true; else Pressed.Enter = true; }
      return;
    }
    if (G.state === 'win') { if (type === 'start') Pressed.Enter = true; return; }
    if (G.state === 'map') { if (type === 'start') Pressed.Escape = true; return; }
    if (G.state === 'pause' || G.state === 'phone' || G.state === 'garage' || G.state === 'shop' || G.state === 'carshop' || G.state === 'clothes' || G.state === 'jail' || G.state === 'ringing') { const t = e.changedTouches[0]; if (type === 'start' && t) G.click = { x: t.clientX, y: t.clientY }; return; }
    const L = this.layout();
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY, id = t.identifier;
      if (type === 'start' && Tutorial.click({ x, y })) continue;
      if (type === 'start') {
        const b = this.hitBtn(L, x, y);
        if (b) { this.btn[id] = b.id; this.press(b.id); continue; }
        if (L.wheel && this.wheel === null && Math.hypot(x - L.wheel.x, y - L.wheel.y) < L.wheel.r * 1.5) {
          this.wheel = id; this.wLast = Math.atan2(y - L.wheel.y, x - L.wheel.x); continue;
        }
        if (!P.car && x < W * 0.5 && this.stick === null) { this.stick = id; this.sx = x; this.sy = y; this.vx = 0; this.vy = 0; }
        else if (!P.car && G.camMode === 'fp' && x >= W * 0.5 && this.look == null) { this.look = id; this.lookX = x; }   // свайп справа — поворот головы
      } else if (type === 'move') {
        if (id === this.wheel && L.wheel) {
          const dx = x - L.wheel.x, dy = y - L.wheel.y;
          if (Math.hypot(dx, dy) > L.wheel.r * 0.2) {
            const a = Math.atan2(dy, dx);
            this.wAng = clamp(this.wAng + angDiff(this.wLast, a), -this.WMAX, this.WMAX);
            this.wLast = a;
          }
        } else if (id === this.look) {
          P.a += (x - this.lookX) * 0.0085 * Controls.k(); this.lookX = x;
        } else if (id === this.stick) {
          const dx = x - this.sx, dy = y - this.sy, l = Math.hypot(dx, dy), m = 60;
          this.vx = dx / Math.max(m, l); this.vy = dy / Math.max(m, l);
        } else if (this.btn[id] === 'ArrowUp' || this.btn[id] === 'ArrowDown') {
          // палец можно перекатывать между газом и тормозом
          const b = this.hitBtn(L, x, y);
          if (b && b.pedal && b.id !== this.btn[id]) { const old = this.btn[id]; this.btn[id] = b.id; this.release(old); this.press(b.id); }
        }
      } else {
        if (id === this.stick) { this.stick = null; this.vx = 0; this.vy = 0; }
        if (id === this.wheel) this.wheel = null;
        const bid = this.btn[id];
        if (bid) { delete this.btn[id]; this.release(bid); }
      }
    }
  },

  update(dt) {
    if (this.wheel === null) this.wAng *= Math.exp(-dt * 9);
    if (!P.car) { this.wheel = null; this.wAng = 0; }
  },
  steer() { return clamp(this.wAng / Controls.steerDiv(), -1, 1); },

  draw(g) {
    if (!this.on || G.state !== 'play') return;
    const L = this.layout();
    g.save();
    if (this.stick !== null) {
      g.globalAlpha = 0.35;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(this.sx, this.sy, 60, 0, TAU); g.fill();
      g.fillStyle = '#ff8fc0'; g.beginPath(); g.arc(this.sx + this.vx * 60, this.sy + this.vy * 60, 26, 0, TAU); g.fill();
    } else if (!P.car) {
      g.globalAlpha = 0.18; g.fillStyle = '#fff';
      g.beginPath(); g.arc(90, H - 110, 56, 0, TAU); g.fill();
      g.globalAlpha = 0.5; g.font = `13px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('джойстик', 90, H - 106);
    }
    if (L.wheel) this.drawWheel(g, L.wheel);
    for (const b of L.buttons) {
      const on = !!Keys[b.id];
      if (b.big) this.drawResist(g, b, on);
      else if (b.rect) this.drawPedal(g, b, on);
      else {
        g.globalAlpha = on ? 0.75 : 0.45;
        g.fillStyle = on ? '#ff8fc0' : '#fff'; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill();
        g.globalAlpha = 0.9; g.fillStyle = '#111';
        g.font = `${Math.round(b.r * (b.label.length > 3 ? 0.36 : 0.55))}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(b.label, b.x, b.y + 1); g.textBaseline = 'alphabetic';
        if (b.id === 'KeyT' && Phone.unread) { g.globalAlpha = 1; g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(b.x + b.r * 0.7, b.y - b.r * 0.7, b.r * 0.35, 0, TAU); g.fill(); }
      }
    }
    g.restore();
  },

  drawWheel(g, w) {
    g.save(); g.translate(w.x, w.y); g.rotate(this.wAng);
    g.globalAlpha = 0.8;
    const R = w.r, rim = R * 0.17;
    g.lineWidth = rim; g.strokeStyle = '#1d1d22';
    g.beginPath(); g.arc(0, 0, R - rim / 2, 0, TAU); g.stroke();
    g.lineWidth = rim * 0.25; g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.beginPath(); g.arc(0, 0, R - rim * 0.3, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    // метка «верх»
    g.lineWidth = rim; g.strokeStyle = '#ff6fa8';
    g.beginPath(); g.arc(0, 0, R - rim / 2, -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12); g.stroke();
    // спицы
    g.strokeStyle = '#2c2c33'; g.lineWidth = R * 0.16; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-R * 0.8, R * 0.05); g.lineTo(R * 0.8, R * 0.05);
    g.moveTo(0, R * 0.1); g.lineTo(0, R * 0.8);
    g.stroke(); g.lineCap = 'butt';
    // ступица со свиным пятачком
    g.fillStyle = '#f4a6b8'; g.beginPath(); g.arc(0, R * 0.05, R * 0.27, 0, TAU); g.fill();
    g.fillStyle = '#d97a93'; g.beginPath(); g.ellipse(0, R * 0.05, R * 0.15, R * 0.11, 0, 0, TAU); g.fill();
    g.fillStyle = '#7a2f45';
    g.beginPath(); g.ellipse(-R * 0.055, R * 0.05, R * 0.03, R * 0.05, 0, 0, TAU); g.ellipse(R * 0.055, R * 0.05, R * 0.03, R * 0.05, 0, 0, TAU); g.fill();
    g.restore();
  },

  drawResist(g, b, on) {
    const k = clamp(Police.bust / Police.bustMax(), 0, 1), pulse = 1 + Math.sin(G.time * 14) * 0.03;
    g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2); g.scale(on ? 0.94 : pulse, on ? 0.94 : pulse);
    g.globalAlpha = 0.92;
    g.fillStyle = on ? '#ff8a3c' : '#d62f2f'; rrect(g, -b.w / 2, -b.h / 2, b.w, b.h, 14); g.fill();
    g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = 'rgba(20,40,120,0.85)'; g.fillRect(-b.w / 2 + 10, b.h / 2 - 14, (b.w - 20) * k, 6);   // сколько осталось до наручников
    g.globalAlpha = 1; g.font = `${Math.round(b.h * 0.36)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    outlined(g, '✊ ' + b.label, 0, -4, '#fff', '#000', 5);
    g.textBaseline = 'alphabetic'; g.restore();
  },

  drawPedal(g, b, on) {
    g.save();
    const k = on ? 0.94 : 1, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    g.translate(cx, cy); g.scale(k, k);
    const x = -b.w / 2, y = -b.h / 2;
    g.globalAlpha = on ? 0.9 : 0.7;
    g.fillStyle = '#26262c'; rrect(g, x, y, b.w, b.h, 10); g.fill();
    g.lineWidth = 3; g.strokeStyle = on ? b.col : 'rgba(255,255,255,0.35)'; g.stroke();
    // рифлёная резина
    g.strokeStyle = on ? b.col : '#4a4a52'; g.lineWidth = Math.max(3, b.h * 0.035);
    g.beginPath();
    const n = Math.max(3, Math.round(b.h / 18));
    for (let i = 1; i < n; i++) { const yy = y + b.h * i / n; g.moveTo(x + 8, yy); g.lineTo(x + b.w - 8, yy); }
    g.stroke();
    g.globalAlpha = 1;
    g.font = `${Math.round(Math.min(b.w * 0.2, 18))}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    outlined(g, b.label, 0, y + b.h - 14 > 0 ? 0 : 0, '#fff', '#000', 4);
    g.textBaseline = 'alphabetic';
    g.restore();
  },
};
canvas.addEventListener('touchstart', e => Touch.handle(e, 'start'), { passive: false });
canvas.addEventListener('touchmove', e => Touch.handle(e, 'move'), { passive: false });
canvas.addEventListener('touchend', e => Touch.handle(e, 'end'), { passive: false });
canvas.addEventListener('touchcancel', e => Touch.handle(e, 'end'), { passive: false });
canvas.addEventListener('mouseup', () => { if (G.state === 'minigame') HJ.held = false; });
canvas.addEventListener('mousedown', e => {
  Sfx.init();
  if (G.state === 'splash') { G.splashSkip = true; return; }
  if (G.state === 'minigame') { HJ.pointer(e.clientX, e.clientY, true); return; }
  if (G.state === 'play') Tutorial.click({ x: e.clientX, y: e.clientY });
  if (G.state === 'title' || G.state === 'pause' || G.state === 'phone' || G.state === 'garage' || G.state === 'shop' || G.state === 'carshop' || G.state === 'clothes' || G.state === 'jail' || G.state === 'ringing') G.click = { x: e.clientX, y: e.clientY };
});

// ---------- Состояние ----------
const P = { x: 0, y: 0, a: 0, vx: 0, vy: 0, car: null, hp: 100, armor: 0, money: 0, stun: 0, walkT: 0, punchCd: 0, punchT: 0, hurtT: 0 };
const G = {
  state: 'splash', time: 0, splashT: 0, cars: [], peds: [], parts: [], skids: [], bubbles: [],
  cam: { x: 0, y: 0, z: 1, shake: 0, rot: 0 }, camMode: 'free', view: { x0: 0, y0: 0, x1: 0, y1: 0 },
  over: null, dialog: null, titleMenu: 'main', pauseMenu: 'main', garage: { owned: false, cars: [] }, ach: {}, spawnT: 0, saveT: 0, won: false, stats: { missions: 0 },
};
const playerPos = () => P.car || P;
// мировые координаты -> экранные (с учётом поворота камеры)
function worldToScreen(x, y) {
  if (window.R3D && R3D.ok) {
    const p = R3D.project(x, y, 0);
    return p.behind ? { x: W - p.x, y: H * 3 } : p;   // за спиной камеры — «внизу экрана»
  }
  const c = G.cam, dx = (x - c.x) * c.z, dy = (y - c.y) * c.z, cs = Math.cos(c.rot), sn = Math.sin(c.rot);
  return { x: W / 2 + dx * cs - dy * sn, y: H / 2 + dx * sn + dy * cs };
}
try { const cm = localStorage.getItem('swinauto2.cam'); if (cm === 'locked' || cm === 'fp') setTimeout(() => { G.camMode = cm; }, 0); } catch (e) { /* без хранилища */ }

function isOnScreen(x, y, m) {
  const v = G.view;
  return x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
}

// ---------- Игра ----------
const Game = {
  init() {
    World.gen(20261201);
    World.buildProps();
    NY.init();
    Save.load();
    const b = World.places.bacon || { x: World.N * T / 2, y: World.N * T / 2 };
    const s = World.nearestTile(b.x, b.y, [TL.WALK]);
    P.x = s.x; P.y = s.y;
    G.cam.x = World.N * T / 2; G.cam.y = World.N * T / 2;
    this.updateView();
    // припаркованные машины одинаковые у всех игроков: модель и цвет зависят только от места
    const PARK_MIX = ['compact', 'sedan', 'sedan', 'pickup', 'sports', 'compact', 'taxi'];
    World.parkSpots.forEach((sp, k) => {
      const m = PARK_MIX[Math.floor(hash2(k, 11) * PARK_MIX.length)];
      const col = m === 'taxi' ? null : CAR_COLORS[Math.floor(hash2(k, 29) * CAR_COLORS.length)];
      const c = new Car(m, sp.x, sp.y, sp.a, col);
      c.parked = true; c.spot = k; G.cars.push(c);
    });
    spawnHeli(); spawnBoat();
    for (let i = 0; i < 30; i++) spawnLaneCar(pick(TRAFFIC_MIX), G.cam.x, G.cam.y, 0, 1400, { visible: true });
  },

  // d — данные сохранения (null = новая игра)
  start(d) {
    Music.stop(2);
    if (P.car) { const c = P.car; this.exitCar(true); c.dead = true; }
    G.state = 'play'; G.over = null; G.dialog = null; G.titleMenu = 'main'; G.pauseMenu = 'main';
    P.money = d ? d.money || 0 : 0; Missions.storyIdx = d ? d.story || 0 : 0;
    G.won = d ? !!d.won : false; G.stats = (d && d.stats) || { missions: 0 };
    G.garage = (d && d.garage) || { owned: false, cars: [] }; G.ach = (d && d.ach) || {};
    G.dodo = (d && d.dodo) || { knows: false, chats: {} };
    setTimeout(() => { Support.ensure(); Support.start(); }, 1500);
    Lights.hackT = 0; Dodo.newsT = 0; Dodo.fillerT = rand(120, 240);
    G.weapons = (d && d.weapons) || { owned: {}, cur: 'fist' }; Weapons.shots = [];
    G.biz = (d && d.biz) || null; G.look = (d && d.look) || null; G.ny = (d && d.ny) || null;
    if (!d) setTimeout(() => Tutorial.start(), 3500); else Tutorial.on = false;
    Missions.cur = null; Missions.nextDef = null; Police.clearWanted();
    Phone.msgs = (d && d.msgs) || []; Phone.unread = 0; Phone.waypoint = null;
    if (G.dodo.order) Phone.waypoint = { x: G.dodo.order.x, y: G.dodo.order.y, name: 'Точка Кабан-Логистик', dealer: true };
    if (d && d.cam) G.camMode = d.cam;
    HUD.shownMoney = P.money;
    let x, y;
    if (d && d.x !== undefined && !World.solid(d.x, d.y)) { x = d.x; y = d.y; }
    else { const b = World.places.bacon, s = World.nearestTile(b.x, b.y, [TL.WALK]); x = s.x; y = s.y; }
    P.x = x; P.y = y; P.a = d && d.a || 0; P.hp = d ? clamp(d.hp || 100, 30, 100) : 100; P.armor = d ? clamp(d.armor || 0, 0, 100) : 0; P.car = null; P.stun = 0; P.vx = P.vy = 0;
    G.cam.x = P.x; G.cam.y = P.y;
    // убираем машины рядом, чтобы всё заспавнилось заново вокруг игрока
    G.cars = G.cars.filter(c => c.parked || d2(c.x, c.y, P.x, P.y) < 1500 * 1500);
    if (d && d.car && MODELS[d.car.model]) {
      let c = new Car(d.car.model, P.x, P.y, P.a, d.car.color);
      if (carHitsWorld(c, c.x, c.y, c.a)) { const r = World.nearestTile(P.x, P.y, [TL.ROAD]); c.x = r.x; c.y = r.y; }
      for (const o of G.cars) if (d2(o.x, o.y, c.x, c.y) < 70 * 70 && o.driver !== 'player') o.dead = true;
      c.hp = clamp(d.car.hp || c.m.hp, 10, c.m.hp);
      G.cars.push(c); this.enterCar(c);
    }
    if (d) {
      HUD.big('ЗАГРУЖЕНО', Save.describe(d), '#9dff8a', 2.5);
    } else {
      HUD.big('$winAuto II', TXT.welcome, '#ff8fc0', 3);
      HUD.say(TXT.hint(Touch.on ? 'OK' : 'Enter'), '#ff8fc0', 7);
      setTimeout(() => Phone.sms(TXT.boss, TXT.firstSms), 2500);
    }
    if (d && Missions.storyIdx >= STORY.length) HUD.say(`Цель: заработай ${fmtMoney(GOAL_MONEY)}!`, '#ffd54a', 5);
    Save.save();
  },

  dialog(who, title, text, extra, onAccept) { G.dialog = { who, title, text, extra, onAccept }; G.state = 'dialog'; Sfx.click(); },

  nearestCar() {
    let best = null, bd = 1e9;
    for (const c of G.cars) {
      if (c.state === 'wreck' || (c.alt || 0) > 6) continue;
      const d = dist(c.x, c.y, P.x, P.y), lim = c.m.l / 2 + 26 + (c.m.boat ? 50 : 0);
      if (d < lim && d < bd) { bd = d; best = c; }
    }
    return best;
  },

  enterCar(c) {
    if (c.driver && c.driver !== 'player') {
      const was = c.driver;
      const ped = bailOut(c, false);
      if (ped) { ped.sayIt(pick(SAY_JACK)); if (was === 'police') ped.shirt = '#1d3d8f'; }
      const nearCop = G.cars.some(k => k !== c && k.driver === 'police' && d2(k.x, k.y, c.x, c.y) < 450 * 450);
      Ach.add('jacks');
      if (was === 'police') Police.crime(1, 2, 'Угон машины ППС!');
      else if (nearCop) Police.crime(0.6, 1, 'Угон на глазах у ППС!');
      else Police.crime(0.3, 0);
    } else if (c.copCar && c.state === 'ok') {
      c.copCar = false;
      if (c.copOut) { c.copOut.sayIt(pick(['Эй! Это служебная!', 'Моя машина!!!'])); c.copOut = null; }
      Ach.add('jacks'); Police.crime(1, 2, 'Угон машины ППС!');
    }
    Ach.add('cars');
    c.driver = 'player'; c.parked = false; c.siren = false; c.ai = null; c.knock = 0;
    P.car = c; P.stun = 0;
    Sfx.door();
    HUD.toast(`🚗 ${c.m.name}`); Radio.enter(c);
    if (c.m.heli && Police.stars() >= 1 && !c.mine) Police.crime(0, Math.min(5, Police.stars() + 2), 'Угон вертолёта!');   // угон вертолёта в розыске: +2 звезды
  },

  exitCar(quiet) {
    const c = P.car; if (!c) return;
    if (c.m.heli && c.state === 'ok' && !quiet) {
      if (c.alt > 6) { HUD.say('Сначала приземлись! (ВНИЗ)', '#ffd54a', 2); return; }
      if (World.heightAt(c.x, c.y) > 0) { HUD.say('С крыши не слезть — лети на землю.', '#ffd54a', 2); return; }
    }
    const ca = Math.cos(c.a), sa = Math.sin(c.a), off = c.m.w / 2 + 14;
    const opts = [[sa * off, -ca * off], [-sa * off, ca * off], [ca * (c.m.l / 2 + 14), sa * (c.m.l / 2 + 14)], [-ca * (c.m.l / 2 + 14), -sa * (c.m.l / 2 + 14)]];
    let ok = opts.find(([dx, dy]) => !World.solid(c.x + dx, c.y + dy));
    if (!ok && c.m.boat && !quiet) {   // с катера сходим на ближайший берег
      const s = World.nearestTile(c.x, c.y, [TL.SAND, TL.WALK, TL.LOT, TL.ROAD, TL.PARK, TL.GRASS], 2);
      if (d2(s.x, s.y, c.x, c.y) > 120 * 120 || World.solid(s.x, s.y)) { HUD.say('Подплыви к берегу!', '#7fd4ff', 2); return; }
      ok = [s.x - c.x, s.y - c.y];
    }
    ok = ok || [0, 0];
    P.x = c.x + ok[0]; P.y = c.y + ok[1]; P.a = c.a; P.vx = 0; P.vy = 0;
    const sp = c.speed;
    c.driver = null; c.ctl.th = 0; c.ctl.st = 0;
    P.car = null;
    Radio.exit();
    if (!quiet) {
      Sfx.door();
      if (sp > 160) { P.vx = c.vx * 0.5; P.vy = c.vy * 0.5; P.stun = 0.9; P.hp -= Math.min(25, sp * 0.04); HUD.say('Каскадёр-самоучка!', '#fff', 1.5); if (P.hp <= 0) Game.wasted('Неудачный прыжок'); }
    }
  },

  busted() {
    if (G.over || (Admin.noCops && Admin.me())) return;
    const fine = Math.min(P.money, Math.round(200 + P.money * 0.08));
    G.over = { type: 'busted', t: 3.5, fine, reason: 'ППС тебя повязала', stars: Math.max(1, Police.stars()) };
    Dodo.news(pick(['Задержан подозреваемый в золотой шляпе. Обещал больше не хрюкать.', 'ППС: «Взяли! Сопротивлялся, кусался, хрюкал». Отпущен под подписку.']), true);
    P.money -= fine;
    if (P.car) { P.car.ctl.th = 0; P.car.ctl.hb = true; }
    Missions.fail('Тебя повязали');
    Sfx.jingle(false);
  },

  wasted(reason) {
    if (G.over || (Admin.god && Admin.me())) return;
    const fine = Math.min(P.money, 150);
    G.over = { type: 'wasted', t: 3.5, fine, reason };
    Dodo.news(pick(['Свинку в золотой шляпе увезли в больницу. Врачи: «Жить будет, хрюкать — тоже».', 'ДТП в Порт-Окороке: пострадала свинка в золотой шляпе. Пятачок пришьют обратно.']), true);
    P.money -= fine;
    Missions.fail('Ты хрюкнулся');
    Sfx.jingle(false);
  },

  respawn() {
    const type = G.over.type, stars = G.over.stars; G.over = null;
    if (P.car) { const c = P.car; this.exitCar(true); c.ctl.hb = true; }
    Police.clearWanted();
    G.cars = G.cars.filter(c => !(c.driver === 'police' && c.ai && c.ai.mode === 'chase') && !(c.ai && c.ai.lost) && !c.copOut);
    G.peds = G.peds.filter(p => !p.cop);
    if (type === 'busted' && World.places.prison) { P.hp = 100; P.armor = 0; P.stun = 0; Jail.start(stars); return; }   // в тюрьму
    const pl = World.places[type === 'busted' ? 'police' : 'hospital'] || World.places.bacon;
    const s = World.nearestTile(pl.x, pl.y, [TL.WALK]);
    P.x = s.x; P.y = s.y; P.hp = 100; P.armor = 0; P.stun = 0; P.vx = P.vy = 0;
    G.cam.x = P.x; G.cam.y = P.y;
    HUD.say(type === 'busted' ? 'Отпустили под подписку о невыхрюкивании.' : 'Врачи пришили пятачок обратно. Как новенький!', '#fff', 3.5);
    Save.save();
  },

  checkUpdate() { Updater.press(); },

  // выйти в главное меню (с сохранением)
  toTitle() {
    Save.save();
    if (P.car) { const c = P.car; this.exitCar(true); c.ctl.hb = true; }
    Radio.exit(); if (Net.room) Net.leave();
    Missions.cur = null; Police.clearWanted(); G.over = null; G.dialog = null;
    G.state = 'title'; G.titleFade = 0.6; Title.open();
  },

  toggleCam() {
    G.camMode = P.car ? ({ free: 'locked', locked: 'fp', fp: 'free' }[G.camMode] || 'free') : (G.camMode === 'fp' ? 'free' : 'fp');
    try { localStorage.setItem('swinauto2.cam', G.camMode); } catch (e) { /* без хранилища */ }
    HUD.toast({ locked: '🎥 Камера: за машиной', fp: '🎥 Камера: от первого лица', free: '🎥 Камера: сверху' }[G.camMode]);
    Sfx.click();
  },

  updateView() {
    const z = G.cam.z, v = G.view;
    if (G.cam.rot) {
      const r = Math.hypot(W, H) / 2 / z;
      v.x0 = G.cam.x - r; v.x1 = G.cam.x + r; v.y0 = G.cam.y - r; v.y1 = G.cam.y + r;
    } else {
      v.x0 = G.cam.x - W / 2 / z; v.x1 = G.cam.x + W / 2 / z;
      v.y0 = G.cam.y - H / 2 / z; v.y1 = G.cam.y + H / 2 / z;
    }
  },
};

// ---------- Игрок ----------
function playerInput(dt) {
  if (G.over) {
    if (P.car) { P.car.ctl.th = 0; P.car.ctl.st = 0; P.car.ctl.hb = true; }
    return;
  }
  if (hit('KeyE')) {   // F — только «Сопротивляться», иначе при аресте садился/выходил из машины
    if (P.car) Game.exitCar(false);
    else { const c = Game.nearestCar(); if (c) Game.enterCar(c); }
  }
  let ix = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
  let iy = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0);
  if (Touch.stick !== null) { ix = Math.abs(Touch.vx) > 0.25 ? Touch.vx : 0; iy = Math.abs(Touch.vy) > 0.25 ? Touch.vy : 0; }
  if (P.car) {
    const c = P.car;
    if (Touch.wheel !== null || Math.abs(Touch.wAng) > 0.02) ix = Touch.steer();
    c.ctl.th = -iy; c.ctl.st = ix; c.ctl.hb = down('Space');
    if (c.m.bike) { c.ctl.trick = down('Space', 'KeyX'); c.ctl.hb = false; if (Math.abs(c.pitch || 0) > 0.2) c.ctl.st *= 0.45; }   // трюк вместо ручника
    if (c.m.heli) { c.ctl.lift = (down('Space', 'KeyR') ? 1 : 0) - (down('KeyC', 'ControlLeft') ? 1 : 0); c.ctl.hb = false; }
    if (hit('KeyH')) { Sfx.horn(); c.honk = 0.5; for (const p of G.peds) if (p.state === 'walk' && d2(p.x, p.y, c.x, c.y) < 150 * 150) { p.state = 'flee'; p.flee = 1.5; p.fx = p.x - c.x; p.fy = p.y - c.y; } }
    return;
  }
  // пешком
  if (P.punchCd > 0) P.punchCd -= dt;
  if (P.punchT > 0) P.punchT -= dt;
  if (hit('KeyQ', 'KeyJ')) Weapons.attack();
  if (down('KeyQ', 'KeyJ') && Weapons.cur() === 'water') Weapons.attack();   // водяной пистолет — зажал и брызгаешь
  if (hit('KeyR')) Weapons.cycle();
  if (hit('Digit1')) Weapons.select('fist');
  if (hit('Digit2')) Weapons.select('sling');
  if (hit('Digit3')) Weapons.select('water');
  if (hit('Digit4')) Weapons.select('stun');
  if (hit('Digit5')) Weapons.select('scratch');
  if (hit('Digit6')) Weapons.select('orbeez');
  if (P.stun > 0) {
    P.stun -= dt;
    moveBody(P, P.vx * dt, P.vy * dt, 7);
    const f = Math.exp(-dt * 4); P.vx *= f; P.vy *= f;
    return;
  }
  if (G.camMode === 'fp') {   // от первого лица: вперёд/назад и вбок относительно взгляда, A/D или свайп — поворот
    const touch = Touch.stick !== null;
    if (!touch) P.a += ix * 2.4 * dt;
    const fwd = -iy, side = touch ? ix : 0, l2 = Math.hypot(fwd, side);
    if (l2 > 0.05) {
      const sp = (down('ShiftLeft', 'ShiftRight') ? 200 : 125) * (fwd < 0 && !side ? 0.6 : 1);
      const ca = Math.cos(P.a), sa = Math.sin(P.a), k = 1 / Math.max(1, l2);
      const mx = (ca * fwd - sa * side) * k, my = (sa * fwd + ca * side) * k;
      moveBody(P, mx * sp * dt, my * sp * dt, 7);
      P.walkT += dt * (sp / 125); P.vx = mx * sp; P.vy = my * sp;
    } else { P.vx = 0; P.vy = 0; }
    P.x = clamp(P.x, 8, World.N * T - 8); P.y = clamp(P.y, 8, World.N * T - 8);
    return;
  }
  const l = Math.hypot(ix, iy);
  if (l > 0) {
    const sp = down('ShiftLeft', 'ShiftRight') ? 200 : 125;
    const nx = ix / Math.max(1, l), ny = iy / Math.max(1, l);
    moveBody(P, nx * sp * dt, ny * sp * dt, 7);
    P.a = Math.atan2(ny, nx); P.walkT += dt * (sp / 125);
    P.vx = nx * sp; P.vy = ny * sp;
  } else { P.vx = 0; P.vy = 0; }
  P.x = clamp(P.x, 8, World.N * T - 8); P.y = clamp(P.y, 8, World.N * T - 8);
}

// ---------- Симуляция мира ----------
function simWorld(dt) {
  const cars = G.cars;
  for (const c of cars) controlCar(c, dt);
  const sub = 2, h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const c of cars) stepCar(c, h);
    for (const c of cars) carVsProps(c);
    collideCars(cars);
  }
  for (const c of cars) postCar(c, dt);
  for (const p of G.peds) { updatePed(p, dt); bodyVsCars(p, false); }
  if (!P.car && G.state === 'play') bodyVsCars(P, true);
  FX.update(dt);
  G.cars = G.cars.filter(c => !c.dead);
  G.peds = G.peds.filter(p => !p.dead);
}

// вертолёт на площадке: если улетел или сгорел — новый появится, когда игрок далеко
// катер у Причала №5 (если уплыл или утонул — новый появится, когда игрок далеко)
function spawnBoat() {
  const pr = World.places.pier; if (!pr) return;
  const x = pr.x + T * 1.2, y = pr.y;
  if (!World.waterAt(x, y)) return;
  if (G.cars.some(c => c.m.boat && c.state === 'ok' && d2(c.x, c.y, x, y) < 400 * 400)) return;
  const c = new Car('boat', x, y, 0); c.parked = true; G.cars.push(c);
}

function spawnHeli() {
  const hp = World.places.heli; if (!hp) return;
  if (G.cars.some(c => c.m.heli && c.state === 'ok' && d2(c.x, c.y, hp.x, hp.y) < 300 * 300)) return;
  const c = new Car('heli', hp.x, hp.y, -Math.PI / 2); c.parked = true; G.cars.push(c);
}

function manageSpawns(dt) {
  G.spawnT -= dt;
  if (G.spawnT > 0) return;
  G.spawnT = 0.35;
  { const hp = World.places.heli, o2 = playerPos(); if (hp && d2(o2.x, o2.y, hp.x, hp.y) > 900 * 900) spawnHeli(); const pr = World.places.pier; if (pr && d2(o2.x, o2.y, pr.x, pr.y) > 900 * 900) spawnBoat(); }
  const o = G.state === 'title' ? G.cam : playerPos();
  // удаляем далёкое
  for (const c of G.cars) {
    if (c === P.car || c.mission) continue;
    const d = d2(c.x, c.y, o.x, o.y);
    const far = c.parked ? (c.state === 'wreck' && d > 1800 * 1800) : d > 1700 * 1700;
    const lost = c.ai && (c.ai.lost || c.ai.idle > 10) && !isOnScreen(c.x, c.y, 100);
    const abandoned = !c.driver && !c.parked && d > 2600 * 2600;
    if ((far && !isOnScreen(c.x, c.y, 100)) || lost || abandoned) c.dead = true;
  }
  for (const p of G.peds) if (!p.mission && d2(p.x, p.y, o.x, o.y) > 1500 * 1500 && !isOnScreen(p.x, p.y, 50)) p.dead = true;
  // трафик
  let traffic = 0;
  for (const c of G.cars) if (c.driver && c.driver !== 'player' && c.ai && c.ai.mode === 'traffic' && d2(c.x, c.y, o.x, o.y) < 1500 * 1500) traffic++;
  if (traffic < 22) {
    const isCop = Math.random() < 0.07;
    spawnLaneCar(isCop ? 'police' : pick(TRAFFIC_MIX), o.x, o.y, 850, 1400, { driver: isCop ? 'police' : 'ai' });
  }
  // пешеходы
  let peds = 0;
  for (const p of G.peds) if (d2(p.x, p.y, o.x, o.y) < 1400 * 1400) peds++;
  for (let k = 0; k < 3 && peds < 48; k++) {
    const a = rand(0, TAU), r = rand(500, 1200);
    const x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r;
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (!PED_OK[World.type(tx, ty)]) continue;
    const px = (tx + 0.5) * T + rand(-14, 14), py = (ty + 0.5) * T + rand(-14, 14);
    if (isOnScreen(px, py, 40)) continue;
    if (spawnPed(px, py)) peds++;
  }
}

function updateCamera(dt) {
  const cam = G.cam;
  const base = clamp(Math.min(W / 1280, H / 760) * 1.05, 0.5, 1.4);
  if (G.state === 'title') {
    const f = R3D.titleFocus();   // точка, вокруг которой летает 3D-камера меню
    cam.x = f.x; cam.y = f.y; cam.z = base * 0.85;
  } else {
    const o = playerPos(), vx = o.vx || 0, vy = o.vy || 0, sp = Math.hypot(vx, vy);
    const k = 1 - Math.exp(-dt * 4);
    const locked = ((G.camMode === 'locked' || G.camMode === 'fp') && P.car) || (G.camMode === 'fp' && !P.car && G.state !== 'title');
    let tx = o.x + vx * 0.42, ty = o.y + vy * 0.42, trot = 0;
    if (locked) {
      // камера «прикручена» над машиной: капот всегда смотрит вверх, машина в нижней части экрана
      const ahead = H * 0.22 / cam.z;
      tx = o.x + Math.cos(o.a) * ahead + vx * 0.15; ty = o.y + Math.sin(o.a) * ahead + vy * 0.15;
      trot = -Math.PI / 2 - o.a;
    }
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    cam.rot += angDiff(cam.rot, trot) * (1 - Math.exp(-dt * (locked ? 7 : 4)));
    if (Math.abs(cam.rot) < 1e-4) cam.rot = 0;
    const tz = base * (P.car ? clamp(1 - sp / 1500, 0.66, 1) / (1 + (P.car.alt || 0) / 380) : 1.12);
    cam.z += (tz - cam.z) * (1 - Math.exp(-dt * 1.5));
  }
  cam.shake *= Math.exp(-dt * 6);
  const hw = W / 2 / cam.z, hh = H / 2 / cam.z, M = World.N * T;
  if (!cam.rot) {
    cam.x = hw * 2 < M ? clamp(cam.x, hw, M - hw + 2 * T) : M / 2;
    cam.y = hh * 2 < M ? clamp(cam.y, hh, M - hh) : M / 2;
  }
  Game.updateView();
}

// ---------- Обновление ----------
function update(dt) {
  G.time += dt;
  Weather.update(dt);
  Radio.update();
  Sfx.update();   // каждый кадр в любом состоянии — иначе мотор и сирена «залипают» одной нотой (тюрьма, меню, пауза)
  HUD.update(dt);
  if (G.state !== 'title') Net.update(dt);
    if (TextInput.open || AccForm.open) return;   // пока вводим текст, игра на паузе
  // тема играет на заставке и в главном меню
  if ((G.state === 'splash' || G.state === 'title') && Sfx.ctx && !Music.playing && Music.enabled) Music.start();
  if (G.state === 'splash') {
    G.splashT += dt;
    simWorld(dt); manageSpawns(dt); updateCamera(dt);
    if (G.splashT > 3.8 || G.splashSkip || Object.keys(Pressed).length) { G.state = 'title'; G.splashSkip = false; G.titleFade = 0.6; Title.open(); }
    return;
  }
  if (G.state === 'title') {
    Title.update(dt);
    if (G.state !== 'title') return;
    simWorld(dt); manageSpawns(dt); updateCamera(dt);
    return;
  }
  if (G.state === 'dialog') {
    if (hit('Enter', 'NumpadEnter')) { const d = G.dialog; G.dialog = null; G.state = 'play'; d.onAccept && d.onAccept(); }
    else if (hit('Escape', 'Backspace')) { G.dialog = null; G.state = 'play'; }
    return;
  }
  if (G.state === 'pause') { updatePause(); return; }
  if (G.state === 'map') { if (hit('KeyM', 'Escape', 'Tab')) G.state = 'play'; return; }
  if (G.state === 'win') { if (hit('Enter', 'NumpadEnter')) G.state = 'play'; return; }
  if (G.state === 'phone') { Phone.update(); return; }
  if (G.state === 'minigame') { HJ.update(dt); return; }
  if (G.state === 'garage') { Garage.update(); return; }
  if (G.state === 'shop') { Shop.update(); return; }
  if (G.state === 'carshop') { CarShop.update(); return; }
  if (G.state === 'clothes') { ClothesShop.update(); return; }
  if (G.state === 'ringing') { Calls.update(dt); updateCamera(dt); return; }
  if (G.state === 'jail') { Jail.update(dt); simWorld(dt); manageSpawns(dt); updateCamera(dt); return; }

  if (hit('Escape', 'KeyP')) { G.state = 'pause'; G.pauseMenu = 'main'; G.click = null; if (['uptodate', 'browser', 'error'].includes(Updater.state)) Updater.state = 'idle'; return; }
  if (hit('KeyM', 'Tab')) { G.state = 'map'; return; }
  if (hit('KeyN')) Sfx.toggle();
  if (hit('KeyV')) Game.toggleCam();
  if (hit('KeyG') && P.car) Radio.next();
  if (hit('KeyT')) { Phone.open(); return; }

  Touch.update(dt);
  playerInput(dt);
  P.hurtT += dt;
  if (P.hurtT > 5 && P.hp < 100 && !G.over) P.hp = Math.min(100, P.hp + dt * 2);
  simWorld(dt);
  Police.update(dt);
  Missions.update(dt);
  Missions.services(dt);
  Phone.tick();
  Ach.tick(dt);
  Dodo.visit();
  Dodo.tick(dt);
  Admin.tick();
  Biz.tick(dt);
  NY.tick(dt);
  Calls.tick(dt);
  OnlineFun.tick();
  Tutorial.tick(dt);
  Maxim.tick(dt);
  if (hit('Enter', 'NumpadEnter') && !Missions.giverNear && !G.over && Garage.near()) { Garage.open(); return; }
  if (hit('Enter', 'NumpadEnter') && !Missions.giverNear && !G.over && Shop.near()) { Shop.open(); return; }
  if (hit('Enter', 'NumpadEnter') && !Missions.giverNear && !G.over && CarShop.near()) { CarShop.open(); return; }
  if (hit('Enter', 'NumpadEnter') && !Missions.giverNear && !G.over && ClothesShop.near()) { ClothesShop.open(); return; }
  if (hit('Enter', 'NumpadEnter') && !Missions.cur && !G.over && NY.santaNear()) { NY.santaGift(); return; }
  if (hit('Enter', 'NumpadEnter') && !Missions.cur && !G.over && Maxim.p && Maxim.p.state !== 'down' && near(Maxim.p, 70)) { MaximJobs.offer(); return; }
  Weapons.update(dt);
  manageSpawns(dt);
  updateCamera(dt);

  if (G.over) { G.over.t -= dt; if (G.over.t <= 0) Game.respawn(); }
  const o = playerPos();
  HUD.setArea(DISTRICTS[World.districtAt(o.x / T, o.y / T)].name);
  G.saveT += dt; if (G.saveT > 15) { G.saveT = 0; Save.save(); }
  if (!G.won && P.money >= GOAL_MONEY && Missions.storyIdx >= STORY.length) { G.won = true; G.state = 'win'; Sfx.jingle(true); Save.save(); }
}

// ---------- Отрисовка ----------
// 3D-мир рисует R3D (three.js) на нижнем холсте, а HUD, меню и телефон — 2D-слой сверху.
let lastDraw = performance.now();
function draw() {
  const now = performance.now(), dt = Math.min(0.05, (now - lastDraw) / 1000); lastDraw = now;
  const g = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  R3D.beginFrame();

  // наземные метки
  const tg = G.state === 'play' || G.state === 'phone' ? navTarget() : null;
  if (G.state !== 'title' && G.state !== 'splash') {
    if (!Missions.cur) for (const gv of GIVERS) { const p = World.places[gv.id]; if (p && isOnScreen(p.x, p.y, 60)) R3D.marker(p.x, p.y, gv.color, 46, gv.letter); }
    for (const sv of SERVICES) {
      const p = World.places[sv.id];
      if (p && (sv.id.startsWith('paint') || sv.id === 'scrap' || sv.id === 'home' || sv.id === 'lawyer' || sv.id === 'gunshop' || sv.id === 'heli' || sv.id === 'carshop' || sv.id === 'prison' || sv.id === 'clothes' || sv.id === 'wash' || sv.id === 'club') && isOnScreen(p.x, p.y, 60)) R3D.marker(p.x, p.y, sv.color, 40, sv.letter);
    }
    const tn = Missions.next();
    if (tn) R3D.marker(tn.x, tn.y, '#7fd4ff', 44);
    if (tg && !(tg instanceof Car) && !(tg instanceof Ped)) R3D.marker(tg.x, tg.y, '#ffd54a', 50);
    if (tg && tn) R3D.turnArrow(tg.x, tg.y, Math.atan2(tn.y - tg.y, tn.x - tg.x));
    if (tg) R3D.arrow(tg.x, tg.y);
  }
  R3D.render(dt);
  if (G.state !== 'carshop') R3D.drawOverlay(g);
  if (R3D.fp && (G.state === 'play' || G.state === 'dialog')) { g.setTransform(DPR, 0, 0, DPR, 0, 0); if (P.car) R3D.drawCockpit(g); else R3D.drawHooves(g); }

  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.state === 'splash') { drawSplash(g); return; }
  if (G.state === 'title') { Title.draw(g); if (G.titleFade > 0) { G.titleFade -= 1 / 60; g.fillStyle = `rgba(0,0,0,${clamp(G.titleFade / 0.6, 0, 1)})`; g.fillRect(0, 0, W, H); } return; }
  if (G.state !== 'carshop' && G.state !== 'clothes') { HUD.draw(g); R3D.drawClock(g); Tutorial.draw(g); Touch.draw(g); }
  if (G.over) drawOver(g);
  if (G.state === 'dialog' && G.dialog) HUD.drawDialog(g, G.dialog);
  if (G.state === 'phone') Phone.draw(g);
  if (G.state === 'minigame') HJ.draw(g);
  if (G.state === 'garage') Garage.draw(g);
  if (G.state === 'shop') Shop.draw(g);
  if (G.state === 'carshop') CarShop.draw(g);
  if (G.state === 'clothes') ClothesShop.draw(g);
  if (G.state === 'jail') Jail.draw(g);
  if (G.state === 'ringing') Calls.draw(g);
  if (G.state === 'map') HUD.drawBigMap(g);
  if (G.state === 'pause') drawPause(g);
  if (G.state === 'win') drawWin(g);
}

// ---------- Обновление из игры ----------
const RELEASES_PAGE = 'https://github.com/MotyaSolik/swin-auto-2/releases/latest';
const Updater = {
  state: 'idle', info: null, pct: 0, err: '', manual: false,
  native() { return !!(window.Android && window.Android.checkUpdate); },
  check(manual) {
    if (!this.native() || this.state === 'checking' || this.state === 'downloading') return;
    this.manual = manual; this.state = 'checking';
    try { window.Android.checkUpdate(); } catch (e) { this.fail(String(e)); }
  },
  fail(msg) { this.state = 'error'; this.err = msg || 'неизвестная ошибка'; },
  press() {
    Save.save();
    if (!this.native()) {
      if (window.Android && window.Android.openUrl) { window.Android.openUrl(RELEASES_PAGE); this.state = 'browser'; }
      else { this.state = 'reload'; setTimeout(() => location.reload(), 400); }
      return;
    }
    if (this.state === 'available') {
      this.state = 'downloading'; this.pct = 0;
      try { window.Android.downloadUpdate(this.info.url); } catch (e) { this.fail(String(e)); }
    } else if (this.state === 'error') {
      if (window.Android.openUrl) window.Android.openUrl(RELEASES_PAGE);
      this.state = 'browser';
    } else if (['idle', 'uptodate', 'browser', 'installing', 'permission'].includes(this.state)) {
      if (this.state === 'installing' && this.info) { this.state = 'available'; return this.press(); }
      this.check(true);
    }
  },
  label() {
    const v = this.info ? verName(this.info.latest) : '';
    switch (this.state) {
      case 'checking': return '…  Проверяю обновления';
      case 'available': return `⬇  Скачать версию ${v}`;
      case 'downloading': return `…  Скачиваю ${this.pct}%`;
      case 'installing': return '📦  Установить ещё раз';
      case 'permission': return '🔓  Разреши установку';
      case 'uptodate': return '✓  Последняя версия';
      case 'error': return '⚠  Открыть GitHub';
      default: return this.native() ? '⬇  Проверить обновления' : '⬇  Обновить игру';
    }
  },
  message() {
    switch (this.state) {
      case 'available': return 'Вышла новая версия! Нажми, чтобы скачать. Прогресс сохранится.';
      case 'downloading': return 'Не закрывай игру, пока идёт скачивание.';
      case 'installing': return 'В окне Android нажми «Обновить». Игра перезапустится уже новой.';
      case 'permission': return 'Включи «Разрешить установку из этого источника» для $winAuto II и вернись в игру — установка продолжится.';
      case 'uptodate': return 'У тебя самая свежая версия.';
      case 'error': return 'Не получилось обновиться: ' + this.err + '. Нажми, чтобы скачать вручную с GitHub.';
      case 'browser': return 'Открыл GitHub: скачай SwinAuto2.apk и установи поверх.';
      case 'reload': return 'Перезагружаю игру...';
      default: return null;
    }
  },
};
window.onUpdateInfo = info => {
  if (info.error) { if (Updater.manual) Updater.fail(info.error); else Updater.state = 'idle'; return; }
  Updater.info = info;
  if (info.latest > info.current && info.url) {
    Updater.state = 'available';
    if (!Updater.manual) HUD.say(`Вышло обновление ${verName(info.latest)}! Пауза → «Скачать версию».`, '#ffd54a', 6);
  } else Updater.state = Updater.manual ? 'uptodate' : 'idle';
};
window.onUpdateProgress = p => { Updater.pct = p; };
window.onUpdateState = (st, msg) => { if (st === 'error') Updater.fail(msg); else Updater.state = st; };
setTimeout(() => Updater.check(false), 4000);

// номер сборки → версия: до 16 — 2.0.N, 17 — 2.1, дальше 2.1.N
function verName(n) { return n >= 22 ? (n === 22 ? '2.3' : '2.3.' + (n - 22)) : n >= 20 ? (n === 20 ? '2.2' : '2.2.' + (n - 20)) : n >= 17 ? (n === 17 ? '2.1' : '2.1.' + (n - 17)) : '2.0.' + n; }

function appVersion() {
  try { if (window.Android && window.Android.version) return 'Версия ' + window.Android.version(); } catch (e) { /* нет моста */ }
  return 'Веб-версия';
}
// бета-версия: показываем в паузе и в «Об игре»
const BETA = false;   // 2.2 — релиз

function drawOver(g) {
  const o = G.over, k = clamp((3.5 - o.t) * 2, 0, 1);
  g.fillStyle = o.type === 'busted' ? `rgba(20,40,120,${0.35 * k})` : `rgba(120,0,0,${0.35 * k})`; g.fillRect(0, 0, W, H);
  g.globalAlpha = k; g.textAlign = 'center';
  const s = clamp(W / 900, 0.6, 1.3);
  g.font = `${84 * s}px ${FONT}`;
  outlined(g, o.type === 'busted' ? 'ПОВЯЗАЛИ!' : 'ХРЮКНУЛСЯ!', W / 2, H * 0.45, o.type === 'busted' ? '#6bb8ff' : '#ff5050', '#000', 12);
  g.font = `${24 * s}px ${FONT}`;
  outlined(g, o.reason + (o.fine ? ` · −${fmtMoney(o.fine)}` : ''), W / 2, H * 0.45 + 50 * s, '#fff', '#000', 6);
  g.globalAlpha = 1;
}

function drawWin(g) {
  g.fillStyle = 'rgba(30,10,20,0.8)'; g.fillRect(0, 0, W, H);
  HUD.pigFace(g, W / 2, H * 0.22, 1.2);
  logo(g, W / 2, H * 0.42, 70);
  g.textAlign = 'center'; g.font = `${clamp(W / 28, 18, 34)}px ${FONT}`;
  outlined(g, TXT.win, W / 2, H * 0.56, '#ffd54a', '#000', 7);
  g.font = `20px ${FONT}`;
  outlined(g, TXT.winSub(fmtMoney(P.money)), W / 2, H * 0.63, '#fff', '#000', 5);
  outlined(g, (Touch.on ? 'Коснись' : 'Enter') + ' — продолжить хулиганить', W / 2, H * 0.72, '#ff8fc0', '#000', 5);
}

// ---------- Запуск ----------
Game.init();
R3D.init();
Account.start();
Sfx.init();   // в Android-приложении звук стартует сразу, в браузере — с первого касания
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { update(dt); draw(); }
  catch (e) { console.error(e); }
  for (const k in Pressed) delete Pressed[k];
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (document.fonts && document.fonts.load) document.fonts.load(`20px "Russo One"`).catch(() => {});

// Хуки для Android-обёртки (кнопка «Назад» и сворачивание приложения)
window.androidBack = () => {
  if (G.state === 'splash') { G.splashSkip = true; return true; }
  if (G.state === 'garage') { Garage.close(); return true; }
  if (G.state === 'shop') { Shop.close(); return true; }
  if (G.state === 'carshop') { CarShop.close(); return true; }
  if (G.state === 'clothes') { ClothesShop.close(); return true; }
  if (G.state === 'jail') return true;
  if (G.state === 'ringing') { Calls.answer('decline'); return true; }
  if (G.state === 'minigame') { HJ.close(false); return true; }
  if (G.state === 'title') { if (Title.menu !== 'main') { Title.go('main'); return true; } return false; }
  if (G.state === 'phone') { Phone.back(); return true; }
  if (G.state === 'pause' && G.pauseMenu !== 'main') { G.pauseMenu = 'main'; return true; }
  if (G.state === 'play') { G.state = 'pause'; G.pauseMenu = 'main'; return true; }
  if (G.state === 'pause' || G.state === 'map' || G.state === 'win') { G.state = 'play'; return true; }
  if (G.state === 'dialog') { G.dialog = null; G.state = 'play'; return true; }
  return false;
};
window.androidPause = () => { if (G.state === 'play') G.state = 'pause'; Save.save(); Sfx.pauseAll(); };
window.androidResume = () => Sfx.resumeAll();

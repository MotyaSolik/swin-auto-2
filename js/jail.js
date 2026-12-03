'use strict';
// ---------- Тюрьма «Свинарник» и автосалон «Хрю-Моторс» ----------

// Тюрьма: после ареста сидишь по 10 секунд за каждую звезду (радужные — тоже звёзды: до 80 с).
// Можно копать подкоп (каждое нажатие −0.25 с, но не больше половины срока) или выйти под залог.
const JAIL_LINES = [
  'Сокамерник Хряк храпит как трактор.',
  'На обед — баланда из желудей. Опять.',
  'Охранник рассказывает анекдот про колбасу. Никто не смеётся.',
  'Ты нацарапал на стене: «Здесь был Боров».',
  'Капитан Хряков проходит мимо и ехидно хрюкает.',
  'Сосед по камере предлагает обменять пятачок на сигарету.',
  'Тётя Ветчина передала пирожок. Внутри — напильник. Шутка.',
  'В тюремном дворе свинки играют в домино.',
];

const Jail = {
  t: 0, total: 0, dug: 0, stars: 0, lineT: 0, line: '',
  start(stars) {
    this.stars = clamp(stars || 1, 1, 8);
    this.total = this.t = this.stars * 10; this.dug = 0; this.lineT = 0;
    const pl = World.places.prison || World.places.police;
    const s = World.nearestTile(pl.x, pl.y, [TL.WALK]);
    P.x = s.x; P.y = s.y; P.vx = P.vy = 0; G.cam.x = P.x; G.cam.y = P.y;
    G.state = 'jail'; G.click = null;
    Sfx.jingle(false);
  },
  bail() { return 300 * this.stars; },
  buttons() {
    const s = clamp(Math.min(W / 900, H / 520), 0.6, 1.3), bw = 230 * s, bh = 58 * s, y = H * 0.72;
    return [
      { id: 'dig', x: W / 2 - bw - 10 * s, y, w: bw, h: bh, label: '⛏ Копать подкоп', sub: Touch.on ? 'жми часто' : 'жми Пробел' },
      { id: 'bail', x: W / 2 + 10 * s, y, w: bw, h: bh, label: `💰 Залог ${fmtMoney(this.bail())}`, sub: P.money >= this.bail() ? 'выйти сразу' : 'не хватает денег', off: P.money < this.bail() },
    ];
  },
  update(dt) {
    this.t -= dt;
    this.lineT -= dt;
    if (this.lineT <= 0) { this.lineT = 4; this.line = pick(JAIL_LINES); }
    let act = null;
    const c = G.click; G.click = null;
    if (c) { const b = this.buttons().find(q => c.x > q.x && c.x < q.x + q.w && c.y > q.y && c.y < q.y + q.h); if (b) act = b.id; }
    if (hit('Space', 'KeyQ')) act = 'dig';
    if (hit('KeyB')) act = 'bail';
    if (act === 'dig' && this.dug < this.total / 2) { this.dug += 0.25; this.t -= 0.25; Sfx.tone(rand(180, 260), 0.05, 'square', 0.03); }
    if (act === 'bail' && P.money >= this.bail()) { P.money -= this.bail(); Sfx.cash(); this.release('Вышел под залог. Адвокат Свинкин подмигнул.'); return; }
    if (this.t <= 0) this.release(this.dug > 0.5 ? 'Подкоп помог! Срок отсижен.' : 'Срок отсижен. Свобода пахнет жареным беконом!');
  },
  release(msg) {
    G.state = 'play';
    HUD.big('НА СВОБОДЕ', msg, '#7CFF6B', 3);
    Sfx.jingle(true); Save.save();
  },
  draw(g) {
    const s = clamp(Math.min(W / 900, H / 520), 0.6, 1.3);
    g.fillStyle = 'rgba(10,12,20,0.55)'; g.fillRect(0, 0, W, H);
    // решётка
    const n = Math.max(6, Math.round(W / 90)), step = W / n;
    for (let i = 0; i <= n; i++) {
      const x = i * step, gr = g.createLinearGradient(x - 9, 0, x + 9, 0);
      gr.addColorStop(0, '#2a2d34'); gr.addColorStop(0.5, '#8a8f99'); gr.addColorStop(1, '#2a2d34');
      g.fillStyle = gr; g.fillRect(x - 8, 0, 16, H);
    }
    g.fillStyle = '#3a3e46'; g.fillRect(0, H * 0.12, W, 14); g.fillRect(0, H * 0.9, W, 14);
    // табличка
    const pw = Math.min(W - 30, 560 * s), ph = H * 0.5, px = (W - pw) / 2, py = H * 0.16;
    g.fillStyle = 'rgba(12,10,16,0.9)'; rrect(g, px, py, pw, ph, 18 * s); g.fill();
    g.strokeStyle = '#ff5050'; g.lineWidth = 3; g.stroke();
    g.textAlign = 'center';
    g.font = `${Math.round(30 * s)}px ${FONT}`; outlined(g, 'ТЮРЬМА «СВИНАРНИК»', W / 2, py + 42 * s, '#ff6b5a', '#000', 6);
    g.font = `${Math.round(14 * s + 3)}px ${FONT}`; g.fillStyle = '#ffd54a';
    g.fillText(`Срок: ${this.stars} ${this.stars >= 6 ? '🌈' : '★'} × 10 с = ${this.total} с`, W / 2, py + 72 * s);
    const t = Math.max(0, Math.ceil(this.t));
    g.font = `${Math.round(64 * s)}px ${FONT}`;
    outlined(g, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, W / 2, py + ph * 0.6, '#ffffff', '#000', 8);
    const bw = pw - 60 * s, bx = px + 30 * s, by = py + ph * 0.7, k = clamp(1 - this.t / this.total, 0, 1);
    g.fillStyle = 'rgba(255,255,255,0.12)'; rrect(g, bx, by, bw, 12 * s, 6 * s); g.fill();
    g.fillStyle = '#7CFF6B'; rrect(g, bx, by, Math.max(12 * s, bw * k), 12 * s, 6 * s); g.fill();
    g.font = `${Math.round(13 * s + 2)}px ${FONT}`; g.fillStyle = '#ccc';
    g.fillText(this.line, W / 2, py + ph * 0.9);
    // кнопки
    for (const b of this.buttons()) {
      g.globalAlpha = b.off ? 0.5 : 1;
      g.fillStyle = b.id === 'bail' ? '#5a4210' : '#2a3a2a'; rrect(g, b.x, b.y, b.w, b.h, 12 * s); g.fill();
      g.strokeStyle = b.id === 'bail' ? '#ffd54a' : '#7CFF6B'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = '#fff'; g.font = `${Math.round(b.h * 0.3)}px ${FONT}`; g.fillText(b.label, b.x + b.w / 2, b.y + b.h * 0.46);
      g.fillStyle = '#ccc'; g.font = `${Math.round(b.h * 0.2)}px ${FONT}`; g.fillText(b.sub, b.x + b.w / 2, b.y + b.h * 0.8);
      g.globalAlpha = 1;
    }
    if (this.dug >= this.total / 2) { g.font = `${Math.round(13 * s + 2)}px ${FONT}`; outlined(g, 'Дальше копать некуда — упёрся в фундамент', W / 2, H * 0.72 - 10 * s, '#ffd54a', '#000', 4); }
  },
};

// ---------- Автосалон «Хрю-Моторс» ----------
const CARSHOP = [
  { m: 'compact', price: 2500 }, { m: 'sedan', price: 4000 }, { m: 'taxi', price: 4500 }, { m: 'pickup', price: 5000 },
  { m: 'van', price: 5500 }, { m: 'truck', price: 7000 }, { m: 'sausage', price: 8000 }, { m: 'gang', price: 14000 },
  { m: 'moto', price: 3000, note: 'Шустрый мотоцикл: проскочит в любую щель' }, { m: 'chopper', price: 4500, note: 'Чоппер для настоящих кабанов' },
  { m: 'boat', price: 9000, note: 'Ждёт тебя у Причала №5' },
  { m: 'sports', price: 18000 }, { m: 'police', price: 25000, note: 'Списанный патруль. Мигалка работает!' }, { m: 'heli', price: 45000, note: 'Летает! Пробел — вверх, C — вниз' },
];
const SHOP_COLORS = ['#d23c3c', '#2e6fd1', '#e8e8e8', '#26282c', '#f0c419', '#7d4ad1', '#e67e22', '#1fa37a', '#ff8fb1', '#00acc1'];

// ---------- Приложение «Хрю-Доставка»: машина из салона прямо в твой гараж (+$200) ----------
const DELIVERY_FEE = 200;
const Delivery = {
  items() {
    const g = G.garage, it = [];
    if (!g.owned) return [{ label: '🏠 Сначала купи гараж', sub: 'Метка «Д» на карте · ' + fmtMoney(Garage.PRICE), act() {} }];
    const full = g.cars.length >= Garage.SLOTS;
    it.push({ label: `🅿 Гараж: ${g.cars.length}/${Garage.SLOTS}`, sub: full ? 'Мест нет — забери машину из гаража' : `Доставка +${fmtMoney(DELIVERY_FEE)} к цене`, act() {} });
    for (const c of CARSHOP) {
      const price = c.price + DELIVERY_FEE, m = MODELS[c.m];
      it.push({ label: (c.m === 'heli' ? '🚁 ' : '🚗 ') + m.name, sub: fmtMoney(price) + (full ? ' · мест нет' : P.money < price ? ' · не хватает' : ''),
        act: () => this.order(c, price) });
    }
    return it;
  },
  order(c, price) {
    const g = G.garage;
    if (g.cars.length >= Garage.SLOTS) { HUD.toast('🅿 В гараже нет мест'); return; }
    if (P.money < price) { HUD.toast('💸 Не хватает ' + fmtMoney(price - P.money)); return; }
    P.money -= price; Sfx.cash();
    const color = c.m === 'taxi' || c.m === 'police' || c.m === 'sausage' ? new Car(c.m, 0, 0, 0).color : pick(SHOP_COLORS);
    g.cars.push({ model: c.m, color });
    Ach.set('garagefull', g.cars.length);
    HUD.toast(`🚚 ${MODELS[c.m].name} едет в твой гараж`);
    setTimeout(() => Phone.sms('Хрю-Доставка', `Твой «${MODELS[c.m].name}» стоит в гараже (метка «Д»). Спасибо, что выбрали «Хрю-Моторс»!`), 2500);
    Save.save();
  },
};

const CarShop = {
  sel: 0, col: 0, scroll: 0,
  place() { return World.places.carshop; },
  near() { const p = this.place(); return !!p && near(p, 80) && !P.car; },
  open() { G.state = 'carshop'; G.click = null; this.sel = 0; this.col = 0; Sfx.click(); },
  close() { G.state = 'play'; },
  item() { return CARSHOP[this.sel]; },
  color() { const it = this.item(); return it.m === 'taxi' || it.m === 'police' || it.m === 'sausage' ? new Car(it.m, 0, 0, 0).color : SHOP_COLORS[this.col]; },
  buy() {
    const it = this.item();
    if (P.money < it.price) { HUD.toast('Не хватает денег'); return; }
    P.money -= it.price; Sfx.cash();
    if (it.m === 'boat') {   // катер — к причалу
      const pr = World.places.pier, c = new Car('boat', pr.x + T * 1.2, pr.y, 0, this.color());
      G.cars.push(c); this.close(); Phone.waypoint = { x: pr.x, y: pr.y, name: 'Твой катер у Причала №5' };
      HUD.big('КАТЕР ТВОЙ!', 'Он ждёт у Причала №5 — метка в GPS', '#7fd4ff', 3); Save.save(); return;
    }
    const pl = this.place(), r = World.nearestTile(pl.x, pl.y, it.m === 'heli' ? [TL.LOT, TL.WALK, TL.ROAD] : [TL.ROAD]);
    for (const q of G.cars) if (d2(q.x, q.y, r.x, r.y) < 70 * 70) q.dead = true;
    const c = new Car(it.m, r.x, r.y, 0, this.color()); c.mine = true;
    G.cars.push(c); this.close(); Game.enterCar(c);
    HUD.big('НОВАЯ ТАЧКА!', `${c.m.name} — твоя. Поставь в гараж, чтобы не потерять.`, '#00e0ff', 3);
    Dodo.news(`В «Хрю-Моторс» купили ${c.m.name}. Продавец плакал от счастья.`);
    Save.save();
  },
  layout() {
    const s = clamp(Math.min(W / 1000, H / 560), 0.55, 1.3), pad = 16 * s;
    const lw = Math.min(W * 0.42, 380 * s), top = 64 * s, rh = clamp((H - top - pad) / CARSHOP.length, 26, 46 * s);
    const rows = CARSHOP.map((it, i) => ({ i, x: pad, y: top + i * rh, w: lw, h: rh - 4 }));
    const rx = pad * 2 + lw, rw = W - rx - pad;
    const btn = { buy: { x: rx + rw * 0.52, y: H - pad - 54 * s, w: rw * 0.46, h: 50 * s }, col: { x: rx, y: H - pad - 54 * s, w: rw * 0.24, h: 50 * s }, back: { x: rx + rw * 0.26, y: H - pad - 54 * s, w: rw * 0.24, h: 50 * s } };
    return { s, pad, rows, rx, rw, top, btn };
  },
  update() {
    if (hit('Escape', 'Backspace')) { this.close(); return; }
    const L = this.layout(), c = G.click; G.click = null;
    const inR = r => c && c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h;
    if (c) {
      const r = L.rows.find(inR); if (r) { this.sel = r.i; Sfx.click(); return; }
      if (inR(L.btn.buy)) { this.buy(); return; }
      if (inR(L.btn.col)) { this.col = (this.col + 1) % SHOP_COLORS.length; Sfx.click(); return; }
      if (inR(L.btn.back)) { this.close(); return; }
    }
    if (hit('ArrowDown', 'KeyS')) this.sel = (this.sel + 1) % CARSHOP.length;
    if (hit('ArrowUp', 'KeyW')) this.sel = (this.sel - 1 + CARSHOP.length) % CARSHOP.length;
    if (hit('ArrowRight', 'KeyD', 'KeyC')) this.col = (this.col + 1) % SHOP_COLORS.length;
    if (hit('Enter', 'NumpadEnter')) this.buy();
  },
  draw(g) {
    const L = this.layout(), s = L.s, it = this.item(), m = MODELS[it.m];
    // фон закрывает всё, кроме окна витрины (3D-машина рисуется под этим слоем)
    const sh = H - L.top - 150 * s, sy0 = L.top - 10 * s;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#04141e'); bg.addColorStop(1, '#0a0818');
    g.fillStyle = bg; g.beginPath(); g.rect(0, 0, W, H);
    if (sh > 60) { g.moveTo(L.rx, sy0); g.lineTo(L.rx, sy0 + sh); g.lineTo(L.rx + L.rw, sy0 + sh); g.lineTo(L.rx + L.rw, sy0); g.closePath(); }
    g.fill('evenodd');
    if (sh > 60) { g.strokeStyle = 'rgba(0,224,255,0.5)'; g.lineWidth = 2; rrect(g, L.rx, sy0, L.rw, sh, 12); g.stroke(); }
    g.textAlign = 'left'; g.font = `${Math.round(28 * s)}px ${FONT}`;
    outlined(g, 'АВТОСАЛОН «ХРЮ-МОТОРС»', L.pad, 42 * s, '#00e0ff', '#000', 6);
    g.textAlign = 'right'; g.font = `${Math.round(20 * s)}px ${FONT}`; outlined(g, fmtMoney(P.money), W - L.pad, 40 * s, '#7CFF6B', '#000', 5);
    // список
    for (const r of L.rows) {
      const c = CARSHOP[r.i], sel = r.i === this.sel, afford = P.money >= c.price;
      g.fillStyle = sel ? 'rgba(0,224,255,0.28)' : 'rgba(255,255,255,0.07)'; rrect(g, r.x, r.y, r.w, r.h, 8); g.fill();
      if (sel) { g.strokeStyle = '#00e0ff'; g.lineWidth = 2; g.stroke(); }
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `${Math.round(r.h * 0.42)}px ${FONT}`; g.fillStyle = '#fff';
      g.fillText((c.m === 'heli' ? '🚁 ' : '🚗 ') + MODELS[c.m].name, r.x + 10, r.y + r.h / 2 + 1);
      g.textAlign = 'right'; g.fillStyle = afford ? '#7CFF6B' : '#ff8a8a'; g.fillText(fmtMoney(c.price), r.x + r.w - 10, r.y + r.h / 2 + 1);
      g.textBaseline = 'alphabetic';
    }
    // витрина: машина крутится в 3D
    if (sh > 60) R3D.showcase(it.m, this.color(), L.rx, sy0, L.rw, sh);
    // характеристики
    let y = L.top + sh + 4 * s;
    g.textAlign = 'left'; g.font = `${Math.round(20 * s)}px ${FONT}`; outlined(g, m.name, L.rx, y + 14 * s, '#fff', '#000', 4);
    if (it.note) { g.font = `${Math.round(12 * s + 2)}px ${FONT}`; g.fillStyle = '#ffd54a'; g.fillText(it.note, L.rx + g.measureText(m.name).width * 1.4 + 20, y + 14 * s); }
    const bar = (label, k, yy) => {
      g.font = `${Math.round(11 * s + 2)}px ${FONT}`; g.fillStyle = '#9fe8ef'; g.fillText(label, L.rx, yy + 9 * s);
      const bx = L.rx + 90 * s, bw = L.rw - 90 * s;
      g.fillStyle = 'rgba(255,255,255,0.12)'; rrect(g, bx, yy, bw, 10 * s, 5 * s); g.fill();
      g.fillStyle = '#00e0ff'; rrect(g, bx, yy, Math.max(10 * s, bw * clamp(k, 0, 1)), 10 * s, 5 * s); g.fill();
    };
    bar('Скорость', m.max / 620, y + 26 * s); bar('Разгон', m.acc / 580, y + 44 * s); bar('Прочность', m.hp / 230, y + 62 * s);
    // кнопки
    const B = (r, label, col, off) => { g.globalAlpha = off ? 0.5 : 1; g.fillStyle = col; rrect(g, r.x, r.y, r.w, r.h, 10 * s); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(r.h * 0.34)}px ${FONT}`; g.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1); g.textBaseline = 'alphabetic'; g.globalAlpha = 1; };
    B(L.btn.col, '🎨 Цвет', '#2a4a66', it.m === 'taxi' || it.m === 'police' || it.m === 'sausage');
    B(L.btn.back, '‹ Уйти', '#3a2a40');
    B(L.btn.buy, `Купить ${fmtMoney(it.price)}`, P.money >= it.price ? '#1f8a5a' : '#5a2a2a', P.money < it.price);
  },
};

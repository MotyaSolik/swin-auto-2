'use strict';
// ---------- Контент версии 2.1: бизнесы, одежда, погода, задания Ксюши, онлайн-режимы, обучение ----------

// ====================== 💼 Бизнесы ======================
const BIZ = [
  { id: 'shawarma', place: 'pizza', name: 'Шаурмичная «Свинья в лаваше»', price: 8000, pay: 400 },
  { id: 'wash', place: 'wash', name: 'Автомойка «Чистый Пятачок»', price: 12000, pay: 600 },
  { id: 'club', place: 'club', name: 'Клуб «Свиная Отбивная»', price: 25000, pay: 1300 },
];
const Biz = {
  PERIOD: 180,   // доход раз в 3 минуты
  data() { G.biz = G.biz || { own: {}, t: 0, raidT: 480, robbed: {} }; G.biz.robbed = G.biz.robbed || {}; return G.biz; },
  owned() { const d = this.data(); return BIZ.filter(b => d.own[b.id]); },
  income() { return this.owned().reduce((a, b) => a + b.pay, 0); },
  buy(b) {
    const d = this.data();
    if (d.own[b.id]) return;
    if (P.money < b.price) { HUD.toast('💸 Не хватает ' + fmtMoney(b.price - P.money)); return; }
    P.money -= b.price; d.own[b.id] = true; Sfx.cash();
    HUD.big('БИЗНЕС ТВОЙ!', `${b.name}: +${fmtMoney(b.pay)} каждые 3 минуты`, '#ffd54a', 3.5);
    Dodo.news(`Новый владелец у «${b.name.replace(/^.*«|».*$/g, '')}». Колбасный Король недоволен.`);
    Save.save();
  },
  tick(dt) {
    const d = this.data(), own = this.owned();
    if (!own.length) return;
    d.t += dt;
    if (d.t >= this.PERIOD) {
      d.t = 0;
      let sum = 0, lost = [];
      for (const b of own) { if (d.robbed[b.id]) { lost.push(b.name); delete d.robbed[b.id]; } else sum += b.pay; }
      if (sum) { P.money += sum; Sfx.cash(); HUD.toast(`💼 Доход с бизнесов: +${fmtMoney(sum)}`); }
      if (lost.length) Phone.sms('Бухгалтер Копейкин', `Банда Короля обобрала: ${lost.join(', ')}. В этот раз без дохода.`);
      Save.save();
    }
    // наезд банды Короля
    d.raidT -= dt;
    if (d.raidT <= 0 && !Missions.cur && G.state === 'play' && !G.over) { d.raidT = rand(420, 720); this.raid(pick(own)); }
  },
  raid(b) {
    const pl = World.places[b.place]; if (!pl) return;
    Phone.sms('Бухгалтер Копейкин', `🚨 Банда Колбасного Короля наехала на «${b.name}»! Приезжай и разгони их!`);
    Missions.start({
      title: 'Наезд на бизнес', side: 'raid', reward: b.pay * 2, time: 160,
      start(m) {
        m.data.th = [];
        for (let k = 0; k < 3; k++) {
          const s = World.nearestTile(pl.x + rand(-60, 60), pl.y + rand(-60, 60), [TL.WALK, TL.LOT]);
          const p = spawnPed(s.x, s.y); if (!p) continue;
          p.shirt = '#2f6b2f'; p.hat = '#111'; p.mission = true; p.maxHp = p.hp = 120; p.thug = true;
          m.data.th.push(p);
        }
      },
      steps: [{
        text: m => `Разгони банду у «${b.name}»: ${m.data.th.filter(p => p.dead || p.state === 'down').length}/${m.data.th.length}`,
        target: m => (near(pl, 220) ? m.data.th.find(p => !p.dead && p.state !== 'down') : null) || pl,
        check: m => {
          for (const p of m.data.th) if (!p.dead && p.state !== 'down' && near(p, 260) && !P.car) p.angry = 30;   // бандиты лезут в драку
          return m.data.th.every(p => p.dead || p.state === 'down' || p.ko);
        },
      }],
      failIf: () => null,
      cleanup(m) { for (const p of m.data.th) p.mission = false; if (!m.data.th.every(p => p.dead || p.state === 'down' || p.ko)) Biz.data().robbed[b.id] = true; },
      done() { HUD.say('Бухгалтер Копейкин: «Отбились! Бизнес работает дальше.»', '#ffd54a', 3); },
    });
  },
  items() {
    const d = this.data(), it = [{ label: `💰 Доход: ${fmtMoney(this.income())} / 3 мин`, sub: this.owned().length ? `Следующая выплата через ${Math.max(0, Math.ceil(this.PERIOD - d.t))} с` : 'Купи бизнес — он будет приносить деньги', act() {} }];
    for (const b of BIZ) {
      const own = d.own[b.id];
      it.push({ label: (own ? '✅ ' : '💼 ') + b.name, sub: own ? `Твой · +${fmtMoney(b.pay)} / 3 мин${d.robbed[b.id] ? ' · ограблен!' : ''}` : `${fmtMoney(b.price)} · +${fmtMoney(b.pay)} / 3 мин`,
        act: () => { if (own) { const pl = World.places[b.place]; if (pl) { Phone.waypoint = { x: pl.x, y: pl.y, name: b.name }; HUD.toast('🧭 Метка: ' + b.name); } } else this.buy(b); } });
    }
    return it;
  },
};

// ====================== 👕 Одежда «Хрю-Шик» ======================
const CLOTHES = [
  { id: 'hat:gold', kind: 'hat', v: 'gold', name: 'Золотой цилиндр', price: 0 },
  { id: 'hat:cap', kind: 'hat', v: 'cap', name: 'Кепка задом наперёд', price: 300 },
  { id: 'hat:cowboy', kind: 'hat', v: 'cowboy', name: 'Ковбойская шляпа', price: 900 },
  { id: 'hat:bow', kind: 'hat', v: 'bow', name: 'Бантик (как у Ксюши)', price: 700 },
  { id: 'hat:crown', kind: 'hat', v: 'crown', name: 'Корона Короля', price: 6000 },
  { id: 'hat:santa', kind: 'hat', v: 'santa', name: 'Новогодний колпак 🎄', price: 0 },
  { id: 'hat:none', kind: 'hat', v: 'none', name: 'Без шапки', price: 0 },
  { id: 'gl:shades', kind: 'glasses', v: 'shades', name: 'Тёмные очки', price: 0 },
  { id: 'gl:hearts', kind: 'glasses', v: 'hearts', name: 'Очки-сердечки', price: 500 },
  { id: 'gl:none', kind: 'glasses', v: 'none', name: 'Без очков', price: 0 },
  { id: 'sh:#1b1b1b', kind: 'shirt', v: '#1b1b1b', name: 'Чёрная куртка', price: 0 },
  { id: 'sh:#c0392b', kind: 'shirt', v: '#c0392b', name: 'Красная куртка', price: 400 },
  { id: 'sh:#2e6fd1', kind: 'shirt', v: '#2e6fd1', name: 'Синяя толстовка', price: 400 },
  { id: 'sh:#f0c419', kind: 'shirt', v: '#f0c419', name: 'Жёлтая гавайка', price: 600 },
  { id: 'sh:#ff8fc0', kind: 'shirt', v: '#ff8fc0', name: 'Розовый пиджак', price: 800 },
  { id: 'sh:#ffffff', kind: 'shirt', v: '#ffffff', name: 'Белый костюм босса', price: 3000 },
];
const Look = {
  get() { const l = G.look || (G.look = { hat: 'gold', glasses: 'shades', shirt: '#1b1b1b', owned: {} }); l.owned = l.owned || {}; return l; },
  key(l = this.get()) { return `${l.hat}|${l.glasses}|${l.shirt}`; },
  parse(s) { const [hat, glasses, shirt] = String(s || '').split('|'); return hat ? { hat, glasses, shirt } : null; },
};
const ClothesShop = {
  sel: 0,
  place() { return World.places.clothes; },
  near() { const p = this.place(); return !!p && near(p, 80) && !P.car; },
  open() { G.state = 'clothes'; G.click = null; this.sel = 0; Sfx.click(); },
  close() { G.state = 'play'; Save.save(); },
  have(c) { return c.price === 0 || Look.get().owned[c.id]; },
  wearing(c) { const l = Look.get(); return (c.kind === 'hat' && l.hat === c.v) || (c.kind === 'glasses' && l.glasses === c.v) || (c.kind === 'shirt' && l.shirt === c.v); },
  pick(c) {
    const l = Look.get();
    if (!this.have(c)) { if (P.money < c.price) { HUD.toast('💸 Не хватает ' + fmtMoney(c.price - P.money)); return; } P.money -= c.price; l.owned[c.id] = true; Sfx.cash(); }
    l[c.kind] = c.v; Sfx.click();
    if (Net.me) Net.sendState(true);
  },
  layout() {
    const s = clamp(Math.min(W / 1000, H / 560), 0.55, 1.3), pad = 16 * s, lw = Math.min(W * 0.46, 400 * s), top = 60 * s;
    const rh = clamp((H - top - pad - 50 * s) / CLOTHES.length, 20, 40 * s);
    return { s, pad, lw, top, rh, rows: CLOTHES.map((c, i) => ({ i, x: pad, y: top + i * rh, w: lw, h: rh - 3 })), back: { x: pad, y: H - pad - 40 * s, w: lw, h: 38 * s } };
  },
  update() {
    if (hit('Escape', 'Backspace')) { this.close(); return; }
    const L = this.layout(), c = G.click; G.click = null;
    const inR = r => c && c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h;
    if (c) { const r = L.rows.find(inR); if (r) { this.sel = r.i; this.pick(CLOTHES[r.i]); return; } if (inR(L.back)) { this.close(); return; } }
    if (hit('ArrowDown', 'KeyS')) this.sel = (this.sel + 1) % CLOTHES.length;
    if (hit('ArrowUp', 'KeyW')) this.sel = (this.sel - 1 + CLOTHES.length) % CLOTHES.length;
    if (hit('Enter', 'NumpadEnter')) this.pick(CLOTHES[this.sel]);
  },
  draw(g) {
    const L = this.layout(), s = L.s, rx = L.pad * 2 + L.lw, rw = W - rx - L.pad, sy = L.top, sh = H - L.top - L.pad;
    g.fillStyle = '#140a18'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(rx, sy); g.lineTo(rx, sy + sh); g.lineTo(rx + rw, sy + sh); g.lineTo(rx + rw, sy); g.closePath(); g.fill('evenodd');
    g.strokeStyle = 'rgba(255,143,192,0.5)'; g.lineWidth = 2; rrect(g, rx, sy, rw, sh, 12); g.stroke();
    g.textAlign = 'left'; g.font = `${Math.round(26 * s)}px ${FONT}`; outlined(g, 'БУТИК «ХРЮ-ШИК»', L.pad, 40 * s, '#ff8fc0', '#000', 6);
    g.textAlign = 'right'; g.font = `${Math.round(20 * s)}px ${FONT}`; outlined(g, fmtMoney(P.money), W - L.pad, 40 * s, '#7CFF6B', '#000', 5);
    const icon = { hat: '🎩', glasses: '🕶', shirt: '👕' };
    for (const r of L.rows) {
      const c = CLOTHES[r.i], on = this.wearing(c), sel = r.i === this.sel && !Touch.on;
      g.fillStyle = on ? 'rgba(255,143,192,0.3)' : 'rgba(255,255,255,0.07)'; rrect(g, r.x, r.y, r.w, r.h, 7); g.fill();
      if (sel || on) { g.strokeStyle = on ? '#ff8fc0' : '#fff'; g.lineWidth = 1.5; g.stroke(); }
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `${Math.round(r.h * 0.46)}px ${FONT}`; g.fillStyle = '#fff';
      g.fillText(icon[c.kind] + ' ' + c.name, r.x + 8, r.y + r.h / 2 + 1);
      g.textAlign = 'right'; g.fillStyle = on ? '#ff8fc0' : this.have(c) ? '#9fe8ef' : P.money >= c.price ? '#7CFF6B' : '#ff8a8a';
      g.fillText(on ? 'надето' : this.have(c) ? 'твоё' : fmtMoney(c.price), r.x + r.w - 8, r.y + r.h / 2 + 1);
      g.textBaseline = 'alphabetic';
    }
    g.fillStyle = '#3a2a40'; rrect(g, L.back.x, L.back.y, L.back.w, L.back.h, 10); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(L.back.h * 0.42)}px ${FONT}`; g.fillText('‹ Готово', L.back.x + L.back.w / 2, L.back.y + L.back.h / 2); g.textBaseline = 'alphabetic';
    R3D.hero(rx + 2, sy + 2, rw - 4, sh - 4);
  },
};

// ====================== 🌧 Погода ======================
// Как и время суток, погода общая для всех: считается по часам сервера, меняется раз в 6 минут.
const Weather = {
  SLOT: 360, kind: 'clear', rain: 0, fog: 0, shift: 0, flashT: 0, thunderT: 0,
  pick(n) { const h = hash2(n, 77); if (typeof NY !== 'undefined' && NY.on()) return h < 0.4 ? 'clear' : h < 0.88 ? 'snow' : 'fog';   // зимой вместо дождя — снег
    return h < 0.55 ? 'clear' : h < 0.75 ? 'rain' : h < 0.85 ? 'storm' : 'fog'; },
  update(dt) {
    const now = (Date.now() + (Net.tOff || 0)) / 1000, n = Math.floor(now / this.SLOT) + this.shift;
    this.kind = this.pick(n);
    const tr = clamp((now % this.SLOT) / 25, 0, 1);   // 25 с плавного перехода от прошлой погоды
    const prev = this.pick(n - 1);
    const rainOf = k => (k === 'rain' ? 0.75 : k === 'storm' ? 1 : 0), fogOf = k => (k === 'fog' ? 1 : k === 'storm' ? 0.35 : 0);
    this.rain = lerp(rainOf(prev), rainOf(this.kind), tr);
    const snowOf = k => (k === 'snow' ? 1 : 0); this.snow = lerp(snowOf(prev), snowOf(this.kind), tr);
    this.fog = lerp(fogOf(prev), fogOf(this.kind), tr);
    World.grip = 1 - this.rain * 0.25 - this.snow * 0.2;   // мокрый асфальт, снег — скользко
    // гроза: вспышки и гром
    if (this.kind === 'storm' && G.state !== 'title') {
      this.thunderT -= dt;
      if (this.thunderT <= 0) { this.thunderT = rand(8, 20); this.flashT = 0.35; setTimeout(() => { if (Sfx.ctx) { Sfx.noise(1.4, 0.35, 120); Sfx.tone(55, 1.2, 'sawtooth', 0.05, 30); } }, rand(300, 1500)); }
    }
    this.flashT = Math.max(0, this.flashT - dt);
  },
  icon() { return { clear: '', rain: '🌧', storm: '⛈', fog: '🌫', snow: '❄' }[this.kind]; },
  name() { return { clear: 'Ясно', rain: 'Дождь', storm: 'Гроза', fog: 'Туман', snow: 'Снег' }[this.kind]; },
};

// ====================== 💅 Задания Ксюши ======================
const MaximJobs = {
  defs() {
    const mx = () => Maxim.p;
    const pickup = (label) => ({ text: () => (P.car ? label : 'Нужна машина — Ксюша пешком не ходит'), target: () => mx(),
      check: () => !!(P.car && mx() && inCarNear(mx(), 90, 70)), done() { const p = mx(); if (p) { p.dead = true; Maxim.p = null; Maxim.spawnT = 90; } Sfx.door(); HUD.say('Ксюша: «Ой, какой салон! Только не гони, у меня укладка.»', '#ff8fc0', 3); } });
    return [
      { title: 'Салон красоты', reward: 800, brief: 'Красавчик, выручай! У меня запись в бутик «Хрю-Шик», а такси опять не едет.\nПодбери меня на машине и отвези. Только аккуратно — у меня укладка!',
        steps: [pickup('Подбери Ксюшу (подъедь и остановись)'),
          { text: 'Отвези Ксюшу в бутик «Хрю-Шик»', target: () => World.places.clothes, check: () => inCarNear(World.places.clothes, 90, 120) }],
        done() { HUD.say('Ксюша: «Спасибо, ты лучший! Загляни сюда сам — тебе пойдёт розовый.»', '#ff8fc0', 4); } },
      { title: 'Украденный бантик', reward: 1200, brief: 'Катастрофа! Какой-то кабан из банды Короля стащил мой любимый бантик!\nДогони его, верни бантик, и я сделаю тебе скидку на всё в «Хрю-Шик»... шучу. Но заплачу!',
        start(m) {
          const o = playerPos(), r = World.randomRoadPoint(o.x, o.y, 600, 1100), s = World.nearestTile(r.x, r.y, [TL.WALK]);
          const p = spawnPed(s.x, s.y); if (p) { p.shirt = '#2f6b2f'; p.hat = '#111'; p.mission = true; p.state = 'flee'; p.flee = 99; p.fx = 1; p.fy = 0; }
          m.data.thief = p;
        },
        steps: [{ text: 'Догони вора и отбери бантик', target: m => m.data.thief, check: m => !m.data.thief || m.data.thief.state === 'down' || m.data.thief.dead,
          done(m) { if (m.data.thief) m.data.thief.mission = false; HUD.say('Бантик у тебя! Розовый, с блёстками.', '#ff8fc0', 2.5); } },
        { text: 'Верни бантик Ксюше (у Игротеки)', target: () => Maxim.p || Maxim.home(), check: () => near(Maxim.p || Maxim.home(), 80) }],
        done() { HUD.say('Ксюша: «Мой бантик! Ты настоящий герой 💖»', '#ff8fc0', 4); } },
      { title: 'Показ мод', reward: 2000, time: 160, brief: 'Сегодня мой показ в клубе «Свиная Отбивная»! Но за мной охотятся папарацци — они уже настучали в ППС.\nОтвези меня в клуб, пока не начался показ. Быстрее, быстрее!',
        steps: [pickup('Подбери Ксюшу — показ скоро!'),
          { text: 'Довези Ксюшу до клуба «Свиная Отбивная»', target: () => World.places.club, start() { Police.crime(0, 2); HUD.say('Папарацци настучали в ППС!', '#ff6b6b', 2.5); },
            check: () => inCarNear(World.places.club, 90, 140) }],
        done() { HUD.say('Ксюша: «Я звезда подиума! А ты — звезда дорог.»', '#ff8fc0', 4); Dodo.news('Показ мод Ксюши в клубе «Свиная Отбивная» прошёл на ура. Папарацци остались ни с чем.'); } },
    ];
  },
  next() { const i = G.stats.maximJob || 0; return this.defs()[i] || null; },
  offer() {
    const d = this.next();
    if (!d) { Maxim.p && Maxim.p.sayIt('Ты уже столько для меня сделал, красавчик 💅'); return; }
    Game.dialog('Ксюша', `Задание «${d.title}»`, d.brief, `Награда: ${fmtMoney(d.reward)}`, () => {
      const def = Object.assign({}, d, { side: 'maxim', done: () => { G.stats.maximJob = (G.stats.maximJob || 0) + 1; d.done && d.done(); } });
      Missions.start(def);
    });
  },
};

// ====================== 🏁 Онлайн-режимы в «Общем мире»: гонка для всех и «Копы и бандиты» ======================
const OnlineFun = {
  race: null, cnb: null, results: [],
  now() { return Date.now() + (Net.tOff || 0); },
  broadcast(k, data) { for (const id in Net.players) Net.sendEvent(id, k, data); },
  // гонка: старт через 25 с, точки — по перекрёсткам рядом с тем, кто её начал
  startRace() {
    if (!Net.room) return;
    const o = playerPos(), cps = raceRoute(o.x, o.y, 8).map(p => [Math.round(p.x), Math.round(p.y)]);
    const e = { cps, t0: this.now() + 25000, host: Net.name };
    this.broadcast('race', e); this.onEvent(Object.assign({ k: 'race', n: Net.name }, e));
  },
  startCnB() {
    if (!Net.room) return;
    const ids = Object.keys(Net.players).concat(['me']), b = pick(ids);
    const e = { b: b === 'me' ? Net.id : b, bn: b === 'me' ? Net.name : Net.players[b].n, t0: this.now(), dur: 180 };
    this.broadcast('cnb', e); this.onEvent(Object.assign({ k: 'cnb', n: Net.name }, e));
  },
  onEvent(e) {
    if (e.k === 'race') {
      if (Missions.cur) Missions.fail('Началась онлайн-гонка');
      const cps = (e.cps || []).map(([x, y]) => ({ x, y })); if (!cps.length) return;
      this.results = []; this.race = { t0: e.t0 };
      HUD.big('🏁 ГОНКА ДЛЯ ВСЕХ', `${e.host || e.n} зовёт на гонку! Старт через ${Math.round((e.t0 - this.now()) / 1000)} с`, '#3fc8ff', 3);
      Missions.start({ title: 'Онлайн-гонка', side: 'race', reward: 0, start(m) { m.data.cps = cps; m.data.ci = 0; },
        steps: [
          { text: () => `${P.car ? 'Езжай на старт' : 'Найди машину и езжай на старт'} · старт через ${Math.max(0, Math.ceil((OnlineFun.race.t0 - OnlineFun.now()) / 1000))} с`, target: m => m.data.cps[0], check: () => OnlineFun.now() >= OnlineFun.race.t0,
            done() { OnlineFun.race.start = performance.now(); HUD.big('СТАРТ!', 'Кто первый — тот и Боров!', '#3fc8ff', 2); Sfx.jingle(true); } },
          { text: m => `Чекпоинт ${m.data.ci + 1} / ${m.data.cps.length}`, cp: true, target: m => m.data.cps[m.data.ci], next: m => m.data.cps[m.data.ci + 1], check: m => raceCheck(m) },
        ],
        done() { const sec = (performance.now() - OnlineFun.race.start) / 1000; OnlineFun.finish(Net.name, sec); OnlineFun.broadcast('racefin', { s: +sec.toFixed(2) }); } });
    } else if (e.k === 'racefin') {
      this.finish(e.n, Number(e.s) || 0);
    } else if (e.k === 'cnb') {
      const me = e.b === Net.id;
      this.cnb = { b: e.b, bn: e.bn, end: e.t0 + (e.dur || 180) * 1000, me };
      if (me) { Police.crime(0, 3); HUD.big('🚓 ТЫ — БАНДИТ!', `Продержись 3 минуты. Тебя ловят все!`, '#ff5050', 3.5); }
      else { Phone.waypoint = { x: 0, y: 0, name: e.bn, net: e.b }; HUD.big('🚓 ТЫ — КОП!', `Поймай ${e.bn}: ударь или сбей!`, '#5b8cff', 3.5); }
    } else if (e.k === 'cnbend') {
      this.endCnB(e.w, e.by);
    }
  },
  finish(name, sec) {
    this.results.push({ n: name, s: sec }); this.results.sort((a, b) => a.s - b.s);
    const place = this.results.findIndex(r => r.n === name) + 1;
    HUD.say(`🏁 ${name} финишировал: ${sec.toFixed(1)} с · ${place}-е место`, place === 1 ? '#ffd54a' : '#3fc8ff', 4);
    if (name === Net.name && place === 1) { P.money += 1000; Sfx.cash(); HUD.toast('🏆 Первое место! +$1 000'); }
  },
  // пойман ли бандит: его ударили, подстрелили или сбили во время режима
  onHit(e) {
    const c = this.cnb;
    if (!c || !c.me || c.done) return;
    c.done = true;
    const msg = { w: 'cops', by: e.n || 'Коп' };
    this.broadcast('cnbend', msg); this.endCnB(msg.w, msg.by);
  },
  endCnB(w, by) {
    const c = this.cnb; if (!c) return;
    this.cnb = null;
    if (Phone.waypoint && Phone.waypoint.net === c.b) Phone.waypoint = null;
    const meWin = (w === 'bandit') === c.me;
    HUD.big(w === 'bandit' ? 'БАНДИТ УШЁЛ!' : 'БАНДИТ ПОЙМАН!', w === 'bandit' ? `${c.bn} продержался 3 минуты` : `${by} поймал ${c.bn}`, meWin ? '#7CFF6B' : '#ff8a8a', 3.5);
    if (c.me) Police.clearWanted();
    if (meWin) { P.money += 1000; Sfx.cash(); }
  },
  tick() {
    const c = this.cnb;
    if (c && c.me && !c.done && this.now() > c.end) { c.done = true; this.broadcast('cnbend', { w: 'bandit' }); this.endCnB('bandit'); }
  },
  items() {
    if (!Net.room) return [];
    return [
      { label: '🏁 Гонка для всех', sub: 'Старт через 25 с, кто первый — +$1 000', color: '#1f5a7a', act: () => { this.startRace(); Phone.close(); } },
      { label: '🚓 Копы и бандиты', sub: 'Случайный игрок — бандит, остальные ловят 3 минуты', color: '#5a1f2a', act: () => { this.startCnB(); Phone.close(); } },
    ];
  },
};

// ====================== 📖 Обучение для новичков ======================
const Tutorial = {
  on: false, i: 0, t: 0, x0: 0, y0: 0,
  STEPS: [
    { text: () => (Touch.on ? 'Двигайся: джойстик слева' : 'Двигайся: W A S D'), check: T => Math.hypot(P.x - T.x0, P.y - T.y0) > 90 },
    { text: () => (Touch.on ? 'Подойди к машине и нажми СЕСТЬ' : 'Подойди к машине и нажми E'), check: () => !!P.car },
    { text: () => (Touch.on ? 'Жми ГАЗ справа, руль — слева' : 'Газ — W, руль — A и D, ручник — Пробел'), check: () => P.car && P.car.speed > 160 },
    { text: () => (Touch.on ? 'Кнопка КАМ меняет камеру, 📻 — радио' : 'V — камера, G — радио'), check: T => T.t > 6 },
    { text: () => (Touch.on ? 'Открой телефон: кнопка 📱' : 'Открой телефон: клавиша T'), check: () => G.state === 'phone' },
    { text: () => 'Езжай к розовой метке «В» — тётя Ветчина даст первое задание', check: () => !!Missions.cur || Missions.storyIdx > 0 },
  ],
  start() { try { if (localStorage.getItem('swinauto2.tut') === 'done') return; } catch (e) { /* без хранилища */ } this.on = true; this.i = 0; this.t = 0; this.x0 = P.x; this.y0 = P.y; },
  stop() { this.on = false; try { localStorage.setItem('swinauto2.tut', 'done'); } catch (e) { /* без хранилища */ } },
  rect() { const x = Math.min(160, W * 0.18), w = Math.max(260, W * 0.62 - x), h = 54, y = 40; return { x, y, w, h, skip: { x: x + w - 92, y: y + 8, w: 84, h: 38 } }; },
  tick(dt) {
    if (!this.on) return;
    this.t += dt;
    const s = this.STEPS[this.i];
    if (s && s.check(this)) { this.i++; this.t = 0; Sfx.tone(880, 0.08, 'sine', 0.05); Sfx.tone(1320, 0.1, 'sine', 0.05, null, 0.08); }
    if (this.i >= this.STEPS.length) { this.stop(); HUD.big('ГОТОВО!', 'Дальше сам. Удачи в Порт-Окороке!', '#7CFF6B', 2.5); }
  },
  click(c) {
    if (!this.on || !c) return false;
    const r = this.rect().skip;
    if (c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h) { this.stop(); return true; }
    return false;
  },
  draw(g) {
    if (!this.on || G.state !== 'play') return;
    const s = this.STEPS[this.i]; if (!s) return;
    const R = this.rect(), p = 0.5 + 0.5 * Math.sin(G.time * 4);
    g.fillStyle = 'rgba(12,8,20,0.86)'; rrect(g, R.x, R.y, R.w, R.h, 14); g.fill();
    g.strokeStyle = `rgba(255,213,74,${0.5 + p * 0.5})`; g.lineWidth = 2.5; g.stroke();
    g.textAlign = 'left'; g.font = `11px ${FONT}`; g.fillStyle = '#ffd54a'; g.fillText(`ОБУЧЕНИЕ ${this.i + 1}/${this.STEPS.length}`, R.x + 14, R.y + 17);
    g.font = `15px ${FONT}`; g.fillStyle = '#fff';
    let t = s.text(); while (g.measureText(t).width > R.w - 120 && t.length > 10) t = t.slice(0, -2);
    g.fillText(t, R.x + 14, R.y + 40);
    g.fillStyle = 'rgba(255,255,255,0.12)'; rrect(g, R.skip.x, R.skip.y, R.skip.w, R.skip.h, 10); g.fill();
    g.fillStyle = '#ddd'; g.textAlign = 'center'; g.font = `12px ${FONT}`; g.fillText('Пропустить', R.skip.x + R.skip.w / 2, R.skip.y + 24);
  },
};

'use strict';
// ---------- Миссии и подработки ----------
const GOAL_MONEY = 75000;
const near = (p, r) => { const o = playerPos(); return !!p && d2(o.x, o.y, p.x, p.y) < r * r; };
const inCarNear = (p, r, maxSp = 1e9) => !!P.car && near(p, r) && P.car.speed < maxSp;
const PL = id => World.places[id];

function spawnMissionCar(model, color, minD = 1000, maxD = 1800) {
  const o = playerPos();
  let c = spawnLaneCar(model, o.x, o.y, minD, maxD, { color, driver: model === 'gang' ? 'gang' : 'ai' });
  if (!c) c = spawnLaneCar(model, o.x, o.y, 500, 2600, { color, driver: model === 'gang' ? 'gang' : 'ai', visible: true });
  if (c) c.mission = true;
  return c;
}

function removeCar(c) { if (c) c.dead = true; }

// Маршрут гонки по перекрёсткам: чаще прямо, без разворотов назад и без повторных перекрёстков.
function raceRoute(sx, sy, n) {
  const W = World, nI = W.vx.length, nJ = W.hy.length;
  let bi = 0, bj = 0, bd = 1e18;
  for (let i = 0; i < nI; i++) for (let j = 0; j < nJ; j++) {
    const d = d2(W.nodeX(i), W.nodeY(j), sx, sy); if (d < bd) { bd = d; bi = i; bj = j; }
  }
  const can = (i, j, d) => d === 0 ? i < nI - 1 && W.segH[j][i] : d === 2 ? i > 0 && W.segH[j][i - 1] : d === 1 ? j < nJ - 1 : j > 0;
  const mv = (i, j, d) => [i + (d === 0) - (d === 2), j + (d === 1) - (d === 3)];
  const seen = new Set([bi + ',' + bj]), pts = [];
  let i = bi, j = bj, dir = -1, straight = 0;
  for (let k = 0; k < n; k++) {
    let best = null;
    for (let tries = 0; tries < 16 && !best; tries++) {
      const opts = [0, 1, 2, 3].filter(d => d !== (dir + 2) % 4 && can(i, j, d));
      if (!opts.length) break;
      const w = opts.map(d => (d === dir && straight < 2 ? 3 : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0), d = opts[0];
      for (let q = 0; q < opts.length; q++) { r -= w[q]; if (r <= 0) { d = opts[q]; break; } }
      let [ni, nj] = mv(i, j, d);
      if (randi(0, 1) && can(ni, nj, d)) [ni, nj] = mv(ni, nj, d);   // иногда отрезок в два квартала
      if (!seen.has(ni + ',' + nj) || tries > 12) best = { ni, nj, d };
    }
    if (!best) break;
    straight = best.d === dir ? straight + 1 : 0;
    dir = best.d; i = best.ni; j = best.nj; seen.add(i + ',' + j);
    pts.push({ x: W.nodeX(i), y: W.nodeY(j) });
  }
  return pts;
}

// ---------- Сюжет: Порт-Окорок и Колбасный Король ----------
const S_ = TXT.s;
const raceSteps = (start, txt) => [
  { text: txt, target: () => start(), check: () => inCarNear(start(), 90) },
  { text: m => `Чекпоинт ${m.data.ci + 1} / ${m.data.cps.length}`, cp: true,
    start(m) { let d = 0, px = start().x, py = start().y; for (const c of m.data.cps) { d += dist(px, py, c.x, c.y); px = c.x; py = c.y; } m.timeLeft = d / 250 + 20; HUD.big('СТАРТ!', 'Жёлтый — сейчас, голубой — следующий', '#3fc8ff', 2.2); Sfx.jingle(true); },
    target: m => m.data.cps[m.data.ci], next: m => m.data.cps[m.data.ci + 1], check: m => raceCheck(m) },
];
const nearestOk = list => { const o = playerPos(); let b = null, bd = 1e18; for (const c of list) if (c.state === 'ok') { const d = d2(c.x, c.y, o.x, o.y); if (d < bd) { bd = d; b = c; } } return b; };
const ST = TXT.story;
const STORY = [
  {
    title: ST[0].title, reward: 600, brief: ST[0].brief,
    steps: [
      { text: S_.pier, target: () => PL('pier'), check: () => near(PL('pier'), 80), done() { HUD.say(S_.got, '#ffd54a', 3); Sfx.cash(); } },
      { text: S_.back, target: () => PL('bacon'), check: () => near(PL('bacon'), 80) },
    ],
    done() { if (P.car) { const c = P.car; c.vx *= 0.2; c.vy *= 0.2; } HUD.say(S_.done1, '#ff8fc0', 4); },
  },
  {
    title: ST[1].title, reward: 1500, time: 300, brief: ST[1].brief,
    start(m) { m.data.g = [0, 1].map(() => spawnMissionCar('sausage', null, 900, 2000)).filter(Boolean); },
    steps: [{ text: m => S_.sausage(m.data.g.filter(c => c.state !== 'ok').length), target: m => nearestOk(m.data.g), check: m => m.data.g.every(c => c.state !== 'ok') }],
    cleanup(m) { for (const c of m.data.g) c.mission = false; },
  },
  {
    title: ST[2].title, reward: 2000, brief: ST[2].brief,
    steps: [
      { text: () => S_.stars2(Police.stars()), check: () => Police.stars() >= 2 },
      { text: S_.lure, target: () => PL('factory'), check: () => Police.stars() >= 1 && near(PL('factory'), 110), done() { HUD.say(S_.lured, '#ffd54a', 3.5); Police.crime(0, 1); } },
      { text: S_.escape, target: () => nearestPaint(), check: () => Police.wanted < 1 },
    ],
  },
  {
    title: ST[3].title, reward: 2500, time: 280, brief: ST[3].brief,
    start(m) {
      const f = PL('factory'), r = World.nearestTile(f.x, f.y, [TL.ROAD]);
      const c = new Car('truck', r.x, r.y, 0, '#a83232'); c.parked = true; c.mission = true; G.cars.push(c); m.data.truck = c;
    },
    steps: [
      { text: S_.truck, target: m => m.data.truck, check: m => P.car === m.data.truck, done() { Police.crime(0, 2); HUD.say(S_.truckAlarm, '#ff6b6b', 3); } },
      { text: m => P.car === m.data.truck ? S_.truckBack : S_.truckIn, target: m => P.car === m.data.truck ? PL('bacon') : m.data.truck,
        check: m => P.car === m.data.truck && near(PL('bacon'), 95) },
    ],
    failIf: m => (!m.data.truck || m.data.truck.state !== 'ok' || m.data.truck.dead) ? S_.truckLost : null,
    done(m) { Game.exitCar(true); removeCar(m.data.truck); Police.clearWanted(); HUD.say(S_.vanDone, '#ff8fc0', 4); },
    cleanup(m) { if (m.data.truck) m.data.truck.mission = false; },
  },
  {
    title: ST[4].title, reward: 3000, brief: ST[4].brief,
    start(m) {
      const o = playerPos(); m.data.pts = []; let px = o.x, py = o.y;
      for (let k = 0; k < 3; k++) { const p = World.randomRoadPoint(px, py, 700, 1600); m.data.pts.push(p); px = p.x; py = p.y; }
      m.data.i = 0; m.data.t = 0;
    },
    steps: [{
      text: m => near(m.data.pts[m.data.i], 100) ? S_.hacking(Math.ceil(4 - m.data.t)) : S_.hack(m.data.i + 1, 3),
      target: m => m.data.pts[m.data.i],
      check: (m, dt) => {
        if (!near(m.data.pts[m.data.i], 100)) return false;
        m.data.t += dt;
        if (m.data.t < 4) return false;
        HUD.say(S_.hackOk[m.data.i], '#7fd4ff', 3); Sfx.cash(); m.data.t = 0; m.data.i++;
        if (m.data.i === 2) Police.crime(0, 1);
        return m.data.i >= 3;
      },
    }],
  },
  {
    title: ST[5].title, reward: 3500, brief: ST[5].brief,
    start(m) { m.data.cps = raceRoute(PL('race').x, PL('race').y, 8); m.data.ci = 0; },
    steps: raceSteps(() => PL('race'), S_.race),
  },
  {
    title: ST[6].title, reward: 6000, time: 320, brief: ST[6].brief,
    start(m) { m.data.g = [0, 1, 2].map(() => spawnMissionCar('gang', '#2f6b2f', 900, 2200)).filter(Boolean); },
    steps: [{ text: m => S_.guards(m.data.g.filter(c => c.state !== 'ok').length), target: m => nearestOk(m.data.g), check: m => m.data.g.every(c => c.state !== 'ok') }],
    cleanup(m) { for (const c of m.data.g) c.mission = false; },
  },
  {
    title: ST[7].title, reward: 20000, brief: ST[7].brief,
    steps: [
      { text: S_.gate, target: () => PL('factory'), check: () => near(PL('factory'), 100) },
      { text: m => near(PL('factory'), 140) ? S_.steal(Math.ceil(10 - (m.data.load || 0))) : S_.gateBack, target: () => PL('factory'),
        check: (m, dt) => { if (near(PL('factory'), 140)) m.data.load = (m.data.load || 0) + dt; return m.data.load >= 10; },
        done() { Police.crime(0, 3); HUD.big(S_.alarm, S_.alarmSub, '#ff4040', 2.2); } },
      { text: S_.escape, target: () => nearestPaint(), check: () => Police.wanted < 1 },
      { text: S_.crown, target: () => PL('bacon'), check: () => near(PL('bacon'), 80) },
    ],
    done() { HUD.say(S_.final, '#ff8fc0', 5); },
  },
];

function nearestPaint() {
  const o = playerPos(), a = PL('paint1'), b = PL('paint2');
  if (!a) return b; if (!b) return a;
  return d2(o.x, o.y, a.x, a.y) < d2(o.x, o.y, b.x, b.y) ? a : b;
}

function raceCheck(m) {
  const cp = m.data.cps[m.data.ci];
  if (P.car && near(cp, 115)) {
    m.data.ci++; Sfx.click(); FX.text(cp.x, cp.y, 'ЧЕКПОИНТ!', '#3fc8ff');
    if (m.data.ci >= m.data.cps.length) return true;
  }
  return false;
}

// ---------- Подработки ----------
function taxiJob(n = 1) {
  return {
    title: 'Бомбила', side: 'taxi', reward: 0, chain: () => taxiJob(n + 1),
    start(m) {
      const o = playerPos();
      const p = World.randomRoadPoint(o.x, o.y, 500, 1600);
      const w = World.nearestTile(p.x, p.y, [TL.WALK]);
      const ped = spawnPed(w.x, w.y);
      if (ped) { ped.special = 'wait'; ped.mission = true; }
      m.data.ped = ped; m.data.n = n;
    },
    steps: [
      { text: () => P.car ? 'Подбери пассажира' : 'Нужна тачка! Угони любую', target: m => m.data.ped,
        check: m => { const p = m.data.ped; if (!p || p.state === 'down' || p.dead) { m.failMsg = 'Пассажира сбили... Плохой из тебя таксист.'; return false; } return P.car && P.car.state === 'ok' && near(p, 85) && P.car.speed < 70; },
        done(m) { m.data.ped.dead = true; Sfx.door(); const o = playerPos(); m.data.dest = World.randomRoadPoint(o.x, o.y, 900, 2400); m.data.addr = World.streetName(m.data.dest.x, m.data.dest.y); m.data.dist = dist(o.x, o.y, m.data.dest.x, m.data.dest.y); HUD.say(pick(['Пассажир: «Шеф, гони, опаздываю на свиданку!»', 'Пассажир: «Только не по лужам, я в новом пиджаке.»', 'Пассажир: «Плачу желудями... шучу, деньгами.»', 'Пассажир: «Включи Свиношансон, а?»', 'Пассажир: «Только без погонь, у меня сердце слабое.»', 'Пассажир: «Говорят, в доках видели Колбасного Короля...»', 'Пассажир: «Можно я покричу в окно? Спасибо.»', 'Пассажир: «Езжай по навигатору, он у тебя хрюкает?»', 'Пассажир: «Я опаздываю на собеседование в Мясокомбинат. Шучу. Наверное.»', 'Пассажир: «Ты не тот самый Боров из Свинополиса?»', 'Пассажир: «Плачу двойной тариф, если обгонишь вон того кабана.»', 'Пассажир: «Пахнет шаурмой. Это твоя машина или я голодный?»']), '#ffd23f', 3); } },
      { text: m => P.car ? `Отвези пассажира: ${m.data.addr}` : 'Пассажир ждёт в машине... то есть вернись в машину!', target: m => m.data.dest,
        start(m) { m.timeLeft = m.data.dist / 230 + 14; },
        check: m => inCarNear(m.data.dest, 80, 120) },
    ],
    failIf: m => m.failMsg || (m.step === 1 && !P.car && m.data.leftT > 6 ? 'Ты бросил пассажира' : null),
    tick(m, dt) { if (m.step === 1 && !P.car) m.data.leftT = (m.data.leftT || 0) + dt; else m.data.leftT = 0; },
    payout(m) { return Math.round(120 + m.data.dist * 0.18 + Math.max(0, m.timeLeft) * 6); },
  };
}

function pizzaJob() {
  return {
    title: TXT.foodName, side: 'pizza', reward: 0, time: 150,
    brief: TXT.foodBrief,
    start(m) {
      const o = playerPos(); m.data.d = [];
      let px = o.x, py = o.y;
      for (let k = 0; k < 3; k++) { const p = World.randomRoadPoint(px, py, 600, 1500); const w = World.nearestTile(p.x, p.y, [TL.WALK]); m.data.d.push(w); px = w.x; py = w.y; }
      m.data.i = 0;
    },
    steps: [{
      text: m => `Доставь шаурму ${m.data.i + 1}/3: ${World.streetName(m.data.d[m.data.i].x, m.data.d[m.data.i].y)}`,
      target: m => m.data.d[m.data.i],
      check: m => {
        if (near(m.data.d[m.data.i], 70)) {
          const tip = randi(150, 350); P.money += tip; m.data.earn = (m.data.earn || 0) + tip;
          FX.text(m.data.d[m.data.i].x, m.data.d[m.data.i].y, '+' + fmtMoney(tip)); Sfx.cash();
          HUD.say(pick(TXT.foodClients), '#ff9a4a', 2.5);
          m.data.i++;
          return m.data.i >= 3;
        }
        return false;
      },
    }],
    payout(m) { return Math.round(Math.max(0, m.timeLeft) * 5); },
  };
}

function raceJob() {
  return {
    title: TXT.raceName, side: 'race', reward: 1500,
    brief: TXT.raceBrief,
    start(m) { m.data.cps = raceRoute(PL('race').x, PL('race').y, 8); m.data.ci = 0; },
    steps: STORY[5].steps,
  };
}

function arcadeJob() {
  const first = !(G.stats.arcade > 0);
  return {
    title: 'Хрю-Прыг', side: 'arcade', reward: first ? 750 : 250,
    brief: first
      ? 'Дядь, выручай! Я двадцатый раз падаю на вилках в «Хрю-Прыг». Вот мой телефон — пройди уровень до конца! Касание экрана — прыжок, держи палец, чтобы прыгать сразу после приземления.'
      : 'Опять я застрял! Пройди ещё разок, а? Заплачу карманными.',
    start(m) { m.data.done = false; m.data.quit = false; HJ.open(() => { m.data.done = true; }, () => { m.data.quit = true; }); },
    steps: [{ text: 'Пройди уровень в «Хрю-Прыг»', check: m => m.data.done }],
    failIf: m => (m.data.quit ? 'Ты вернул телефон, не пройдя уровень' : null),
    done() { Ach.add('arcade'); HUD.say('Хрюнька: «Ура! Ты лучший! Держи мои карманные.»', '#c792ff', 4); },
  };
}

// ---------- Менеджер миссий ----------
const GIVERS = [
  { id: 'bacon', kind: 'story', name: TXT.boss, color: '#ff4fa0', letter: 'В' },
  { id: 'taxi', kind: 'taxi', name: TXT.taxiName, color: '#ffd23f', letter: 'Т' },
  { id: 'pizza', kind: 'pizza', name: TXT.foodName, color: '#ff7a1a', letter: 'Ш' },
  { id: 'race', kind: 'race', name: TXT.raceName, color: '#3fc8ff', letter: 'Д' },
  { id: 'arcade', kind: 'arcade', name: 'Игротека «Пятачок»', color: '#a46bff', letter: 'И' },
];
const SERVICES = [
  { id: 'paint1', name: 'Хрю-Покраска', color: '#4fc94f', letter: 'К' },
  { id: 'paint2', name: 'Хрю-Покраска', color: '#4fc94f', letter: 'К' },
  { id: 'scrap', name: 'Хрюк-Утиль', color: '#bdbdad', letter: '$' },
  { id: 'home', name: 'Твой гараж', color: '#9ccc65', letter: 'Д' },
  { id: 'lawyer', name: 'Адвокат Свинкин', color: '#5b8cff', letter: 'А' },
  { id: 'gunshop', name: 'Оружейная «Хрю-Ствол»', color: '#e05545', letter: 'О' },
  { id: 'hospital', name: 'Больница', color: '#ff5252', letter: '+' },
  { id: 'police', name: 'Участок ППС', color: '#5b8cff', letter: '★' },
  { id: 'heli', name: 'Вертолётная площадка', color: '#2a6fdb', letter: 'H' },
  { id: 'carshop', name: 'Автосалон «Хрю-Моторс»', color: '#00e0ff', letter: 'М' },
  { id: 'clothes', name: 'Бутик «Хрю-Шик»', color: '#ff6fa8', letter: '♥' },
  { id: 'wash', name: 'Автомойка «Чистый Пятачок»', color: '#4fc3ff', letter: '≈' },
  { id: 'club', name: 'Клуб «Свиная Отбивная»', color: '#b06bff', letter: '♪' },
  { id: 'prison', name: 'Тюрьма «Свинарник»', color: '#9a9aa8', letter: '⛓' },
];

const Missions = {
  cur: null, storyIdx: 0, nextT: 0, nextDef: null, giverNear: null, serviceCd: 0,

  start(def) {
    this.cur = { def, step: 0, timeLeft: def.time || null, data: {} };
    def.start && def.start(this.cur);
    this.enterStep();
    HUD.big(def.title.toUpperCase(), def.side ? 'Подработка' : 'Миссия', '#ffd54a', 2);
    Sfx.jingle(true);
  },
  enterStep() { const s = this.cur.def.steps[this.cur.step]; s.start && s.start(this.cur); },
  step() { return this.cur ? this.cur.def.steps[this.cur.step] : null; },
  text() {
    const s = this.step(); if (!s) return null;
    return typeof s.text === 'function' ? s.text(this.cur) : s.text;
  },
  next() {   // следующая цель после текущей (для гонок)
    const s = this.step(); if (!s || !s.next) return null;
    return s.next(this.cur) || null;
  },
  target() {
    const s = this.step(); if (!s || !s.target) return null;
    const t = s.target(this.cur);
    return t && !t.dead ? t : null;
  },

  update(dt) {
    if (this.serviceCd > 0) this.serviceCd -= dt;
    if (this.nextDef) {
      this.nextT -= dt;
      if (this.nextT <= 0) { const d = this.nextDef; this.nextDef = null; if (!this.cur && P.car) this.start(d); }
    }
    const m = this.cur;
    if (!m) { this.updateGivers(); return; }
    this.giverNear = null;
    if (hit('Backspace')) { this.fail('Ты отказался от задания'); return; }
    const def = m.def;
    def.tick && def.tick(m, dt);
    if (m.timeLeft !== null) {
      m.timeLeft -= dt;
      if (m.timeLeft <= 0) { this.fail('Время вышло!'); return; }
    }
    const fr = def.failIf && def.failIf(m);
    if (fr) { this.fail(fr); return; }
    const s = this.step();
    if (s.check(m, dt)) {
      s.done && s.done(m);
      if (!s.cp) m.timeLeft = def.time ? m.timeLeft : null;
      m.step++;
      if (m.step >= def.steps.length) this.complete();
      else { Sfx.click(); this.enterStep(); }
    }
  },

  complete() {
    const m = this.cur, def = m.def;
    const pay = (def.reward || 0) + (def.payout ? def.payout(m) : 0);
    this.cur = null;
    def.done && def.done(m);
    def.cleanup && def.cleanup(m);
    P.money += pay; G.stats.missions++;
    if (def.side === 'taxi') Ach.add('taxi');
    if (def.side === 'pizza') Ach.add('pizza');
    if (def.side === 'race' || def.title === ST[5].title) Ach.add('races');
    HUD.big(def.side ? 'ГОТОВО!' : 'МИССИЯ ВЫПОЛНЕНА!', pay ? '+' + fmtMoney(pay) : '', '#7CFF6B', 3);
    Sfx.jingle(true); Sfx.cash();
    if (!def.side) {
      this.storyIdx++; Ach.set('story', this.storyIdx);
      Dodo.news(TXT.storyNews[this.storyIdx] || 'Тётя Ветчина снова в деле? У закусочной странная активность.', true);
      if (this.storyIdx >= STORY.length) setTimeout(() => HUD.say(TXT.freeGoal(fmtMoney(GOAL_MONEY)), '#ffd54a', 6), 4200);
      const tips = TXT.tips;
      const tip = tips[this.storyIdx - 1];
      if (tip) setTimeout(() => Phone.sms(TXT.boss, tip), 6000);
    }
    if (def.chain) { this.nextDef = def.chain(); this.nextT = 2.5; HUD.say('Следующий клиент через пару секунд... (Backspace — закончить смену)', '#ffd23f', 3); }
    Save.save();
  },

  fail(reason) {
    const m = this.cur; if (!m) return;
    this.cur = null; this.nextDef = null;
    m.def.cleanup && m.def.cleanup(m);
    if (m.data.ped && !m.data.ped.dead) m.data.ped.special = null;
    HUD.big('ПРОВАЛЕНО', reason || '', '#ff5050', 3);
    Sfx.jingle(false);
  },

  updateGivers() {
    this.giverNear = null;
    if (G.over) return;
    for (const gv of GIVERS) {
      const p = PL(gv.id);
      if (!p) continue;
      if (near(p, 70) && (!P.car || P.car.speed < 90)) { this.giverNear = gv; break; }
    }
    if (this.giverNear && hit('Enter', 'NumpadEnter')) this.openGiver(this.giverNear);
  },

  openGiver(gv) {
    if (gv.kind === 'story') {
      if (this.storyIdx < STORY.length) {
        const def = STORY[this.storyIdx];
        Game.dialog(TXT.boss, `Миссия ${this.storyIdx + 1}/${STORY.length}: «${def.title}»`, def.brief, `Награда: ${fmtMoney(def.reward)}`, () => this.start(def));
      } else {
        Game.dialog(TXT.boss, TXT.goalTitle, TXT.freeBoss(fmtMoney(GOAL_MONEY)), null, null);
      }
    } else if (gv.kind === 'taxi') {
      Game.dialog(TXT.taxiBoss, TXT.taxiName, 'Работа простая: подбираешь пассажира, везёшь по адресу. Быстрее довёз — больше чаевых. Тачка любая, у нас без формальностей.\nСмена идёт, пока не нажмёшь Backspace.', 'Оплата: от $150 за поездку', () => this.start(taxiJob()));
    } else if (gv.kind === 'pizza') {
      const d = pizzaJob(); Game.dialog(TXT.foodBoss, d.title, d.brief, 'Оплата: чаевые + бонус за скорость', () => this.start(pizzaJob()));
    } else if (gv.kind === 'race') {
      const d = raceJob(); Game.dialog(TXT.raceBoss, d.title, d.brief, `Награда: ${fmtMoney(d.reward)}`, () => this.start(raceJob()));
    } else if (gv.kind === 'arcade') {
      const d = arcadeJob();
      Game.dialog('Племяш Хрюнька', 'Мини-игра «Хрю-Прыг»', d.brief, `Награда: ${fmtMoney(d.reward)}`, () => this.start(arcadeJob()));
    }
  },

  // Покраска, утиль, больница
  services(dt) {
    if (!P.car || this.serviceCd > 0 || G.over) return;
    const c = P.car;
    for (const id of ['paint1', 'paint2']) {
      const p = PL(id);
      if (p && near(p, 70) && c.speed < 140) {
        this.serviceCd = 6;
        if (c.state !== 'ok') { HUD.say('Горящие тачки не красим!', '#ff6b6b', 2); return; }
        if (Police.stars() >= 6) { HUD.say('Хрю-Покраска: «С радужной звездой? Нас всех посадят! Уезжай!»', '#ff6b6b', 3); return; }
        const price = Police.stars() > 0 ? 250 : 100;
        if (P.money < price) { HUD.say(`Покраска стоит ${fmtMoney(price)}. Денег нет — иди работай!`, '#ff6b6b', 2.5); return; }
        P.money -= price; c.color = pick(CAR_COLORS.filter(x => x !== c.color)); c.hp = c.m.hp; Ach.add('paints');
        const had = Police.stars() > 0; Police.clearWanted();
        HUD.big('ХРЮ-ПОКРАСКА', had ? 'Копы тебя не узнают! −' + fmtMoney(price) : 'Как новенькая! −' + fmtMoney(price), '#4fc94f', 2.5);
        Sfx.cash(); Save.save(); return;
      }
    }
    const s = PL('scrap');
    if (s && near(s, 70) && c.speed < 140) {
      this.serviceCd = 4;
      if (c.mission) { HUD.say('Эту тачку сдавать нельзя — она по делу!', '#ff6b6b', 2); return; }
      if (c.state !== 'ok') { HUD.say('Это уже не тачка, а угли.', '#ff6b6b', 2); return; }
      const v = Math.round(c.m.value * (0.3 + 0.7 * c.hp / c.m.hp) * (c.model === 'police' ? 1.5 : 1));
      Game.exitCar(true); removeCar(c);
      P.money += v; Sfx.cash(); FX.cash(P.x, P.y); Ach.add('scraps');
      HUD.big('ХРЮК-УТИЛЬ', `Сдал «${c.m.name}»: +${fmtMoney(v)}`, '#bdbdad', 2.5);
      Save.save();
    }
  },
};

// ---------- Максим Фембой — самый стильный свин Порт-Окорока ----------
// Гуляет у Игротеки, здоровается, раздаёт комплименты; если его обидеть — обижается, но не сильно.
const MAXIM_HELLO = ['Привет, красавчик! 💅', 'Я — Максим. Самый стильный свин Порт-Окорока!', 'Новый образ? Тебе идёт!', 'Колбасный Король? Фу, у него ужасный вкус.',
  'Розовый — это не цвет, это настроение 💖', 'Видел мой бантик? Ручная работа!', 'Тётя Ветчина говорит, ты крутой. Верю!', 'Подвези до салона красоты, а?'];
const MAXIM_HIT = ['Эй! Это же кашемир!', 'Не трогай причёску!', 'Фу, как грубо 💔', 'Я всё расскажу тёте Ветчине!'];
const Maxim = {
  p: null, talkT: 0, spawnT: 0,
  home() { return World.places.arcade || World.places.bacon; },
  tick(dt) {
    const h = this.home(); if (!h) return;
    const o = playerPos();
    if (!this.p || this.p.dead) {
      this.p = null; this.spawnT -= dt;
      if (this.spawnT > 0 || d2(o.x, o.y, h.x, h.y) > 1300 * 1300) return;
      const s = World.nearestTile(h.x + 60, h.y + 40, [TL.WALK]);
      const p = spawnPed(s.x, s.y); if (!p) return;
      p.shirt = '#ff8fc0'; p.skin = '#f9c0cb'; p.hat = '#c792ff'; p.vip = 'maxim'; p.mission = true; p.maxHp = p.hp = 160;
      this.p = p; this.spawnT = 20;
      return;
    }
    const p = this.p;
    // не уходит далеко от Игротеки
    if (d2(p.x, p.y, h.x, h.y) > 500 * 500 && p.state === 'walk') { p.fx = h.x - p.x; p.fy = h.y - p.y; }
    this.talkT -= dt;
    if (p.state !== 'down' && this.talkT <= 0 && d2(p.x, p.y, o.x, o.y) < 90 * 90) {
      this.talkT = 9;
      p.sayIt(p.angry > 0 ? pick(MAXIM_HIT) : pick(MAXIM_HELLO));
      if (!G.stats.maxim) { G.stats.maxim = 1; HUD.toast('💅 Ты познакомился с Максимом Фембоем'); }
    }
    if (p.hp < p.maxHp && p.state !== 'down' && Math.random() < 0.01) p.sayIt(pick(MAXIM_HIT));
  },
};

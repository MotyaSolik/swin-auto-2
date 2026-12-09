'use strict';
// ---------- Входящие звонки от ботов: Отклонить / Принять / Сыклонить / Паклонк ----------
// «Сыклонить» — сбросить так, что у тебя загорается машина. «Паклонк» — поклониться в трубку.

const CALLERS = [
  { name: 'Тётя Ветчина', face: '#f4a6b8', talk: [
    ['Ветчина: «Боров, ты где? Колбасный Король опять что-то затевает. Держи на бензин.»', 300],
    ['Ветчина: «Просто проверяю, живой ли ты. Живой? Хорошо. Работай.»', 0],
    ['Ветчина: «В закусочной сегодня рассол со скидкой. Это всё, пока.»', 0]] },
  { name: 'Дядя Бекон', face: '#e892a6', talk: [
    ['Бекон: «Поросёнок! Скучаю. В Свинополисе тихо, даже ППС зевает. Держи на мороженое.»', 200],
    ['Бекон: «Ты там не балуйся. Хотя кого я обманываю — балуйся!»', 0]] },
  { name: 'Ксюша', face: '#ff8fc0', talk: [
    ['Ксюша: «Привет, красавчик! Просто хотела сказать, что твой стиль — огонь 💅»', 0],
    ['Ксюша: «Видел новый колпак в «Хрю-Шик»? Беги, пока не разобрали!»', 0]] },
  { name: 'Неизвестный номер', face: '#8a8296', talk: [
    ['Голос: «Здравствуйте, вы выиграли миллион! Назовите код из SMS...» Ты назвал. С карты списали $150.', -150],
    ['Голос: «Это служба безопасности Хрю-Банка. Ваша карта... Алло? Алло?» Мошенник бросил трубку.', 0]] },
  { name: 'Колбасный Король', face: '#a83232', talk: [
    ['Король: «Ты думаешь, порт твой? Мои кабаны уже едут!»', 'gang'],
    ['Король: «Предлагаю мир. Шучу. Готовься.»', 0]] },
  { name: 'Опрос «Хрю-Соцопрос»', face: '#3fe0c5', talk: [
    ['Робот: «Оцените Порт-Окорок от 1 до 10.» Ты сказал «11». Робот сломался и выдал тебе $100.', 100],
    ['Робот: «Вы любите колбасу?» Ты молча хрюкнул. Ответ засчитан.', 0]] },
  { name: 'Шпрот 💻', face: '#3fe0c5', talk: [
    ['Шпрот: «Камеры ППС глючат 20 секунд — бесплатно, по дружбе.»', 'blind'],
    ['Шпрот: «Ничего, просто проверяю линию. 01001000 01001001.»', 0]] },
  { name: 'Мама', face: '#ffd54a', talk: [
    ['Мама: «Сынок, ты поел? Шапку надел? Не гоняй!» Мама перевела тебе $250 на еду.', 250],
    ['Мама: «Почему ты в новостях?!» Пришлось объяснять полчаса.', 0]] },
];

const Calls = {
  t: rand(70, 140), copT: rand(30, 60), cur: null, ringT: 0, beep: 0, missed: 0,

  // самый разыскиваемый игрок в нашем онлайн-мире (кроме нас)
  wanted() {
    if (typeof Net === 'undefined' || !Net.room) return null;
    let best = null;
    for (const id in Net.players) { const p = Net.players[id]; if (p.w >= 1 && performance.now() - (p.recv || 0) < NET_STALE && (!best || p.w > best.w)) best = p; }
    return best;
  },
  // звонок ППС: «Видели ли вы его?»
  copCaller(nick, w, id) { return { name: 'ППС Порт-Окорока', face: '#4f7cff', cop: true, nick: String(nick || 'Игрок').slice(0, 20), w: clamp(Math.round(w) || 1, 1, 6), id: id || '' }; },

  // пора ли звонить: только во время игры, без задания и не чаще раза в 2–4 минуты
  tick(dt) {
    if (G.state !== 'play' || G.over || Missions.cur) return;
    const wp = this.wanted();
    if (wp) { this.copT -= dt; if (this.copT <= 0) { this.copT = rand(90, 150); this.ring(this.copCaller(wp.n, wp.w, wp.id)); return; } }
    this.t -= dt;
    if (this.t > 0) return;
    this.t = rand(120, 240);
    this.ring(pick(CALLERS));
  },
  ring(c) { this.cur = c; this.ringT = 0; this.beep = 0; G.state = 'ringing'; G.click = null; },

  buttons() {
    const s = clamp(Math.min(W / 900, H / 520), 0.55, 1.2), r = 46 * s, cx = W / 2, cy = H * 0.58, dx = 120 * s, dy = 92 * s;
    return [
      { id: 'decline', label: 'Отклонить', col: '#e6501a', x: cx, y: cy - dy, r, rot: Math.PI * 0.75 },
      { id: 'accept', label: 'Принять', col: '#19e04f', x: cx - dx, y: cy, r, rot: 0 },
      { id: 'sykl', label: 'Сыклонить', col: '#4a1fe0', x: cx + dx, y: cy, r, rot: 0, flip: true },
      { id: 'bow', label: 'Паклонк', col: '#ffee00', x: cx, y: cy + dy, r, rot: -Math.PI * 0.75, flip: true, dark: true },
    ];
  },

  update(dt) {
    this.ringT += dt; this.beep -= dt;
    if (this.beep <= 0) { this.beep = 1.1; Sfx.tone(880, 0.18, 'sine', 0.05); Sfx.tone(660, 0.18, 'sine', 0.05, null, 0.22); }
    let act = null;
    const c = G.click; G.click = null;
    if (c) { const b = this.buttons().find(q => Math.hypot(c.x - q.x, c.y - q.y) < q.r * 1.15); if (b) act = b.id; }
    if (hit('Enter', 'NumpadEnter', 'Digit2')) act = 'accept';
    if (hit('Escape', 'Backspace', 'Digit1')) act = 'decline';
    if (hit('Digit3')) act = 'sykl';
    if (hit('Digit4')) act = 'bow';
    if (!act && this.ringT > 15) act = 'missed';
    if (act) this.answer(act);
  },

  answer(act) {
    const c = this.cur; this.cur = null; G.state = 'play'; Sfx.click();
    if (act === 'missed') { Phone.sms(c.name, 'Ты не взял трубку. Перезвони, если что.'); return; }
    if (act === 'decline') { HUD.toast('📵 Отклонено: ' + c.name); setTimeout(() => Phone.sms(c.name, pick(['Ну и не надо.', 'Занят? Ладно.', 'Я обиделся. Немного.'])), 1500); return; }
    if (act === 'bow') {   // паклонк: поклон в трубку — звонящий растроган
      P.stun = Math.max(P.stun, 0.4);
      P.money += 50; Sfx.cash();
      HUD.big('ПАКЛОНК', `Ты поклонился ${c.name === 'Мама' ? 'маме' : 'в трубку'}. ${c.name} растроган: +$50`, '#ffee00', 3);
      return;
    }
    if (act === 'sykl') { this.syklonit(c); return; }
    if (c.cop) { this.copTalk(c); return; }
    // принять
    const [text, fx] = pick(c.talk);
    Game.dialog(c.name, 'Входящий звонок', text, null, null);
    if (typeof fx === 'number' && fx) { P.money = Math.max(0, P.money + fx); if (fx > 0) Sfx.cash(); }
    if (fx === 'blind') Police.blind = 20;
    if (fx === 'gang') Phone.sms('Колбасный Король', 'Жди гостей 🐗');
    Save.save();
  },

  copTalk(c) {
    const reward = 100 * c.w;
    Game.dialog('ППС Порт-Окорока', 'Розыск ' + '★'.repeat(c.w),
      `Здравствуйте, это полиция. Разыскивается игрок «${c.nick}». Видели ли вы его? Где он был?`,
      `Награда за наводку: ${fmtMoney(reward)}  ·  ОК — «да, видел»`, () => {
        P.money += reward; Sfx.cash(); Save.save();
        HUD.big('НАВОДКА', `Ты сдал ${c.nick} полиции: +${fmtMoney(reward)}`, '#4f7cff', 3);
        if (c.id && typeof Net !== 'undefined' && Net.players[c.id]) Net.sendEvent(c.id, 'snitch', { w: c.w });
        setTimeout(() => Phone.sms('ППС Порт-Окорока', 'Спасибо за помощь следствию! 🚓'), 1500);
      });
  },

  // сыклонить: сбросить так, что загорается машина
  syklonit(c) {
    let car = P.car;
    if (!car) { let bd = 400 * 400; for (const k of G.cars) { const d = d2(k.x, k.y, P.x, P.y); if (k.state === 'ok' && !k.m.heli && d < bd) { bd = d; car = k; } } }
    HUD.big('СЫКЛОНИТЬ', car ? (car === P.car ? 'Твоя машина загорелась! Выпрыгивай!' : 'Машина рядом вспыхнула!') : 'Машин рядом нет — задымился телефон', '#7a4aff', 3);
    if (car) { damageCar(car, car.hp + 1); FX.fire(car.x, car.y); Sfx.noise(0.4, 0.25, 500); }
    else { for (let i = 0; i < 6; i++) FX.smoke(P.x + rand(-6, 6), P.y + rand(-6, 6), true); }
    setTimeout(() => Phone.sms(c.name, pick(['Что это был за звук?!', 'Ты меня сыклонил?! 🔥', 'Алло? Почему пахнет гарью?'])), 2000);
  },

  draw(g) {
    const c = this.cur; if (!c) return;
    g.fillStyle = 'rgba(20,20,22,0.9)'; g.fillRect(0, 0, W, H);
    const s = clamp(Math.min(W / 900, H / 520), 0.55, 1.2), pulse = 1 + Math.sin(this.ringT * 6) * 0.04;
    // кто звонит
    g.fillStyle = c.face; g.beginPath(); g.arc(W / 2, H * 0.13, 28 * s * pulse, 0, TAU); g.fill();
    HUD.pigFace(g, W / 2, H * 0.13 + 2 * s, 0.55 * s);
    if (c.cop) { g.fillStyle = '#1a2a6a'; g.fillRect(W / 2 - 16 * s, H * 0.13 - 26 * s, 32 * s, 9 * s); g.fillStyle = '#ffd54a'; g.fillRect(W / 2 - 3 * s, H * 0.13 - 25 * s, 6 * s, 6 * s); }
    g.textAlign = 'center'; g.font = `${Math.round(22 * s)}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(c.name, W / 2, H * 0.13 + 50 * s);
    g.font = `${Math.round(13 * s)}px ${FONT}`; g.fillStyle = '#aaa'; g.fillText((c.cop ? `🚨 Насчёт ${c.nick} ${'★'.repeat(c.w)} · ` : '') + 'Входящий вызов' + '.'.repeat(1 + ((this.ringT * 3) | 0) % 3), W / 2, H * 0.13 + 70 * s);
    // кнопки ромбом, как на настоящем телефоне (только с двумя лишними)
    for (const b of this.buttons()) {
      g.fillStyle = b.col; g.beginPath(); g.arc(b.x, b.y, b.r * (b.id === 'accept' ? pulse : 1), 0, TAU); g.fill();
      this.handset(g, b.x, b.y, b.r * 0.42, b.rot, b.flip, b.dark ? '#fff8a0' : '#fff');
      g.font = `${Math.round(15 * s)}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(b.label, b.x, b.y + b.r + 20 * s);
    }
    if (!Touch.on) { g.font = `${Math.round(11 * s + 2)}px ${FONT}`; g.fillStyle = '#888'; g.fillText('1 — отклонить · 2 — принять · 3 — сыклонить · 4 — паклонк', W / 2, H - 14); }
  },

  // значок трубки
  handset(g, x, y, r, rot, flip, col) {
    g.save(); g.translate(x, y); g.rotate(rot); if (flip) g.scale(-1, 1);
    g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
    g.lineWidth = r * 0.42; g.beginPath(); g.moveTo(-r * 0.35, -r * 0.75); g.quadraticCurveTo(-r * 0.75, r * 0.15, r * 0.35, r * 0.78); g.stroke();
    g.beginPath(); g.ellipse(-r * 0.32, -r * 0.82, r * 0.28, r * 0.42, 0.2, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(r * 0.42, r * 0.74, r * 0.42, r * 0.28, 0.5, 0, TAU); g.fill();
    g.restore();
  },
};

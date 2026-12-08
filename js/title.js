'use strict';
// ---------- Логотип студии, заставка и главное меню $winAuto II ----------

const STUDIO = 'СВИНОТА Games';
const studioPig = new Image();
studioPig.src = 'assets/svinota_pig.png';

// Логотип «СВИНОТА GAMES»: свин без фона + надпись. cx, cy — центр, size — высота всего логотипа.
function drawStudioLogo(g, cx, cy, size, t = 1, noShadow = false) {
  const pigH = size * 0.64, textY = cy - size / 2 + pigH + size * 0.16;
  g.save();
  // свин
  if (studioPig.complete && studioPig.naturalWidth) {
    const k = pigH / studioPig.naturalHeight, iw = studioPig.naturalWidth * k;
    const drop = clamp(t / 0.55, 0, 1), bounce = drop < 1 ? -(1 - drop) * (1 - drop) * size * 0.45 : -Math.sin(clamp((t - 0.55) / 0.35, 0, 1) * Math.PI) * size * 0.03;
    const py = cy - size / 2 + bounce;
    g.globalAlpha = clamp(t / 0.25, 0, 1);
    if (!noShadow) {   // тень под свином
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(cx, cy - size / 2 + pigH * 0.985, iw * 0.38, size * 0.025, 0, 0, TAU); g.fill();
    }
    g.drawImage(studioPig, cx - iw / 2, py, iw, pigH);
    g.globalAlpha = 1;
  }
  // надпись
  const ta = clamp((t - 0.35) / 0.4, 0, 1);
  if (ta > 0) {
    g.globalAlpha = ta;
    const fs = size * 0.17;
    g.font = `${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const word = 'СВИНОТА', y = textY + (1 - ta) * size * 0.05;
    g.lineWidth = fs * 0.26; g.strokeStyle = '#14060f'; g.strokeText(word, cx, y);
    const gr = g.createLinearGradient(0, y - fs / 2, 0, y + fs / 2);
    gr.addColorStop(0, '#ffe0ea'); gr.addColorStop(0.45, '#ff7fb0'); gr.addColorStop(1, '#c2246a');
    g.fillStyle = gr; g.fillText(word, cx, y);
    g.lineWidth = fs * 0.045; g.strokeStyle = '#ffd54a'; g.strokeText(word, cx, y);
    // GAMES с линиями по бокам
    const fs2 = fs * 0.46, y2 = y + fs * 0.82;
    g.font = `${fs2}px ${FONT}`;
    const games = 'G  A  M  E  S', gw = g.measureText(games).width;
    g.lineWidth = fs2 * 0.3; g.strokeStyle = '#14060f'; g.strokeText(games, cx, y2);
    g.fillStyle = '#ffd54a'; g.fillText(games, cx, y2);
    const lw = size * 0.16;
    g.fillStyle = '#14060f'; g.fillRect(cx - gw / 2 - lw - size * 0.035, y2 - fs2 * 0.12 - 2, lw + 4, fs2 * 0.24 + 4); g.fillRect(cx + gw / 2 + size * 0.035 - 2, y2 - fs2 * 0.12 - 2, lw + 4, fs2 * 0.24 + 4);
    g.fillStyle = '#ffd54a'; g.fillRect(cx - gw / 2 - lw - size * 0.035 + 2, y2 - fs2 * 0.12, lw, fs2 * 0.24); g.fillRect(cx + gw / 2 + size * 0.035, y2 - fs2 * 0.12, lw, fs2 * 0.24);
    g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
  }
  g.restore();
}

// Логотип игры «$winAuto II»
function logo(g, x, y, size, align = 'center') {
  g.save(); g.translate(x, y);
  g.rotate(-0.05 + Math.sin(G.time * 1.5) * 0.012);
  g.font = `${size}px ${FONT}`; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const w1 = g.measureText('$winAuto').width;
  g.font = `${size * 1.25}px ${FONT}`;
  const w2 = g.measureText('II').width, gap = size * 0.18, tw = w1 + gap + w2;
  const x0 = align === 'left' ? 0 : -tw / 2;
  g.textAlign = 'left';
  // $winAuto
  g.font = `${size}px ${FONT}`;
  g.lineWidth = size * 0.22; g.strokeStyle = '#000'; g.strokeText('$winAuto', x0, 0);
  const gr = g.createLinearGradient(0, -size / 2, 0, size / 2);
  gr.addColorStop(0, '#ffd1e0'); gr.addColorStop(0.5, '#ff6fa8'); gr.addColorStop(1, '#b0245e');
  g.fillStyle = gr; g.fillText('$winAuto', x0, 0);
  g.lineWidth = size * 0.04; g.strokeStyle = '#ffd54a'; g.strokeText('$winAuto', x0, 0);
  // II — золото с бегущим бликом
  const ix = x0 + w1 + gap, iy = -size * 0.08;
  g.font = `${size * 1.25}px ${FONT}`;
  g.lineWidth = size * 0.26; g.strokeStyle = '#000'; g.strokeText('II', ix, iy);
  const gg = g.createLinearGradient(0, iy - size * 0.6, 0, iy + size * 0.6);
  gg.addColorStop(0, '#fff6c0'); gg.addColorStop(0.45, '#ffcc33'); gg.addColorStop(0.55, '#e09a10'); gg.addColorStop(1, '#8a5200');
  g.fillStyle = gg; g.fillText('II', ix, iy);
  const sh = ((G.time * 0.6) % 2.2) - 0.6;
  if (sh > -0.2 && sh < 1.2) {
    g.save();
    g.beginPath(); g.rect(ix, iy - size, w2, size * 2); g.clip();
    g.globalCompositeOperation = 'source-atop';
    const sx = ix + sh * w2;
    const sg = g.createLinearGradient(sx - size * 0.3, 0, sx + size * 0.3, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.fillText('II', ix, iy);
    g.restore();
  }
  g.lineWidth = size * 0.035; g.strokeStyle = '#fff3b0'; g.strokeText('II', ix, iy);
  g.textBaseline = 'alphabetic';
  g.restore();
  return tw;
}

// ---------- Заставка студии ----------
function drawSplash(g) {
  const t = G.splashT, a = clamp((3.6 - t) / 0.5, 0, 1);
  const bg = g.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.5, Math.max(W, H) * 0.75);
  bg.addColorStop(0, '#3a1430'); bg.addColorStop(0.55, '#16060f'); bg.addColorStop(1, '#050205');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // лучи прожектора
  g.save(); g.globalAlpha = 0.12 * clamp(t / 0.6, 0, 1) * a; g.translate(W / 2, H * 0.42);
  for (let k = 0; k < 12; k++) {
    g.rotate(TAU / 12 + 0.0015);
    g.fillStyle = k % 2 ? '#ff8fc0' : '#ffd54a';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.max(W, H), -60); g.lineTo(Math.max(W, H), 60); g.fill();
  }
  g.restore();
  g.globalAlpha = a;
  const size = Math.min(H * 0.86, W * 0.62);
  drawStudioLogo(g, W / 2, H * 0.48, size, t);
  g.font = `${clamp(H * 0.035, 12, 20)}px ${FONT}`; g.textAlign = 'center';
  g.globalAlpha = a * clamp((t - 1.2) / 0.5, 0, 1);
  outlined(g, 'представляет', W / 2, H * 0.96, '#ff8fc0', '#000', 4);
  g.globalAlpha = 1;
}

// ---------- Главное меню ----------
const NEWS = TXT.menuNews;

const Title = {
  menu: 'main', sel: 0, t: 0, enterT: 0, scroll: 0, newsX: 0, achPage: 0,

  open() { this.menu = 'main'; this.sel = 0; this.enterT = 0; },
  go(m) { this.menu = m; this.sel = 0; this.enterT = 0; Sfx.click(); },

  auto() { return Save.read('auto'); },

  items() {
    const auto = this.auto();
    switch (this.menu) {
      case 'load': {
        const it = SLOTS.map(s => ({ s, d: Save.read(s) })).filter(o => o.d)
          .map(o => ({ icon: o.s === 'auto' ? '⏱' : '💾', label: slotName(o.s), sub: Save.describe(o.d), act: () => Game.start(o.d) }));
        if (!it.length) it.push({ icon: '🕳', label: 'Сохранений нет', sub: 'Начни новую игру', disabled: true, act() {} });
        it.push({ icon: '‹', label: 'Назад', back: true, act: () => this.go('main') });
        return it;
      }
      case 'confirm':
        return [
          { icon: '🐷', label: 'Да, начать заново', sub: 'Автосохранение перезапишется, слоты 1–3 останутся', accent: true, act: () => Game.start(null) },
          { icon: '‹', label: 'Отмена', back: true, act: () => this.go('main') },
        ];
      case 'settings': {
        const gfxN = { high: 'высокая', mid: 'средняя', low: 'низкая (быстрее)' };
        return [
          { icon: Sfx.on ? '🔊' : '🔇', label: 'Звук: ' + (Sfx.on ? 'вкл' : 'выкл'), act: () => Sfx.toggle() },
          { icon: '🎵', label: 'Музыка в меню: ' + (Music.enabled ? 'вкл' : 'выкл'), act: () => Music.setEnabled(!Music.enabled) },
          { icon: '✨', label: 'Графика: ' + gfxN[R3D.gfx], sub: 'Если тормозит — поставь пониже', act: () => R3D.setGfx({ high: 'mid', mid: 'low', low: 'high' }[R3D.gfx]) },
          { icon: '🎥', label: 'Камера в машине: ' + (({ locked: 'за машиной', fp: 'от первого лица' })[G.camMode] || 'сверху'), sub: 'В игре — кнопка КАМ', act: () => Game.toggleCam() },
          { icon: '🕹', label: 'Поворот: ' + (Controls.mode === 'wheel' ? 'руль-колесо' : 'кнопки ◀ ▶'), act: () => { Controls.mode = Controls.mode === 'wheel' ? 'buttons' : 'wheel'; Controls.save(); } },
          { icon: '🔘', label: 'Кнопки: ' + Controls.SIZE_N[Controls.size], act: () => { Controls.size = (Controls.size + 1) % 3; Controls.save(); } },
          { icon: '‹', label: 'Назад', back: true, act: () => this.go('main') },
        ];
      }
      case 'account': {
        const u = Account.user, it = [];
        if (!u) {
          it.push({ icon: '🔑', label: 'Войти', sub: 'Почта и пароль', accent: true, act: () => Account.login() });
          it.push({ icon: '✨', label: 'Регистрация', sub: 'Ник, почта, пароль', act: () => Account.register() });
          it.push({ icon: '❓', label: 'Забыл пароль', sub: 'Пришлём письмо для сброса', act: () => Account.forgot() });
        } else if (!u.verified) {
          it.push({ icon: '✅', label: 'Я подтвердил почту', sub: 'Нажми после ссылки из письма', accent: true, act: () => Account.checkVerified() });
          it.push({ icon: '📨', label: 'Отправить письмо ещё раз', sub: u.email, act: () => Account.resend() });
          it.push({ icon: '🚪', label: 'Выйти из аккаунта', act: () => Account.logout() });
        } else {
          it.push({ icon: '🐷', label: u.nick, sub: u.email + ' · подтверждена ✓', disabled: true, act() {} });
          it.push({ icon: '🚪', label: 'Выйти из аккаунта', act: () => Account.logout() });
        }
        it.push({ icon: '‹', label: 'Назад', back: true, act: () => this.go('main') });
        return it;
      }
      case 'ach': case 'about':
        return [{ icon: '‹', label: 'Назад', back: true, act: () => this.go('main') }];
    }
    const it = [];
    if (auto) it.push({ id: 'cont', icon: '▶', label: 'Продолжить', sub: Save.describe(auto), accent: true, act: () => Game.start(auto) });
    it.push({ id: 'new', icon: '🐷', label: 'Новая игра', sub: 'Порт-Окорок и Колбасный Король', act: () => { if (auto) this.go('confirm'); else Game.start(null); } });
    if (SLOTS.some(s => s !== 'auto' && Save.read(s))) it.push({ id: 'load', icon: '📂', label: 'Загрузить', sub: 'Слоты сохранений', act: () => this.go('load') });
    it.push({ id: 'world', icon: '🌍', label: 'Общий мир', sub: 'Онлайн: все игроки в одном городе', act: () => { Game.start(auto || null); Net.join(NET_WORLD, false, false); } });
    it.push({ id: 'account', icon: '👤', label: 'Аккаунт', sub: Account.status(), act: () => { Account.msg = ''; this.go('account'); } });
    it.push({ id: 'settings', icon: '⚙️', label: 'Настройки', sub: 'Звук, графика, камера, управление', act: () => this.go('settings') });
    it.push({ id: 'ach', icon: '🏆', label: 'Достижения', sub: this.achLine(auto), act: () => this.go('ach') });
    it.push({ id: 'about', icon: 'ℹ️', label: 'Об игре', sub: 'Кто всё это натворил', act: () => this.go('about') });
    return it;
  },

  achLine(d) { const a = (d && d.ach) || {}; return `Открыто ${ACH.filter(x => a[x.id]).length} из ${ACH.length}`; },

  // раскладка экрана
  layout() {
    const s = clamp(Math.min(W / 1100, H / 640), 0.5, 1.35);
    const pad = Math.max(14, 26 * s);
    const wide = W >= 720;
    const colW = wide ? Math.min(470 * s + 40, W * 0.46) : W - pad * 2;
    const logoS = clamp(H * 0.12, 30, 86) * (wide ? 1 : 0.9);
    const logoY = pad + logoS * 0.88;
    const items = this.items();
    const top = logoY + logoS * 0.95 + logoS * 0.34;
    const bottom = H - pad - (wide ? 34 * s : 30);
    const n = items.length;
    let ch = clamp((bottom - top) / n - 6, 30, 64 * s + 6);
    const gap = Math.max(4, ch * 0.13);
    ch = Math.min(ch, (bottom - top - gap * (n - 1)) / n);
    return { s, pad, wide, colW, logoS, logoY, top, ch, gap, items };
  },

  rects(L) {
    return L.items.map((it, i) => {
      const enter = clamp((this.enterT - i * 0.05) / 0.3, 0, 1), e = 1 - Math.pow(1 - enter, 3);
      const sel = i === this.sel;
      const x = L.pad - (1 - e) * (L.colW + 60) + (sel ? 14 * L.s : 0);
      return Object.assign({}, it, { x, y: L.top + i * (L.ch + L.gap), w: L.colW - (sel ? 0 : 14 * L.s), h: L.ch, e });
    });
  },

  update(dt) {
    this.t += dt; this.enterT += dt;
    this.newsX += dt * 70;
    if (hit('Escape', 'Backspace') && this.menu !== 'main') { this.go('main'); return; }
    const L = this.layout(), R = this.rects(L);
    if (this.sel >= R.length) this.sel = R.length - 1;
    const c = G.click; G.click = null;
    const ub = this.updBtn();   // кружок обновления справа сверху
    if (c && Math.hypot(c.x - ub.x, c.y - ub.y) < ub.r * 1.2) { Sfx.click(); Game.checkUpdate(); return; }
    if (hit('KeyU')) Game.checkUpdate();
    if (c) {
      const b = R.find(r => c.x > r.x - 10 && c.x < r.x + r.w + 20 && c.y > r.y && c.y < r.y + r.h);
      if (b && !b.disabled) { this.sel = R.indexOf(b); Sfx.click(); b.act(); return; }
      if (this.menu === 'ach' && this.achPages > 1 && c.x > W / 2) { this.achPage = (this.achPage + 1) % this.achPages; Sfx.click(); }
      return;
    }
    if (hit('ArrowDown', 'KeyS')) { this.sel = (this.sel + 1) % R.length; Sfx.tone(520, 0.04, 'triangle', 0.03); }
    if (hit('ArrowUp', 'KeyW')) { this.sel = (this.sel - 1 + R.length) % R.length; Sfx.tone(520, 0.04, 'triangle', 0.03); }
    if (this.menu === 'ach' && hit('ArrowRight', 'ArrowLeft', 'KeyD', 'KeyA') && this.achPages > 1) this.achPage = (this.achPage + 1) % this.achPages;
    if (hit('Enter', 'NumpadEnter', 'Space') && R[this.sel] && !R[this.sel].disabled) { Sfx.click(); R[this.sel].act(); }
  },

  draw(g) {
    const L = this.layout(), R = this.rects(L), s = L.s;
    // затемнение слева, виньетка, полосы «кино»
    const lg = g.createLinearGradient(0, 0, L.wide ? W * 0.62 : W, 0);
    lg.addColorStop(0, 'rgba(18,6,20,0.88)'); lg.addColorStop(0.65, 'rgba(18,6,20,0.55)'); lg.addColorStop(1, 'rgba(18,6,20,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // логотип
    const lw = logo(g, L.pad + 4, L.logoY, L.logoS, 'left');
    if (BETA) {   // значок «БЕТА»
    g.save(); g.translate(L.pad + 4 + lw + L.logoS * 0.25, L.logoY - L.logoS * 0.45); g.rotate(0.18);
    const bs = Math.max(11, L.logoS * 0.26), bw = bs * 3.4, bh = bs * 1.45;
    g.fillStyle = '#ff3b5c'; rrect(g, -bw / 2, -bh / 2, bw, bh, bh * 0.3); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.font = `${bs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('БЕТА', 0, 1);
    g.restore(); g.textBaseline = 'alphabetic';
    }
    g.textAlign = 'left'; g.font = `${Math.max(12, L.logoS * 0.24)}px ${FONT}`;
    const sub = { main: 'Порт-Окорок. Колбасный Король. Теперь в 3D.', load: 'ЗАГРУЗИТЬ ИГРУ', confirm: 'НАЧАТЬ ЗАНОВО?', settings: 'НАСТРОЙКИ', ach: 'ДОСТИЖЕНИЯ', about: 'ОБ ИГРЕ', account: 'АККАУНТ' }[this.menu];
    outlined(g, sub, L.pad + 6, L.logoY + L.logoS * 0.95, this.menu === 'main' ? '#ffe7a3' : '#ff8fc0', '#000', 5);
    // карточки
    R.forEach((b, i) => this.card(g, b, i === this.sel, L));
    // правая панель
    if (L.wide) this.panel(g, L, R[this.sel]);
    else if (this.menu === 'ach' || this.menu === 'about') this.panel(g, L, R[this.sel]);
    // кружок «Обновить» справа сверху
    const ub = this.updBtn(), av = Updater.state === 'available';
    g.fillStyle = av ? 'rgba(90,70,10,0.95)' : 'rgba(34,28,42,0.9)'; g.beginPath(); g.arc(ub.x, ub.y, ub.r, 0, TAU); g.fill();
    g.strokeStyle = av ? '#ffd54a' : '#ff8fc0'; g.lineWidth = 2.5; g.stroke();
    g.font = `${Math.round(ub.r * 0.85)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(Updater.state === 'checking' || Updater.state === 'downloading' ? '…' : '⬇', ub.x, ub.y + 1); g.textBaseline = 'alphabetic';
    if (av) { g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(ub.x + ub.r * 0.7, ub.y - ub.r * 0.7, ub.r * 0.3, 0, TAU); g.fill(); }
    g.font = `${Math.round(11 * s + 3)}px ${FONT}`; g.textAlign = 'right';
    const ul = Updater.state === 'downloading' ? `Скачиваю ${Updater.pct}%` : av ? 'Есть обнова!' : Updater.state === 'uptodate' ? 'Последняя версия' : Updater.state === 'checking' ? 'Проверяю...' : 'Обновить';
    outlined(g, ul, ub.x + ub.r, ub.y + ub.r + 16 * s, av ? '#ffd54a' : '#ddd', '#000', 3);
    const um = Updater.message();
    if (um && Updater.state !== 'idle') { g.font = `${Math.round(10 * s + 3)}px ${FONT}`; wrapText(g, um, Math.min(300, W * 0.4)).slice(0, 3).forEach((l, i) => outlined(g, l, ub.x + ub.r, ub.y + ub.r + 34 * s + i * 16 * s, '#ffd54a', '#000', 3)); }
    NY.drawMenu(g, L);
    // бегущая строка новостей
    this.ticker(g, L);
  },

  card(g, b, sel, L) {
    if (b.e <= 0) return;
    const s = L.s, sk = b.h * 0.28;   // скос карточки
    g.save();
    g.globalAlpha = (b.disabled ? 0.5 : 1) * b.e;
    const path = () => { g.beginPath(); g.moveTo(b.x + sk, b.y); g.lineTo(b.x + b.w, b.y); g.lineTo(b.x + b.w - sk, b.y + b.h); g.lineTo(b.x, b.y + b.h); g.closePath(); };
    // тень
    g.translate(4, 5); path(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); g.translate(-4, -5);
    path();
    const bg = g.createLinearGradient(b.x, 0, b.x + b.w, 0);
    if (sel) { bg.addColorStop(0, b.accent ? '#ffb347' : '#ff6fa8'); bg.addColorStop(1, b.accent ? '#c26a00' : '#a0245e'); }
    else if (b.accent) { bg.addColorStop(0, 'rgba(110,70,10,0.92)'); bg.addColorStop(1, 'rgba(60,30,10,0.85)'); }
    else { bg.addColorStop(0, 'rgba(46,30,52,0.92)'); bg.addColorStop(1, 'rgba(26,16,30,0.82)'); }
    g.fillStyle = bg; g.fill();
    g.lineWidth = sel ? 3 : 1.5; g.strokeStyle = sel ? '#fff' : (b.accent ? '#ffd54a' : 'rgba(255,143,192,0.65)'); g.stroke();
    if (sel) {   // бегущий блик
      g.save(); path(); g.clip();
      const q = (this.t * 0.9) % 1.6 - 0.3, sx = b.x + q * b.w;
      const hl = g.createLinearGradient(sx - 60, 0, sx + 60, 0);
      hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.5, 'rgba(255,255,255,0.22)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hl; g.fillRect(b.x, b.y, b.w, b.h); g.restore();
    }
    // значок
    const ir = b.h * 0.36, ix = b.x + sk * 0.5 + ir + 8 * s, iy = b.y + b.h / 2;
    g.fillStyle = sel ? 'rgba(255,255,255,0.25)' : 'rgba(255,143,192,0.18)';
    g.beginPath(); g.arc(ix, iy, ir, 0, TAU); g.fill();
    g.font = `${ir * 1.05}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(b.icon || '', ix, iy + 1);
    // текст
    const tx = ix + ir + 12 * s, maxW = b.x + b.w - sk - tx - 10;
    g.textAlign = 'left';
    if (b.sub && b.h > 38) {
      g.font = `${Math.round(b.h * 0.34)}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(b.label, tx, b.y + b.h * 0.36);
      g.font = `${Math.round(b.h * 0.22)}px ${FONT}`; g.fillStyle = sel ? '#ffe9f2' : '#c9bfd6';
      let st = b.sub; while (g.measureText(st).width > maxW && st.length > 8) st = st.slice(0, -2);
      g.fillText(st === b.sub ? st : st + '…', tx, b.y + b.h * 0.72);
    } else {
      g.font = `${Math.round(b.h * 0.38)}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(b.label, tx, b.y + b.h / 2 + 1);
    }
    if (sel && !Touch.on) { g.textAlign = 'right'; g.font = `${Math.round(b.h * 0.3)}px ${FONT}`; g.fillStyle = '#fff'; g.fillText('⏎', b.x + b.w - sk - 12, b.y + b.h / 2 + 1); }
    g.textBaseline = 'alphabetic';
    g.restore();
  },

  // правая панель: витрина свина и подробности о выбранном пункте
  panel(g, L, b) {
    const s = L.s, x0 = L.wide ? L.pad + L.colW + 40 * s : L.pad, x1 = W - L.pad;
    const pw = x1 - x0, py = L.wide ? L.top : L.top + L.ch + L.gap * 2, ph = H - py - L.pad - 34 * s;
    if (pw < 200 || ph < 80) return;
    if (this.menu === 'ach') return this.achPanel(g, x0, py, pw, ph, s);
    if (this.menu === 'about') return this.aboutPanel(g, x0, py, pw, ph, s);
    if (!b) return;
    // карточка-подсказка
    const box = (h) => {
      g.fillStyle = 'rgba(18,8,22,0.78)'; rrect(g, x0, py + ph - h, pw, h, 16 * s); g.fill();
      g.strokeStyle = 'rgba(255,143,192,0.5)'; g.lineWidth = 1.5; g.stroke();
      return py + ph - h;
    };
    const auto = this.auto();
    g.textAlign = 'left';
    const head = (txt, y, col = '#ff8fc0') => { g.font = `${Math.round(20 * s + 4)}px ${FONT}`; outlined(g, txt, x0 + 18 * s, y, col, '#000', 4); };
    const line = (txt, y, col = '#eee', fs = 14) => { g.font = `${Math.round(fs * s + 3)}px ${FONT}`; g.fillStyle = col; g.fillText(txt, x0 + 18 * s, y); };
    const bar = (y, k, col, label) => {
      const w = pw - 36 * s;
      g.fillStyle = 'rgba(255,255,255,0.12)'; rrect(g, x0 + 18 * s, y, w, 12 * s, 6 * s); g.fill();
      g.fillStyle = col; rrect(g, x0 + 18 * s, y, Math.max(12 * s, w * clamp(k, 0, 1)), 12 * s, 6 * s); g.fill();
      g.font = `${Math.round(11 * s + 2)}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(label, x0 + 18 * s + w, y - 4 * s); g.textAlign = 'left';
    };
    const id = this.menu === 'main' ? b.id : this.menu;
    let h = 0;
    if (id === 'cont' && auto) {
      h = Math.min(ph, 170 * s);
      const y = box(h) + 34 * s;
      head('Твой Свин', y, '#ffd54a');
      line(`💰 ${fmtMoney(auto.money || 0)}   ·   📍 ${auto.district || TXT.city}`, y + 28 * s);
      bar(y + 58 * s, (auto.story || 0) / STORY.length, '#ff6fa8', `Сюжет: ${Math.min(auto.story || 0, STORY.length)}/${STORY.length}`);
      bar(y + 96 * s, (auto.money || 0) / GOAL_MONEY, '#ffd54a', `До Хозяина Порта: ${fmtMoney(GOAL_MONEY)}`);
    } else if (id === 'new' || id === 'confirm') {
      h = Math.min(ph, 150 * s);
      const y = box(h) + 34 * s;
      head('Добро пожаловать в Порт-Окорок', y);
      line('Колбасный Король хочет пустить город на сосиски.', y + 28 * s);
      line('Помоги тёте Ветчине его свергнуть. В 3D!', y + 50 * s);
      line(Touch.on ? 'Руль и педали на экране, КАМ — сменить камеру' : 'WASD — ехать · E — сесть · V — камера · T — телефон', y + 80 * s, '#ffd54a', 13);
    } else if (id === 'settings') {
      h = Math.min(ph, 120 * s);
      const y = box(h) + 34 * s;
      head('Настрой под себя', y);
      line('Тормозит телефон — поставь графику пониже.', y + 28 * s);
      line('Камеру можно менять прямо в игре кнопкой КАМ.', y + 50 * s);
    } else if (id === 'load') {
      h = Math.min(ph, 110 * s);
      const y = box(h) + 34 * s;
      head('Сохранения', y);
      line('Автосохранение каждые 15 секунд и 3 ручных слота.', y + 28 * s);
    } else if (id === 'ach') {
      h = Math.min(ph, 110 * s);
      const y = box(h) + 34 * s;
      head('🏆 ' + this.achLine(auto), y, '#ffd54a');
      bar(y + 30 * s, ACH.filter(x => auto && auto.ach && auto.ach[x.id]).length / ACH.length, '#ffd54a', 'Собери все!');
    } else if (id === 'world') {
      h = Math.min(ph, 130 * s);
      const y = box(h) + 34 * s;
      head('🌍 Общий мир', y, '#7CFF6B');
      line('Один большой Порт-Окорок для всех: до ' + NET_WORLD_MAX + ' игроков,', y + 28 * s);
      line('общее время суток, вертолёты и машины друзей.', y + 50 * s);
    } else if (id === 'account') {
      h = Math.min(ph, 150 * s);
      const y = box(h) + 34 * s;
      head(Account.user ? '👤 ' + Account.user.nick : '👤 Аккаунт', y);
      const msg = Account.msg || (Account.user ? (Account.user.verified ? 'Ник закреплён за тобой и виден друзьям в онлайне.' : 'Мы отправили письмо. Открой ссылку из него.') : 'Аккаунт закрепляет твой ник в онлайне. Нужна почта — придёт письмо.');
      g.font = `${Math.round(13 * s + 3)}px ${FONT}`; g.fillStyle = Account.msg ? (Account.msgOk ? '#9dff8a' : '#ff8a8a') : '#eee';
      wrapText(g, msg, pw - 36 * s).slice(0, 4).forEach((l, i) => g.fillText(l, x0 + 18 * s, y + 28 * s + i * 20 * s));
    } else if (id === 'about') {
      h = Math.min(ph, 100 * s);
      const y = box(h) + 34 * s;
      head('$winAuto II', y);
      line('Продолжение криминальной свино-саги. ' + STUDIO, y + 28 * s);
    }
    // витрина: 3D-свин крутится над карточкой
    const showH = ph - h - 10 * s;
    if (showH > 90) {
      const sw = Math.min(pw, showH * 0.9), sx = x0 + (pw - sw) / 2;
      g.fillStyle = 'rgba(255,143,192,0.13)';
      g.beginPath(); g.ellipse(sx + sw / 2, py + showH * 0.93, sw * 0.32, showH * 0.06, 0, 0, TAU); g.fill();
      R3D.hero(sx, py, sw, showH);
    }
  },

  achPanel(g, x0, y0, pw, ph, s) {
    const a = (this.auto() || {}).ach || {};
    const cols = pw > 560 ? 2 : 1, rowH = clamp(34 * s + 6, 30, 52), per = Math.max(1, Math.floor((ph - 30 * s) / rowH)) * cols;
    this.achPages = Math.ceil(ACH.length / per);
    this.achPage = Math.min(this.achPage, this.achPages - 1);
    const list = ACH.slice(this.achPage * per, this.achPage * per + per), cw = (pw - (cols - 1) * 10) / cols;
    list.forEach((ac, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = x0 + c * (cw + 10), y = y0 + r * rowH;
      const done = !!a[ac.id];
      g.fillStyle = done ? 'rgba(90,70,10,0.88)' : 'rgba(26,16,30,0.82)'; rrect(g, x, y, cw, rowH - 6, 10); g.fill();
      g.strokeStyle = done ? '#ffd54a' : 'rgba(255,255,255,0.15)'; g.lineWidth = 1.5; g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = `${Math.round(rowH * 0.36)}px ${FONT}`; g.fillStyle = done ? '#ffd54a' : '#8a8296';
      g.fillText(done ? '🏆' : '🔒', x + 8, y + (rowH - 6) / 2 + 1);
      g.font = `${Math.round(rowH * 0.3)}px ${FONT}`; g.fillStyle = done ? '#fff' : '#bbb';
      g.fillText(ac.name, x + rowH * 0.62 + 6, y + (rowH - 6) * 0.34);
      g.font = `${Math.round(rowH * 0.22)}px ${FONT}`; g.fillStyle = done ? '#ffe7a3' : '#8a8296';
      let d = `${ac.desc} · ${fmtMoney(ac.reward)}`; while (g.measureText(d).width > cw - rowH - 10 && d.length > 8) d = d.slice(0, -2);
      g.fillText(d, x + rowH * 0.62 + 6, y + (rowH - 6) * 0.72);
      g.textBaseline = 'alphabetic';
    });
    if (this.achPages > 1) {
      g.textAlign = 'right'; g.font = `${Math.round(13 * s + 3)}px ${FONT}`;
      outlined(g, `Стр. ${this.achPage + 1}/${this.achPages} · ${Touch.on ? 'коснись справа' : '← →'}`, x0 + pw, y0 + ph + 4, '#ff8fc0', '#000', 4);
    }
  },

  aboutPanel(g, x0, y0, pw, ph, s) {
    g.fillStyle = 'rgba(18,8,22,0.8)'; rrect(g, x0, y0, pw, ph, 16 * s); g.fill();
    g.strokeStyle = 'rgba(255,143,192,0.5)'; g.lineWidth = 1.5; g.stroke();
    const lh = Math.min(ph * 0.82, pw * 0.75);
    drawStudioLogo(g, x0 + pw * 0.3, y0 + ph / 2, lh * 0.95);
    const tx = x0 + pw * 0.56, tw = pw * 0.42;
    g.textAlign = 'left'; let y = y0 + 34 * s;
    const P_ = (t, col, fs) => { g.font = `${Math.round(fs * s + 3)}px ${FONT}`; for (const l of wrapText(g, t, tw)) { g.fillStyle = col; g.fillText(l, tx, y); y += fs * s + 8; } y += 6 * s; };
    P_('$winAuto II', '#ff8fc0', 22);
    P_('Вторая часть саги: Главный Боров из Свинополиса против Колбасного Короля в Порт-Окороке.', '#eee', 13);
    P_('Разработка: ' + STUDIO, '#ffd54a', 13);
    P_('Главный тестер: Саня', '#ffd54a', 13);
    P_('Музыка радио: Tanner Helland (CC BY 4.0)', '#9fe8ef', 11);
    P_('Все свинки вымышлены. Ни одна свинка не пострадала (почти).', '#a99', 11);
    P_(appVersion(), '#888', 11);
  },

  updBtn() { const s = clamp(Math.min(W / 1100, H / 640), 0.5, 1.35), r = Math.round(24 * s + 8); return { x: W - Math.max(14, 26 * s) - r, y: Math.max(14, 26 * s) + r, r }; },

  ticker(g, L) {
    const s = L.s, h = 26 * s + 4, y = H - h;
    g.fillStyle = 'rgba(10,4,12,0.78)'; g.fillRect(0, y, W, h);
    g.fillStyle = '#ff6fa8'; g.fillRect(0, y, W, 2);
    g.font = `${Math.round(13 * s + 3)}px ${FONT}`; g.textBaseline = 'middle';
    const tag = '📢 ХРЮ-НОВОСТИ', tagW = g.measureText(tag).width + 24;
    const text = NEWS.join('   🐷   ') + '   🐷   ', tw = g.measureText(text).width;
    g.save(); g.beginPath(); g.rect(tagW, y, W - tagW, h); g.clip();
    g.fillStyle = '#eee'; g.textAlign = 'left';
    const off = this.newsX % tw;
    for (let x = tagW + 10 - off; x < W; x += tw) g.fillText(text, x, y + h / 2 + 1);
    g.restore();
    g.fillStyle = '#ff6fa8'; g.fillRect(0, y, tagW, h);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(tag, 12, y + h / 2 + 1);
    g.textBaseline = 'alphabetic';
    // студия в углу над строкой
    g.font = `${Math.round(11 * s + 3)}px ${FONT}`; g.textAlign = 'right';
    outlined(g, `© ${STUDIO} · ${appVersion()}`, W - L.pad, y - 8, '#ffd54a', '#000', 4);
  },
};

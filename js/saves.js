'use strict';
// ---------- Сохранения и меню ----------
const SLOTS = ['auto', '1', '2', '3'];
const slotName = s => s === 'auto' ? 'Автосохранение' : 'Слот ' + s;

const Save = {
  data: null,   // последнее автосохранение
  key: s => 'swinauto2.slot.' + s,

  read(slot) {
    try { const s = localStorage.getItem(this.key(slot)); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  },

  load() {
    // перенос старого сохранения (только деньги и сюжет) в автосохранение
    try {
      const old = localStorage.getItem('swinauto2.save.v1');
      if (old && !localStorage.getItem(this.key('auto'))) {
        const o = JSON.parse(old);
        localStorage.setItem(this.key('auto'), JSON.stringify({ v: 2, time: Date.now(), money: o.money || 0, story: o.story || 0, won: !!o.won, stats: o.stats || { missions: 0 } }));
      }
    } catch (e) { /* без хранилища */ }
    this.data = this.read('auto');
  },

  snapshot() {
    const o = playerPos(), c = P.car && P.car.state === 'ok' ? P.car : null;
    return {
      v: 2, time: Date.now(), money: Math.floor(P.money), story: Missions.storyIdx, won: G.won, stats: G.stats,
      x: Math.round(o.x), y: Math.round(o.y), a: +(o.a || 0).toFixed(3), hp: Math.round(P.hp), armor: Math.round(P.armor || 0),
      car: c ? { model: c.model, color: c.color, hp: Math.round(c.hp) } : null,
      cam: G.camMode, msgs: Phone.msgs.slice(0, 15), garage: G.garage, ach: G.ach, dodo: G.dodo, weapons: G.weapons, biz: G.biz, look: G.look, ny: G.ny,
      district: DISTRICTS[World.districtAt(o.x / T, o.y / T)].name,
    };
  },

  save(slot = 'auto') {
    if (G.state === 'title' || G.over) return false;
    try {
      const d = this.snapshot();
      localStorage.setItem(this.key(slot), JSON.stringify(d));
      if (slot === 'auto') this.data = d;
      return true;
    } catch (e) { return false; }
  },

  any() { return SLOTS.some(s => this.read(s)); },

  describe(d) {
    if (!d) return 'пусто';
    const t = new Date(d.time || 0);
    const when = `${t.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })} ${t.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
    return `${fmtMoney(d.money || 0)} · миссия ${Math.min((d.story || 0) + 1, STORY.length)}/${STORY.length}${d.district ? ' · ' + d.district : ''} · ${when}`;
  },
};

// ---------- Универсальное меню (палец, мышь, клавиатура) ----------
const Menu = {
  sel: 0, id: '',

  rects(items, y0) {
    const bw = Math.min(480, W - 32), bh = Math.min(clamp(H * 0.088, 34, 54), Math.max(26, (H - y0 - 34) / Math.max(1, items.length) / 1.18)), gap = bh * 0.18, x = (W - bw) / 2;
    // пункты с half: true встают по два в строку
    const out = []; let row = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], y = y0 + row * (bh + gap);
      if (it.half && items[i + 1] && items[i + 1].half) {
        const hw = (bw - gap) / 2;
        out.push(Object.assign({}, it, { x, y, w: hw, h: bh }), Object.assign({}, items[i + 1], { x: x + hw + gap, y, w: hw, h: bh }));
        i++;
      } else out.push(Object.assign({}, it, { x, y, w: bw, h: bh }));
      row++;
    }
    return out;
  },

  run(id, items, y0) {
    if (id !== this.id) { this.id = id; this.sel = 0; }
    if (!items.length) return;
    this.sel = Math.min(this.sel, items.length - 1);
    const R = this.rects(items, y0);
    const c = G.click; G.click = null;
    if (c) {
      const b = R.find(r => c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h);
      if (b && !b.disabled) { this.sel = R.indexOf(b); Sfx.click(); b.act(); }
      return;
    }
    if (hit('ArrowDown', 'KeyS')) this.sel = (this.sel + 1) % R.length;
    if (hit('ArrowUp', 'KeyW')) this.sel = (this.sel - 1 + R.length) % R.length;
    if (hit('Enter', 'NumpadEnter', 'Space') && !R[this.sel].disabled) { Sfx.click(); R[this.sel].act(); }
  },

  draw(g, items, y0) {
    const R = this.rects(items, y0);
    R.forEach((b, i) => {
      const sel = i === this.sel && !Touch.on;
      g.globalAlpha = b.disabled ? 0.45 : 1;
      g.fillStyle = b.accent ? 'rgba(80,60,10,0.92)' : 'rgba(34,28,42,0.92)'; rrect(g, b.x, b.y, b.w, b.h, 12); g.fill();
      g.lineWidth = sel ? 4 : 2; g.strokeStyle = sel ? '#fff' : (b.accent ? '#ffd54a' : '#ff8fc0'); g.stroke();
      g.textAlign = 'left'; g.fillStyle = '#fff';
      if (b.sub) {
        g.font = `${Math.round(b.h * 0.36)}px ${FONT}`; g.fillText(b.label, b.x + 16, b.y + b.h * 0.45);
        g.font = `${Math.round(b.h * 0.25)}px ${FONT}`; g.fillStyle = '#c9bfd6';
        let sub = b.sub; while (g.measureText(sub).width > b.w - 30 && sub.length > 8) sub = sub.slice(0, -2);
        g.fillText(sub === b.sub ? sub : sub + '…', b.x + 16, b.y + b.h * 0.82);
      } else {
        g.font = `${Math.round(b.h * 0.4)}px ${FONT}`; g.fillText(b.label, b.x + 16, b.y + b.h * 0.64);
      }
      if (b.hint && !Touch.on) { g.textAlign = 'right'; g.fillStyle = '#8a8296'; g.font = `${Math.round(b.h * 0.3)}px ${FONT}`; g.fillText(b.hint, b.x + b.w - 14, b.y + b.h * 0.62); }
      g.globalAlpha = 1;
    });
    return R.length ? R[R.length - 1].y + R[R.length - 1].h : y0;
  },
};

// ---------- Пауза ----------

function pauseItems() {
  if (G.pauseMenu === 'save') {
    const it = ['1', '2', '3'].map(s => ({
      label: '💾 ' + slotName(s), sub: Save.read(s) ? 'Перезаписать: ' + Save.describe(Save.read(s)) : 'пусто',
      act: () => {
        const ok = Save.save(s); Save.save('auto');
        HUD.toast(ok ? `💾 Сохранено: ${slotName(s)}${Missions.cur ? ' (текущее задание не сохраняется)' : ''}` : '⚠ Не удалось сохранить');
        G.pauseMenu = 'main';
      },
    }));
    it.push({ label: '‹ Назад', act: () => { G.pauseMenu = 'main'; } });
    return it;
  }
  if (G.pauseMenu === 'controls') return Controls.items();
  if (G.pauseMenu === 'load') {
    const it = SLOTS.map(s => ({ s, d: Save.read(s) })).filter(o => o.d)
      .map(o => ({ label: '📂 ' + slotName(o.s), sub: Save.describe(o.d), act: () => Game.start(o.d) }));
    if (!it.length) it.push({ label: 'Сохранений пока нет', disabled: true, act() {} });
    it.push({ label: '‹ Назад', act: () => { G.pauseMenu = 'main'; } });
    return it;
  }
  return [
    { label: '▶  Продолжить', hint: 'Esc', act: () => { G.state = 'play'; } },
    { label: '💾  Сохранить', half: true, act: () => { G.pauseMenu = 'save'; } },
    { label: '📂  Загрузить', half: true, act: () => { G.pauseMenu = 'load'; } },
    { label: '🏠  Выйти в меню', sub: 'Игра сохранится', act: () => Game.toTitle() },
  ];
}

function pauseMenuY() { return clamp(H * 0.16, 52, 140); }

// круглые кнопки под меню паузы: звук, камера, управление, баг
function pauseIcons(yTop) {
  const s = clamp(H / 700, 0.6, 1.2), r = Math.round(28 * s + 10), gap = r * 1.1;
  const list = [
    { icon: Sfx.on ? '🔊' : '🔇', label: Sfx.on ? 'Звук' : 'Без звука', act: () => Sfx.toggle() },
    { icon: '🎥', label: ({ locked: 'За машиной', fp: '1-е лицо' })[G.camMode] || 'Сверху', act: () => Game.toggleCam() },
    { icon: '🎮', label: 'Управление', act: () => { G.pauseMenu = 'controls'; } },
    { icon: '🐞', label: 'Баг', act: () => Bugs.report() },
    { icon: '⬇', label: Updater.state === 'available' ? 'Обнова!' : 'Обновить', act: () => Game.checkUpdate() },
  ];
  const tw = list.length * r * 2 + (list.length - 1) * gap;
  return list.map((b, i) => Object.assign(b, { x: W / 2 - tw / 2 + r + i * (r * 2 + gap), y: yTop + r, r }));
}
function pauseIconsY() { return Menu.rects(pauseItems(), pauseMenuY()).slice(-1)[0].y + Menu.rects(pauseItems(), pauseMenuY()).slice(-1)[0].h + 14; }

function updatePause() {
  if (hit('Escape', 'KeyP', 'Backspace')) { if (G.pauseMenu === 'main') G.state = 'play'; else G.pauseMenu = 'main'; return; }
  if (G.pauseMenu === 'main') {
    const c = G.click;
    if (c) { const b = pauseIcons(pauseIconsY()).find(q => Math.hypot(c.x - q.x, c.y - q.y) < q.r * 1.15); if (b) { G.click = null; Sfx.click(); b.act(); return; } }
    if (hit('KeyB')) { Bugs.report(); return; }
    if (hit('KeyV')) { Game.toggleCam(); return; }
    if (hit('KeyN')) { Sfx.toggle(); return; }
    if (hit('KeyU')) { Game.checkUpdate(); return; }
  }
  Menu.run('pause-' + G.pauseMenu, pauseItems(), pauseMenuY());
}

function drawPause(g) {
  g.fillStyle = 'rgba(10,6,12,0.8)'; g.fillRect(0, 0, W, H);
  const s = clamp(H / 700, 0.6, 1.2), y0 = pauseMenuY();
  const title = { main: 'ПАУЗА', save: 'СОХРАНИТЬ В СЛОТ', load: 'ЗАГРУЗИТЬ ИГРУ', controls: 'УПРАВЛЕНИЕ' }[G.pauseMenu];
  g.textAlign = 'center'; g.font = `${Math.round(30 * s + 6)}px ${FONT}`;
  outlined(g, title, W / 2, y0 - 14 * s, '#ff8fc0', '#000', 6);
  let y = Menu.draw(g, pauseItems(), y0) + 22 * s;
  g.textAlign = 'center'; g.font = `${Math.round(14 * s + 3)}px ${FONT}`;
  if (G.pauseMenu === 'main') {
    for (const b of pauseIcons(y - 22 * s + 14)) {
      g.fillStyle = 'rgba(34,28,42,0.95)'; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill();
      g.strokeStyle = '#ff8fc0'; g.lineWidth = 2; g.stroke();
      g.font = `${Math.round(b.r * 0.9)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(b.icon, b.x, b.y + 1);
      g.textBaseline = 'alphabetic'; g.font = `${Math.round(10 * s + 4)}px ${FONT}`; outlined(g, b.label, b.x, b.y + b.r + 14 * s + 2, '#ddd', '#000', 3);
      y = b.y + b.r + 44 * s + 8;
    }
    g.font = `${Math.round(14 * s + 3)}px ${FONT}`;
    const um = Updater.message();
    if (um) for (const l of wrapText(g, um, Math.min(480, W - 32))) { outlined(g, l, W / 2, y, '#ffd54a', '#000', 4); y += 20 * s + 4; }
    if (y < H - 8) outlined(g, `${appVersion()}${BETA ? ' · БЕТА' : ''} · © ${STUDIO}`, W / 2, y, '#bbb', '#000', 4);
  } else if (G.pauseMenu === 'save' && Missions.cur && y < H - 8) {
    outlined(g, 'Сейчас идёт задание — оно не сохранится, придётся взять заново.', W / 2, y, '#ffd54a', '#000', 4);
  }
}

// автосохранение при сворачивании и закрытии
document.addEventListener('visibilitychange', () => { if (document.hidden) Save.save(); });
window.addEventListener('pagehide', () => Save.save());

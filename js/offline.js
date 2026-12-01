'use strict';
// ---------- $winAuto II пока без онлайна ----------
// Заглушка вместо онлайн-модуля первой части: остальной код спрашивает Net.*,
// а тут всегда «никого нет». Онлайн можно будет вернуть отдельным модулем.
const NET_MAX = 10;
const NET_LOBBY = '0000';
const NET_PHRASES = ['Привет! 👋', 'Погнали!', 'ХА-ХА 🐷', 'Пока!'];
const Net = {
  players: {}, chat: [], lobby: [], room: null, connected: false, open: false,
  state: 'off', name: 'Свин', db: null,
  configured() { return false; },
  init() { return false; },
  update() {},
  draw() {},
  punch() { return false; },
  sendEvent() {},
  sendChat() {},
  sendMoney() { return false; },
  count() { return 0; },
  richest() { return null; },
  colorOf() { return '#ffb3c6'; },
};

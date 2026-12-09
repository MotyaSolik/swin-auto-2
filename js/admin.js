'use strict';
// ---------- Права админа ----------
// Админ — владелец ника «admin» (ник за аккаунтом закрепляет база, nicks2/admin = uid владельца).
// Подделать нельзя: правила базы не дают занять чужой ник и не дают подписать событие чужим uid.

const ADMIN_NICK = 'admin';
const ADMIN_CARS = ['heli', 'sports', 'police', 'gang', 'sausage', 'truck', 'van', 'taxi', 'pickup', 'sedan', 'compact'];

// ---------- Роли: админ выдаёт игрокам с аккаунтом надпись над ником (roles2/<uid>) ----------
const ROLE_PRESETS = [['VIP', '#ffd54a'], ['Модератор', '#7CFF6B'], ['Легенда', '#c792ff'], ['Тестер', '#4fc3ff'], ['Новичок', '#bbbbbb'], ['Бандит', '#ff5c7a']];
const Roles = {
  map: {}, listening: false,
  db() { return (Net.db || (Net.init() && Net.db)) || (AccountFirebase.init() && AccountFirebase.db) || null; },
  listen() {
    const db = this.db();
    if (this.listening || !db) return;
    this.listening = true;
    const r = db.ref('roles2');
    const put = s => {
      const mine = Account.user && s.key === Account.user.uid, old = this.map[s.key], v = s.val();
      if (v) this.map[s.key] = v; else delete this.map[s.key];
      if (mine && v && (!old || old.t !== v.t)) HUD.big('НОВАЯ РОЛЬ', `Админ выдал тебе роль «${v.t}»`, v.c || '#ffd54a', 3.5);
    };
    r.on('child_added', put); r.on('child_changed', put);
    r.on('child_removed', s => { delete this.map[s.key]; });
  },
  of(uid) { return uid ? this.map[uid] || null : null; },
  mine() { return Account.user ? this.of(Account.user.uid) : null; },
  set(uid, t, c) {
    if (!Admin.me() || !uid) return;
    const db = this.db(); if (!db) return;
    const ref = db.ref('roles2/' + uid);
    (t ? ref.set({ t: String(t).slice(0, 20), c }) : ref.remove())
      .then(() => HUD.toast(t ? `🏷 Роль «${t}» выдана` : '🏷 Роль снята'))
      .catch(e => HUD.toast('⚠ ' + accError(e)));
  },
};

// ---------- Баг-репорты от тестеров (bugs2): пишут все, читает и удаляет только админ ----------
const Bugs = {
  list: [], loading: false, err: '', sel: null,
  db() { return Roles.db(); },
  report() {
    TextInput.ask({
      title: '🐞 Что сломалось?', max: 300, min: 3, placeholder: 'Опиши баг: что делал и что пошло не так',
      done: t => {
        const db = this.db();
        if (!db) { HUD.toast('⚠ Нет связи — отправь позже'); return; }
        const o = playerPos();
        const rep = { m: t, n: String((Account.user && Account.user.nick) || Net.name || 'Гость').slice(0, 20), v: appVersion().replace('Версия ', '').slice(0, 20),
          x: Math.round(o.x), y: Math.round(o.y), car: P.car ? P.car.model : '', st: Police.stars(), mis: Missions.cur ? Missions.cur.def.title.slice(0, 30) : '',
          t: firebase.database.ServerValue.TIMESTAMP };
        if (Account.user) rep.uid = Account.user.uid;
        db.ref('bugs2').push(rep);
        HUD.big('СПАСИБО!', 'Отчёт о баге отправлен админу', '#7CFF6B', 2.5); Sfx.jingle(true);
      },
    });
  },
  async load() {
    const db = this.db(); if (!db) { this.err = 'Нет связи'; return; }
    this.loading = true; this.err = '';
    try {
      const s = await db.ref('bugs2').once('value'), v = s.val() || {};
      this.list = Object.keys(v).map(k => Object.assign({ id: k }, v[k])).sort((a, b) => (b.t || 0) - (a.t || 0));
    } catch (e) { this.err = accError(e); }
    this.loading = false;
  },
  remove(id) { const db = this.db(); if (db) db.ref('bugs2/' + id).remove().catch(e => HUD.toast('⚠ ' + accError(e))); this.list = this.list.filter(b => b.id !== id); },
  when(t) { const d = new Date(t || 0); return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); },
  items(Ph) {
    if (this.sel) {
      const b = this.sel, it = [];
      for (const l of (b.m || '').match(/.{1,42}(\s|$)|.{42}/g) || ['']) it.push({ label: l.trim(), act() {} });
      it.push({ label: `👤 ${b.n} · ${b.v || '?'} · ${this.when(b.t)}`, sub: `x ${b.x}, y ${b.y}${b.car ? ' · ' + b.car : ''}${b.st ? ' · ★' + b.st : ''}${b.mis ? ' · ' + b.mis : ''}`, act() {} });
      it.push({ label: '🧭 Телепорт на место бага', act: () => { Admin.teleport(b.x, b.y); Ph.close(); } });
      it.push({ label: '🗑 Удалить отчёт', color: '#7a2a2a', act: () => { this.remove(b.id); this.sel = null; } });
      it.push({ label: '‹ К списку', act: () => { this.sel = null; } });
      return it;
    }
    const it = [{ label: '🔄 Обновить', sub: this.loading ? 'Загружаю...' : this.err || `Отчётов: ${this.list.length}`, act: () => this.load() }];
    for (const b of this.list) it.push({ label: '🐞 ' + (b.m || '').slice(0, 34), sub: `${b.n} · ${this.when(b.t)}`, act: () => { this.sel = b; Ph.sel = 0; } });
    return it;
  },
};

// ---------- Малые админы (модераторы): mods2/<uid> = ник; назначает и снимает только админ ----------
const Mods = {
  map: {}, listening: false,
  listen() {
    const db = Roles.db();
    if (this.listening || !db) return;
    this.listening = true;
    const r = db.ref('mods2');
    const put = s => {
      const was = !!this.map[s.key]; this.map[s.key] = s.val() || true;
      if (Account.user && s.key === Account.user.uid && !was) { HUD.big('🔰 МАЛЫЙ АДМИН', 'Админ выдал тебе права модератора. Панель — в телефоне', '#4fc3ff', 4); Support.start(); }
    };
    r.on('child_added', put); r.on('child_changed', put);
    r.on('child_removed', s => { delete this.map[s.key]; if (Account.user && s.key === Account.user.uid) HUD.toast('🔰 Права малого админа сняты'); });
  },
  has(uid) { return !!uid && !!this.map[uid]; },
  set(uid, nick, on) {
    if (!Admin.me() || !uid) return;
    const db = Roles.db(); if (!db) return;
    const ref = db.ref('mods2/' + uid);
    (on ? ref.set(String(nick).slice(0, 20)) : ref.remove())
      .then(() => HUD.toast(on ? `🔰 ${nick} теперь малый админ` : `🔰 ${nick} больше не малый админ`))
      .catch(e => HUD.toast('⚠ ' + accError(e)));
  },
};

const Admin = {
  uid: null,          // uid админа (знают все — нужно, чтобы проверять его команды в онлайне)
  god: false, noCops: false,

  // кто админ: читаем, за кем закреплён ник admin
  async load() {
    try {
      if (!AccountFirebase.init()) return;
      const s = await AccountFirebase.db.ref('nicks2/' + ADMIN_NICK).once('value');
      this.uid = s.val() || null;
    } catch (e) { /* без сети — админ неизвестен */ }
  },
  me() { return !!(Account.user && Account.user.verified && this.uid && Account.user.uid === this.uid); },
  isAdminUid(uid) { return !!uid && uid === this.uid; },
  // малый админ: подтверждённый аккаунт из списка mods2
  mod() { return !!(Account.user && Account.user.verified && Mods.has(Account.user.uid)) && !this.me(); },
  staff() { return this.me() || this.mod(); },
  isStaffUid(uid) { return this.isAdminUid(uid) || Mods.has(uid); },

  tick() {
    if (!this.me()) { this.god = this.noCops = false; return; }
    if (this.god) { P.hp = 100; if (P.car && P.car.state === 'ok') P.car.hp = Math.max(P.car.hp, P.car.m.hp * 0.6); }
    if (this.noCops && Police.wanted > 0) Police.clearWanted();
  },

  where() { return playerPos(); },
  teleport(x, y) {
    const t = World.nearestTile(x, y, P.car ? [TL.ROAD] : [TL.WALK, TL.ROAD, TL.PARK, TL.SAND]);
    if (P.car) { P.car.x = t.x; P.car.y = t.y; P.car.vx = P.car.vy = 0; } else { P.x = t.x; P.y = t.y; P.vx = P.vy = 0; }
    G.cam.x = t.x; G.cam.y = t.y;
    HUD.toast('🛡 Телепорт');
  },
  spawnCar(model) {
    const o = this.where(), r = World.nearestTile(o.x + 60, o.y, [TL.ROAD]);
    const c = new Car(model, r.x, r.y, 0); c.mine = true;
    for (const q of G.cars) if (q !== P.car && d2(q.x, q.y, c.x, c.y) < 60 * 60) q.dead = true;
    G.cars.push(c);
    if (P.car) { const old = P.car; Game.exitCar(true); old.dead = true; }
    Game.enterCar(c);
    HUD.toast('🛡 ' + c.m.name);
  },

  // ---------- онлайн ----------
  kick(id) { Net.sendEvent(id, 'kick', {}); HUD.toast('🛡 Игрок выгнан: ' + (Net.players[id] || {}).n); },
  announce(text) {
    for (const id in Net.players) Net.sendEvent(id, 'ann', { m: text });
    this.showAnn(text, !this.me());
  },
  showAnn(text, mod) { HUD.big(mod ? '🔰 МОДЕРАТОР' : '🛡 ADMIN', String(text).slice(0, 80), mod ? '#4fc3ff' : '#ff5050', 4.5); Sfx.jingle(true); },

  // команды от админа: выполняем, только если событие подписано uid админа
  onEvent(e) {
    if (!this.isStaffUid(e.auid)) return true;   // подделка — молча игнорируем
    if (this.me() && !this.isAdminUid(e.auid) && (e.k === 'kick' || e.k === 'tpme')) return true;   // модератор не командует админом
    if (e.k === 'kick') { Net.leave(); HUD.big('ТЕБЯ ВЫГНАЛИ', 'Админ выгнал тебя из комнаты', '#ff5050', 4); return true; }
    if (e.k === 'ann') { this.showAnn(e.m || '', !this.isAdminUid(e.auid)); return true; }
    if (e.k === 'pcall') { if (G.state === 'play' && !G.over) Calls.ring(Calls.copCaller(e.nick, Number(e.w), e.wid)); return true; }
    if (e.k === 'tpme') { if (G.state === 'play') this.teleport(Number(e.x) || 0, Number(e.y) || 0); return true; }
    return true;
  },

  // ППС звонит всем в комнате и спрашивает про самого разыскиваемого
  copCallAll() {
    const w = Calls.wanted();
    if (!w) { HUD.toast('🚓 Никто не в розыске'); return; }
    let n = 0;
    for (const id in Net.players) if (id !== w.id) { Net.sendEvent(id, 'pcall', { nick: w.n, w: w.w, wid: w.id }); n++; }
    HUD.toast(`🚓 ППС звонит ${n} игрокам про ${w.n}`);
  },

  // ---------- пункты админ-панели в телефоне ----------
  // урезанная панель малого админа: порядок в онлайне, баги и поддержка — без денег, бессмертия и ролей
  modItems(Ph) {
    const it = [
      { label: '🔰 Ты — малый админ', sub: 'Кик, объявления, телепорт к игрокам, баг-репорты, ответы в Dodo', act() {} },
      { label: `🐞 Баг-репорты${Bugs.list.length ? ' (' + Bugs.list.length + ')' : ''}`, sub: 'Что пишут тестеры', color: '#7a4a10', act: () => { Bugs.sel = null; Bugs.load(); Ph.screen = 'adminBugs'; Ph.sel = 0; } },
    ];
    if (!Net.room) { it.push({ label: 'Зайди в онлайн', sub: 'Кик и объявления работают в комнате или «Общем мире»', act() {} }); return it; }
    it.push({ label: '📢 Объявление всей комнате', act: () => TextInput.ask({ title: 'Объявление модератора', max: 80, done: t => this.announce(t) }) });
    for (const id in Net.players) {
      const p = Net.players[id];
      if (this.isAdminUid(p.uid)) continue;   // админа не трогаем
      it.push({ label: '👢 Выгнать: ' + p.n, face: p.color, act: () => this.kick(id) });
      it.push({ label: '🧲 Притянуть к себе: ' + p.n, face: p.color, act: () => { const o = this.where(); Net.sendEvent(id, 'tpme', { x: Math.round(o.x), y: Math.round(o.y) }); HUD.toast('🔰 ' + p.n + ' летит к тебе'); } });
      it.push({ label: '🚀 Телепорт к: ' + p.n, face: p.color, act: () => { this.teleport(p.rx, p.ry); Ph.close(); } });
    }
    return it;
  },

  items(Ph) {
    if (!this.me()) return this.mod() ? this.modItems(Ph) : [];
    const it = [
      { label: `🐞 Баг-репорты${Bugs.list.length ? ' (' + Bugs.list.length + ')' : ''}`, sub: 'Что пишут тестеры', color: '#7a4a10', act: () => { Bugs.sel = null; Bugs.load(); Ph.screen = 'adminBugs'; Ph.sel = 0; } },
      { label: `🛡 Бессмертие: ${this.god ? 'ВКЛ' : 'выкл'}`, sub: 'Здоровье не кончается', act: () => { this.god = !this.god; } },
      { label: `🚓 Без копов: ${this.noCops ? 'ВКЛ' : 'выкл'}`, sub: 'Розыск всегда 0', act: () => { this.noCops = !this.noCops; Police.clearWanted(); } },
      { label: '💰 +$10 000', act: () => { P.money += 10000; Sfx.cash(); } },
      { label: '📞 Позвонить мне (тест)', act: () => setTimeout(() => Calls.ring(pick(CALLERS)), 300) },
      { label: '🚓 Звонок ППС мне (тест)', sub: '«Видели ли вы его?»', act: () => { const w = Calls.wanted(); setTimeout(() => Calls.ring(w ? Calls.copCaller(w.n, w.w, w.id) : Calls.copCaller('Хрюндель', 3, '')), 300); } },
      { label: '💰 +$100 000', act: () => { P.money += 100000; Sfx.cash(); } },
      { label: '⭐ Дать 5 звёзд', sub: 'Проверить погоню', act: () => { this.noCops = false; Police.crime(0, 5); } },
      { label: '🧹 Снять розыск', act: () => Police.clearWanted() },
      { label: '🚗 Машина рядом', sub: 'Любая модель', act: () => { Ph.screen = 'adminCars'; Ph.sel = 0; } },
      { label: '🧭 Телепорт к метке GPS', sub: Ph.waypoint ? Ph.waypoint.name : 'Сначала поставь метку в GPS', act: () => { if (Ph.waypoint) { this.teleport(Ph.waypoint.x, Ph.waypoint.y); Ph.close(); } } },
      { label: '📜 Выбрать миссию сюжета', act: () => { Ph.screen = 'adminStory'; Ph.sel = 0; } },
      { label: '✅ Засчитать текущее задание', sub: Missions.cur ? Missions.cur.def.title : 'Нет задания', act: () => { if (Missions.cur) { Missions.complete(); Ph.close(); } } },
      { label: `🌗 Время: ${(() => { const h = R3D.hours(); return String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0'); })()} → +6 ч`, sub: 'Только у тебя', act: () => { R3D.timeShift = (R3D.timeShift + 6) % 24; } },
      { label: `🎄 Новый год: ${NY.on() ? 'ВКЛ' : 'выкл'}`, sub: 'Включить/выключить праздник (только у тебя)', act: () => { NY.force = !NY.on(); } },
      { label: `🌦 Погода: ${Weather.name()} → следующая`, sub: 'Только у тебя', act: () => { Weather.shift++; } },
      { label: '❤ Полное здоровье и броня', act: () => { P.hp = 100; P.armor = 100; if (P.car) P.car.hp = P.car.m.hp; } },
      { label: '🔫 Всё оружие', act: () => { for (const k in WEAPONS) G.weapons.owned[k] = true; HUD.toast('🛡 Всё оружие твоё'); } },
    ];
    for (const uid in Mods.map) it.push({ label: '🔰 Малый админ: ' + (typeof Mods.map[uid] === 'string' ? Mods.map[uid] : uid.slice(0, 6)), sub: 'Нажми — снять права', act: () => Mods.set(uid, Mods.map[uid], false) });
    it.push({ label: '🏷 Моя роль', sub: (Roles.mine() || {}).t || 'нет', act: () => { this.roleFor = { uid: Account.user.uid, n: Account.user.nick }; Ph.screen = 'adminRole'; Ph.sel = 0; } });
    if (Net.room) {
      it.push({ label: '🚓 ППС: обзвонить всех про розыск', sub: (() => { const w = Calls.wanted(); return w ? `Про ${w.n} ${'★'.repeat(w.w)}` : 'Сейчас никто не в розыске'; })(), act: () => this.copCallAll() });
      it.push({ label: '📢 Объявление всей комнате', act: () => TextInput.ask({ title: 'Объявление от админа', max: 80, done: t => this.announce(t) }) });
      for (const id in Net.players) {
        const p = Net.players[id];
        it.push(p.uid ? { label: '🏷 Роль: ' + p.n, sub: (Roles.of(p.uid) || {}).t || 'нет роли', face: p.color, act: () => { this.roleFor = { uid: p.uid, n: p.n }; Ph.screen = 'adminRole'; Ph.sel = 0; } }
          : { label: '🏷 Роль: ' + p.n, sub: 'гость — роль только с аккаунтом', face: p.color, act() {} });
        if (p.uid) it.push(Mods.has(p.uid) ? { label: '🔰 Снять малого админа: ' + p.n, face: p.color, act: () => Mods.set(p.uid, p.n, false) } : { label: '🔰 Сделать малым админом: ' + p.n, sub: 'Кик, объявления, баги, ответы в Dodo', face: p.color, act: () => Mods.set(p.uid, p.n, true) });
        it.push({ label: '👢 Выгнать: ' + p.n, face: p.color, act: () => this.kick(id) });
        it.push({ label: '🧲 Притянуть к себе: ' + p.n, face: p.color, act: () => { const o = this.where(); Net.sendEvent(id, 'tpme', { x: Math.round(o.x), y: Math.round(o.y) }); HUD.toast('🛡 ' + p.n + ' летит к тебе'); } });
        it.push({ label: '🚀 Телепорт к: ' + p.n, face: p.color, act: () => { this.teleport(p.rx, p.ry); Ph.close(); } });
      }
    }
    return it;
  },
  roleItems(Ph) {
    const tg = this.roleFor; if (!tg) return [];
    const done = () => { Ph.screen = 'admin'; Ph.sel = 0; };
    const it = ROLE_PRESETS.map(([t, c]) => ({ label: t, sub: 'для ' + tg.n, color: shade(c, -0.45), act: () => { Roles.set(tg.uid, t, c); done(); } }));
    it.push({ label: '✏️ Своя роль…', sub: 'до 20 символов', act: () => TextInput.ask({ title: 'Роль для ' + tg.n, max: 20, min: 2, done: t => { Roles.set(tg.uid, t, '#ff8fc0'); done(); } }) });
    it.push({ label: '✖ Снять роль', act: () => { Roles.set(tg.uid, null); done(); } });
    return it;
  },
  carItems(Ph) { return ADMIN_CARS.map(m => ({ label: MODELS[m].name, act: () => { this.spawnCar(m); Ph.close(); } })); },
  storyItems(Ph) {
    return STORY.map((s, i) => ({ label: `${i + 1}. ${s.title}`, sub: i === Missions.storyIdx ? 'текущая' : '', act: () => {
      if (Missions.cur) Missions.fail('Админ сменил миссию');
      Missions.storyIdx = i; Save.save(); HUD.toast(`🛡 Следующая миссия: ${s.title}`); Ph.close();
    } }));
  },
};

// ---------- Поддержка в Dodo: любой игрок пишет «🛡 Админу», админ отвечает из своего Dodo ----------
// Работает без онлайн-комнаты — нужна только связь с базой. Ветка support2/<Dodo ID игрока>/msgs.
const Support = {
  listening: false, adm: false, threads: {},
  db() { return Roles.db(); },
  key() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
  nick() { return String((Account.user && Account.user.nick) || Net.name || 'Игрок').slice(0, 20); },

  start() {
    const db = this.db();
    if (!db) return;
    if (!this.listening) {
      this.listening = true;
      db.ref('support2/' + Dodo.myId() + '/msgs').limitToLast(30).on('child_added', s => this.onMsg(Dodo.myId(), s.key, s.val(), false));
    }
    if (Admin.staff() && !this.adm) {
      this.adm = true;
      db.ref('support2').on('child_added', s => this.watch(s.key), () => { this.adm = false; });
    }
  },
  watch(tid) {
    if (this.threads[tid] || tid === Dodo.myId()) return;
    this.threads[tid] = true;
    this.db().ref('support2/' + tid + '/msgs').limitToLast(30).on('child_added', s => this.onMsg(tid, s.key, s.val(), true));
  },

  // чат «🛡 Админ» есть у каждого игрока (кроме самого админа)
  ensure() {
    const d = Dodo.data();
    if (Admin.staff()) { delete d.chats.adm; return; }
    if (!d.chats.adm) d.chats.adm = { name: '🛡 Админ', face: '#d83030', support: true, msgs: [{ me: false, text: 'Нашёл баг или есть вопрос? Пиши сюда — админ ответит, даже если ты не в онлайне.', t: Date.now() }] };
  },

  onMsg(tid, key, v, asAdmin) {
    if (!v || !v.m) return;
    const d = Dodo.data(), id = asAdmin ? 'sup' + tid : 'adm';
    if (!asAdmin) this.ensure();
    if (asAdmin && !d.chats[id]) d.chats[id] = { name: '📨 ' + (v.w === 'u' ? v.n : 'Игрок') + ' · ' + tid, face: '#ffb020', support: true, sid: tid, msgs: [] };
    const c = d.chats[id]; if (!c) return;
    c.keys = c.keys || [];
    if (c.keys.includes(key)) return;
    c.keys.push(key); if (c.keys.length > 80) c.keys.shift();
    if (asAdmin && v.w === 'u' && v.n) c.name = '📨 ' + String(v.n).slice(0, 16) + ' · ' + tid;
    const mine = asAdmin ? v.w === 'a' : v.w === 'u';
    if (mine) { c.msgs.push({ me: true, text: String(v.m).slice(0, 200), t: v.t || Date.now() }); if (c.msgs.length > 40) c.msgs.shift(); return; }
    Dodo.answer(id, String(v.m).slice(0, 200));
  },

  send(chatId, text) {
    const db = this.db();
    if (!db) { Dodo.answer(chatId, '⚠ Нет связи с сервером — отправь позже.'); return; }
    const c = Dodo.data().chats[chatId], tid = chatId === 'adm' ? Dodo.myId() : c && c.sid;
    if (!tid) return;
    const k = this.key(); c.keys = c.keys || []; c.keys.push(k);
    const msg = { w: chatId === 'adm' ? 'u' : 'a', m: String(text).slice(0, 200), n: this.nick(), t: firebase.database.ServerValue.TIMESTAMP };
    if (Account.user) msg.uid = Account.user.uid;
    db.ref('support2/' + tid + '/msgs/' + k).set(msg).catch(e => Dodo.answer(chatId, '⚠ Не отправлено: ' + accError(e)));
  },
};

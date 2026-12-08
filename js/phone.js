'use strict';
// ---------- Телефон «Хрюкси Z» (вторая часть) ----------
const PHONE_APPS = [
  { id: 'contacts', name: 'Контакты', icon: '📞', color: '#3fbf6a' },
  { id: 'sms', name: 'Сообщения', icon: '💬', color: '#3f8cff' },
  { id: 'gps', name: 'GPS', icon: '🧭', color: '#ff9a3c' },
  { id: 'bank', name: 'Хрю-Банк', icon: '🐷', color: '#ff6fa8' },
  { id: 'ach', name: 'Достижения', icon: '🏆', color: '#e0a82e' },
  { id: 'dodo', name: 'Dodo', icon: '🦤', color: '#ff7a1a' },
  { id: 'online', name: 'Онлайн', icon: '🌐', color: '#2fa4ff' },
  { id: 'delivery', name: 'Доставка', icon: '🚚', color: '#00acc1' },
  { id: 'biz', name: 'Бизнесы', icon: '💼', color: '#c9a227' },
  { id: 'music', name: 'Музыка', icon: '🎵', color: '#3fbf6a' },
  { id: 'admin', name: 'Админ', icon: '🛡', color: '#d83030' },
  { id: 'settings', name: 'Настройки', icon: '⚙️', color: '#8a8296' },
];

// приложения телефона: «Админ» видит только админ
const phoneApps = () => PHONE_APPS.filter(a => a.id !== 'admin' || Admin.staff());

const busyReply = 'Ты уже занят делом. Сначала закончи задание (или брось его: Backspace).';

const PHONE_CONTACTS = [
  { name: TXT.boss, sub: TXT.bossSub, face: '#f4a6b8', call() {
    if (Missions.cur) return { text: 'Ветчина: «' + busyReply + '»' };
    if (Missions.storyIdx >= STORY.length) return { text: 'Ветчина: «Порт наш, Боров! Теперь зарабатывай сам.»' };
    return { text: 'Ветчина: «Есть дело. Слушай...»', then() { Phone.close(); Missions.openGiver(GIVERS[0]); } };
  } },
  { name: TXT.contactsExtra.bacon, sub: TXT.contactsExtra.baconSub, face: '#e892a6', call() { return { text: pick(TXT.contactsExtra.baconCalls) }; } },
  { name: 'Механик Шкворень', sub: 'Починит тачку на месте · $300', face: '#c9a227', call() {
    const c = P.car;
    if (!c) return { text: 'Шкворень: «Чинить-то что? Ты ж пешком.»' };
    if (c.state !== 'ok') return { text: 'Шкворень: «Она горит! Беги оттуда!»' };
    if (c.hp >= c.m.hp) return { text: 'Шкворень: «Тачка целая, не трать мои нервы.»' };
    if (P.money < 300) return { text: 'Шкворень: «Без $300 даже гайку не подкручу.»' };
    P.money -= 300; c.hp = c.m.hp; Sfx.cash(); Save.save();
    return { text: 'Шкворень примчался и всё подкрутил. −$300' };
  } },
  { name: 'Адвокат Свинкин', sub: 'Снимет 1 звезду розыска · $500', face: '#5b8cff', call() {
    if (Missions.cur) return { text: '📵 Абонент не отвечает. Во время дел Свинкин трубку не берёт.' };
    const hint = Math.random() < 0.1 ? ' Кстати, мой ID в Dodo — 4343. Пишите туда.' : '';
    if (hint) Dodo.learn(false);
    const r = this.lawyerCall();
    return { text: r + hint };
  }, lawyerCall() {
    const s = Police.stars();
    if (s >= 6) return 'Свинкин: «Радужная звезда? Тут я бессилен — это уже правительство. Бегите!»';
    if (s === 0) return 'Свинкин: «Вас никто не ищет. Пока что.»';
    if (P.money < 500) return 'Свинкин: «Мои услуги стоят $500. Приходите, когда разбогатеете.»';
    P.money -= 500; Sfx.cash(); Save.save();
    if (s - 1 <= 0) Police.clearWanted(); else { Police.wanted = s - 1; Police.calm = 0; }
    return `Свинкин: «Я договорился. Звёзд стало ${Math.max(0, s - 1)}.» −$500`;
  } },
  { name: TXT.taxiName, sub: 'Взять смену таксиста', face: '#ffd23f', call() {
    if (Missions.cur) return { text: 'Диспетчер: «' + busyReply + '»' };
    return { text: TXT.taxiBoss + ': «Клиент уже ждёт, адрес на карте!»', then() { Phone.close(); Missions.start(taxiJob()); } };
  } },
  { name: TXT.foodName, sub: 'Развезти 3 шаурмы', face: '#ff7a1a', call() {
    if (Missions.cur) return { text: TXT.foodBoss + ': «' + busyReply + '»' };
    return { text: TXT.foodBoss + ': «Шаурма уже в пути к тебе, адреса на карте. Бегом!»', then() { Phone.close(); Missions.start(pizzaJob()); } };
  } },
  { name: TXT.raceBoss, sub: TXT.raceName, face: '#3fc8ff', call() {
    if (Missions.cur) return { text: TXT.raceBoss + ': «' + busyReply + '»' };
    return { text: TXT.raceBoss + ': «Жду на старте в доках, метка на карте!»', then() { Phone.close(); Missions.start(raceJob()); } };
  } },
  { name: 'Авто «Свинокар»', sub: 'Пригнать Фаршрари 488 · $1 500', face: '#e74c3c', call() {
    if (P.money < 1500) return { text: 'Менеджер: «Фаршрари стоит $1 500. Денег нет — до свидания.»' };
    const o = playerPos();
    const p = World.randomRoadPoint(o.x, o.y, 150, 450);
    const s = World.snapLane(p.x, p.y, 0) || { x: p.x, y: p.y, dir: 0 };
    const c = new Car('sports', s.x, s.y, (s.dir || 0) * Math.PI / 2);
    if (carHitsWorld(c, c.x, c.y, c.a)) return { text: 'Менеджер: «Не могу подъехать, тут тесно. Выйди на дорогу пошире.»' };
    c.parked = true; G.cars.push(c);
    P.money -= 1500; Sfx.cash(); Save.save();
    Phone.waypoint = { x: c.x, y: c.y, name: 'Фаршрари 488', car: c };
    return { text: 'Менеджер: «Фаршрари ждёт рядом, метка на карте. Приятной езды!» −$1 500' };
  } },
];

const Phone = {
  screen: 'home', sel: 0, msgs: [], unread: 0, waypoint: null, call: null, scroll: 0,

  open() {
    if (G.over) return;
    G.state = 'phone'; this.screen = 'home'; this.sel = 0; this.call = null; G.click = null;
    Sfx.click();
  },
  close() { if (G.state === 'phone') G.state = 'play'; this.call = null; },

  // opts: { fromId, color, mine }
  sms(from, text, opts = {}) {
    this.msgs.unshift(Object.assign({ from, text, t: Date.now(), unread: !opts.mine }, opts));
    if (this.msgs.length > 30) this.msgs.pop();
    if (opts.mine) return;
    this.unread++;
    HUD.toast(`📱 SMS от ${from}`);
    if (opts.fromId) HUD.say(`✉️ ${from}: ${text}`, opts.color || '#4fc3ff', 4);
    Sfx.tone(1320, 0.08, 'sine', 0.06); Sfx.tone(1760, 0.12, 'sine', 0.06, null, 0.1);
  },

  places() {
    const L = [['bacon', 'Закусочная Ветчины'], ['factory', 'Мясокомбинат'], ['pier', 'Причал №5'], ['heli', 'Вертолётная площадка'], ['nytree', '🎄 Ёлка и Дед Хрюроз'], ['nygift', '🎁 Ближайший подарок'], ['carshop', 'Автосалон «Хрю-Моторс»'], ['clothes', 'Бутик «Хрю-Шик»'], ['wash', 'Автомойка'], ['club', 'Клуб «Свиная Отбивная»'], ['prison', 'Тюрьма «Свинарник»'], ['paint', 'Хрю-Покраска (ближайшая)'], ['scrap', 'Хрюк-Утиль'], ['bank', 'Портовый Банк'],
      ['taxi', 'Такси «Якорь»'], ['pizza', 'Шаурма'], ['race', 'Старт гонок в доках'], ['arcade', 'Игротека'], ['home', 'Твой гараж'], ['lawyer', 'Адвокат Свинкин'], ['gunshop', 'Хрю-Ствол'], ['hospital', 'Больница'], ['police', 'Участок ППС']];
    return L.map(([id, name]) => ({ id, name, p: id === 'paint' ? nearestPaint() : id === 'nytree' ? (NY.on() ? NY.tree : null) : id === 'nygift' ? NY.nearestGift() : World.places[id] })).filter(x => x.p);
  },

  // элементы текущего экрана: { label, sub, icon, color, act }
  items() {
    switch (this.screen) {
      case 'home': return phoneApps().map(a => ({ label: a.name, icon: a.icon, color: a.color, badge: a.id === 'sms' ? this.unread : a.id === 'dodo' ? Dodo.unread() : 0, act: () => this.app(a.id) }));
      case 'delivery': return Delivery.items();
      case 'biz': return Biz.items();
      case 'music': {
        const L = MyMusic.list.length ? MyMusic.list : MyMusic.load();
        const it = [
          { label: '➕ Добавить песни', sub: 'mp3 из памяти телефона', color: '#1f6a3a', act: () => MyMusic.pick() },
          { label: Radio.st === MY_ST ? '⏹ Выключить «Мою музыку»' : '▶ Включить «Мою музыку»', sub: P.car ? 'играет в машине' : 'сядь в машину, чтобы слушать',
            act: () => { if (!P.car) { HUD.toast('🚗 Радио играет в машине'); return; } Radio.set(Radio.st === MY_ST ? -1 : MY_ST); } },
        ];
        L.forEach((n, i) => it.push({ label: (Radio.st === MY_ST && Radio.cur && Radio.cur[0] === n ? '🔊 ' : '🎵 ') + MyMusic.title(n), sub: 'нажми — удалить', act: () => { MyMusic.remove(n); HUD.toast('🗑 Удалено: ' + MyMusic.title(n)); } }));
        if (!L.length) it.push({ label: 'Песен пока нет', sub: 'Скачай mp3 на телефон и добавь сюда', act() {} });
        return it;
      }
      case 'admin': return Admin.staff() ? Admin.items(this) : [];
      case 'adminCars': return Admin.carItems(this);
      case 'adminStory': return Admin.storyItems(this);
      case 'adminRole': return Admin.roleItems(this);
      case 'adminBugs': return Bugs.items(this);
      case 'contacts': return PHONE_CONTACTS.map(c => ({ label: c.name, sub: c.sub, face: c.face, act: () => this.dial(c) }));
      case 'gps': {
        const it = this.places().map(pl => ({ label: pl.name, sub: Math.round(dist(playerPos().x, playerPos().y, pl.p.x, pl.p.y) / 8) + ' м', act: () => {
          this.waypoint = { x: pl.p.x, y: pl.p.y, name: pl.name }; HUD.toast('🧭 Метка: ' + pl.name); this.close();
        } }));
        if (this.waypoint) it.unshift({ label: '✖ Убрать метку', sub: this.waypoint.name, act: () => { this.waypoint = null; HUD.toast('🧭 Метка убрана'); } });
        return it;
      }
      case 'online': {
        if (Net.room) { this.screen = 'room'; return this.items(); }
        if (!Net.configured()) return [{ label: 'Онлайн пока не подключён', sub: 'Нужна база Firebase', act() {} }];
        Net.init();
        if (Net.state === 'joining') return [{ label: 'Подключаюсь...', sub: 'Секунду', act() {} }];
        const it = [
          { label: '🐷 Ник: ' + Net.name, sub: 'Нажми, чтобы вписать свой', act: () => askNick() },
          { label: '🌍 Общий мир', sub: 'Все игроки в одном Порт-Окороке (до ' + NET_WORLD_MAX + ')', color: '#1f8a5a', act: () => Net.join(NET_WORLD, false, false) },
          { label: '📋 Список комнат', sub: 'Открытые комнаты других игроков', act: () => { this.screen = 'lobby'; this.sel = 0; Net.lobby = []; Net.fetchLobby(); } },
          { label: '➕ Открытая комната', sub: 'Видна всем в списке комнат', act: () => Net.join(null, true, true) },
          { label: '🔒 Закрытая комната', sub: 'Только для тех, кому дашь код', act: () => Net.join(null, true, false) },
          { label: '🔢 Войти по коду', sub: 'Код из 4 цифр от друга', act: () => { this.screen = 'keypad'; this.keypadFor = 'room'; this.code = ''; this.sel = 0; } },
        ];
        if (Net.state === 'error') it.unshift({ label: '⚠ ' + Net.err, color: '#7a3a3a', act: () => { Net.state = 'off'; } });
        return it;
      }
      case 'keypad': return ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map(k => ({
        label: k, color: k === '✓' ? '#2fa45a' : k === '⌫' ? '#7a3a3a' : '#3a3346',
        act: () => {
          this.code = this.code || '';
          if (k === '⌫') this.code = this.code.slice(0, -1);
          else if (k === '✓') { if (this.code.length === 4) this.keypadDone(); }
          else if (this.code.length < 4) this.code += k;
        },
      }));
      case 'room': {
        if (!Net.room) { this.screen = 'online'; return this.items(); }
        const o = playerPos();
        const it = [...OnlineFun.items(), { label: Net.room === NET_WORLD ? '🌍 Общий мир' : `${Net.open ? '📋' : '🔒'} Комната ${Net.room}`, sub: `Игроков: ${Net.count()}/${Net.room === NET_WORLD ? NET_WORLD_MAX : NET_MAX} · ${Net.open ? 'открытая' : 'по коду'} · ${Net.connected ? 'на связи' : 'нет связи...'}`, act() {} }];
        // денежный топ: все игроки комнаты, включая меня, по убыванию денег
        const rich = Net.richest();
        const list = Object.keys(Net.players).map(id => ({ id, p: Net.players[id], m: Net.players[id].m || 0 }));
        list.push({ id: 'me', m: Math.floor(P.money) });
        list.sort((a, b) => b.m - a.m);
        list.forEach((e, k) => {
          const crown = e.id === rich ? '👑 ' : `${k + 1}. `;
          if (e.id === 'me') it.push({ label: crown + Net.name + ' (ты)', face: '#ffb3c6', sub: fmtMoney(e.m), act() {} });
          else it.push({ label: crown + e.p.n, face: e.p.color, sub: `${fmtMoney(e.m)} · ${Math.round(dist(o.x, o.y, e.p.rx, e.p.ry) / 8)} м${e.p.car ? ' · за рулём' : ''}`,
            act: () => { this.target = e.id; this.screen = 'player'; this.sel = 0; } });
        });
        it.push({ label: `💬 Чат${Net.chat.length ? ' (' + Net.chat.length + ')' : ''}`, sub: 'Сообщения и фразы', act: () => { this.screen = 'chat'; this.sel = 0; } });
        it.push({ label: '🐷 Ник: ' + Net.name, sub: 'Сменить', act: () => askNick() });
        it.push({ label: '🚪 Выйти из комнаты', act: () => { Net.leave(); HUD.toast('🌐 Ты вышел из комнаты'); this.screen = 'online'; this.sel = 0; } });
        return it;
      }
      case 'lobby': {
        if (Net.room) { this.screen = 'room'; return this.items(); }
        if (Net.state === 'joining') return [{ label: 'Подключаюсь...', act() {} }];
        const it = Net.lobby.map(r => ({
          label: r.name, sub: `👥 ${r.count}/${NET_MAX} · код ${r.code}${r.count >= NET_MAX ? ' · полная' : ''}`,
          act: () => { if (r.count < NET_MAX) { Net.join(r.code, false, true); this.screen = 'online'; this.sel = 0; } },
        }));
        if (Net.state === 'error') it.unshift({ label: '⚠ ' + Net.err, color: '#7a3a3a', act: () => { Net.state = 'off'; } });
        if (!it.length) it.push({ label: Net.lobbyErr || (Net.lobbyBusy ? 'Загружаю...' : 'Открытых комнат нет'), sub: Net.lobbyErr ? '' : 'Создай свою — она появится здесь', act() {} });
        it.push({ label: '🔄 Обновить', act: () => Net.fetchLobby() });
        return it;
      }
      case 'sms': {
        const it = [];
        it.push({ label: '🚓 Написать в ППС · 102', sub: 'Заявление, жалоба или... что похуже', color: '#1d3d8f', act: () => { this.screen = 'sms102'; this.sel = 0; } });
        if (Net.room && Object.keys(Net.players).length) it.push({ label: '✉️ Написать игроку', color: '#2f6fbf', act: () => { this.screen = 'smsTo'; this.sel = 0; } });
        for (const m of this.msgs) it.push({
          label: (m.unread ? '● ' : '') + (m.mine ? '→ ' + m.from : m.from), sub: m.text, face: m.color || (m.mine ? '#8a8296' : '#ffd54a'),
          act: () => { this.reading = m; if (m.unread) { m.unread = false; this.unread = Math.max(0, this.unread - 1); } this.screen = 'smsread'; this.sel = 0; },
        });
        if (!this.msgs.length) it.push({ label: 'Сообщений нет', act() {} });
        return it;
      }
      case 'sms102': return [
        { label: '💣 Сообщить о теракте', sub: 'Ложный вызов — это статья!', color: '#8f1d1d', act: () => fakeTerror() },
        { label: '🐷 Сосед громко хрюкает', sub: 'Обычная жалоба', color: '#1d3d8f', act: () => policeSms('Сосед громко хрюкает по ночам. Примите меры!') },
        { label: '✏️ Написать своё', sub: 'Любой текст', color: '#1d3d8f', act: () => askPolice() },
        { label: '‹ Назад', color: '#3a3346', act: () => { this.screen = 'sms'; this.sel = 0; } },
      ];
      case 'smsread': {
        const m = this.reading, it = [];
        if (m && m.fromId && Net.players[m.fromId]) it.push({ label: '↩ Ответить', color: '#2f6fbf', act: () => askSms(m.fromId) });
        it.push({ label: '‹ К сообщениям', color: '#3a3346', act: () => { this.screen = 'sms'; this.sel = 0; } });
        return it;
      }
      case 'smsTo': {
        const it = Object.keys(Net.players).map(id => ({ label: Net.players[id].n, face: Net.players[id].color, sub: 'Написать SMS', act: () => askSms(id) }));
        if (!it.length) it.push({ label: 'В комнате больше никого', act() {} });
        return it;
      }
      case 'player': {
        const pl = Net.players[this.target];
        if (!pl) { this.screen = 'room'; return this.items(); }
        return [
          { label: '🧭 Метка на карте', sub: 'Поехать к ' + pl.n, act: () => { this.waypoint = { x: pl.rx, y: pl.ry, name: pl.n, net: this.target }; HUD.toast('🧭 Метка на ' + pl.n); this.close(); } },
          { label: '✉️ Написать SMS', act: () => askSms(this.target) },
          { label: '💸 Перевести деньги', sub: `У тебя ${fmtMoney(P.money)}`, act: () => askMoney(this.target) },
        ];
      }
      case 'ach': return ACH.map(a => {
        const got = G.ach && G.ach[a.id], v = Math.min(a.goal, G.stats[a.stat] || 0);
        return { label: `${got ? '✅' : '🔒'} ${a.name} · ${fmtMoney(a.reward)}`, sub: (a.goal > 1 && !got ? `${fmtNum(v)}/${fmtNum(a.goal)} · ` : '') + a.desc, act() {} };
      });
      case 'dodo': {
        const d = Dodo.data(), it = [{ label: '➕ Добавить чат', color: '#ff7a1a', act: () => { this.screen = 'dodoAdd'; this.sel = 0; } }];
        if (!d.chats[DODO_NEWS]) Dodo.chat(DODO_NEWS);   // канал новостей есть у всех
        Support.ensure(); Support.start();
        it.push({ label: '🆔 Твой ID: ' + Dodo.myId(), sub: 'Дай его другу — он сможет тебе писать', color: '#3a3346', act() {} });
        for (const id in d.chats) { const c = d.chats[id], last = c.msgs[c.msgs.length - 1];
          it.push({ label: (c.unread ? '● ' : '') + c.name, face: c.face, sub: last ? (last.me ? 'Вы: ' : '') + last.text : '', act: () => { this.chatId = id; this.screen = 'dodoChat'; this.sel = 0; } }); }
        if (!Object.keys(d.chats).length) it.push({ label: 'Чатов пока нет', sub: 'Добавь контакт по ID', act() {} });
        return it;
      }
      case 'dodoAdd': return [
        { label: '🔢 По ID', sub: 'Введи 4 цифры: ID друга или тайного контакта', act: () => { this.screen = 'keypad'; this.keypadFor = 'dodo'; this.code = ''; this.sel = 0; } },
      ];
      case 'dodoChat': {
        const c = Dodo.data().chats[this.chatId];
        if (!c) { this.screen = 'dodo'; return this.items(); }
        if (c.unread) c.unread = 0;
        if (c.channel) return [{ label: '📢 Только чтение', color: '#3a3346', act() {} }];
        return [
          { label: '⌨️ Написать', color: '#ff7a1a', act: () => askDodo(this.chatId) },
          { label: '⚡ Быстрые сообщения', color: '#3a3346', act: () => { this.screen = 'dodoQuick'; this.sel = 0; } },
        ];
      }
      case 'dodoQuick': return Dodo.quick(this.chatId).map(t => ({ label: t, act: () => { Dodo.send(this.chatId, t); this.screen = 'dodoChat'; this.sel = 0; } }));
      case 'chat': {
        if (!Net.room) { this.screen = 'online'; return this.items(); }
        const it = [
          { label: '⌨️ Написать сообщение', color: '#2f6fbf', act: () => askChat() },
          { label: '💬 Быстрые фразы', act: () => { this.screen = 'phrases'; this.sel = 0; } },
        ];
        for (const m of Net.chat.slice().reverse()) it.push({ label: m.n, sub: m.m, face: Net.colorOf(m.id || ''), act() {} });
        if (!Net.chat.length) it.push({ label: 'Сообщений пока нет', sub: 'Напиши первым!', act() {} });
        return it;
      }
      case 'phrases': return NET_PHRASES.map(t => ({ label: t, act: () => { Net.sendChat(t); this.screen = 'room'; this.close(); } }));
      case 'call': return [{ label: this.call && this.call.reply ? 'Положить трубку' : 'Сбросить', color: '#e74c3c', act: () => this.hangup() }];
      default: return [];
    }
  },

  keypadDone() {
    if (this.keypadFor === 'dodo') { if (!Dodo.addById(this.code)) this.code = ''; return; }
    Net.join(this.code, false); this.screen = 'online'; this.sel = 0;
  },

  app(id) {
    Sfx.click();
    if (id === 'close') return this.close();
    if (id === 'settings') { this.close(); G.state = 'pause'; G.pauseMenu = 'main'; G.click = null; return; }
    if (id === 'sms') this.unread = this.msgs.filter(m => m.unread).length;
    this.screen = id; this.sel = 0; this.scroll = 0;
  },

  dial(c) {
    this.call = { c, t0: performance.now(), reply: null, then: null };
    this.screen = 'call'; this.sel = 0;
    Sfx.tone(440, 0.4, 'sine', 0.05);
  },

  hangup() { const t = this.call && this.call.then; this.call = null; this.screen = 'contacts'; this.sel = 0; if (t) t(); },

  back() {
    if (this.screen === 'home') this.close();
    else if (this.screen === 'call') this.hangup();
    else if (this.screen === 'keypad' && this.keypadFor === 'dodo') { this.screen = 'dodoAdd'; this.sel = 0; }
    else if (this.screen === 'keypad' || this.screen === 'lobby') { this.screen = 'online'; this.sel = 0; }
    else if (this.screen === 'smsread' || this.screen === 'smsTo' || this.screen === 'sms102') { this.screen = 'sms'; this.sel = 0; }
    else if (this.screen === 'player') { this.screen = 'room'; this.sel = 0; }
    else if (this.screen === 'dodoAdd' || this.screen === 'dodoChat') { this.screen = 'dodo'; this.sel = 0; }
    else if (this.screen === 'adminBugs' && Bugs.sel) { Bugs.sel = null; }
    else if (this.screen === 'adminCars' || this.screen === 'adminStory' || this.screen === 'adminRole' || this.screen === 'adminBugs') { this.screen = 'admin'; this.sel = 0; }
    else if (this.screen === 'dodoQuick') { this.screen = 'dodoChat'; this.sel = 0; }
    else if (this.screen === 'phrases') { this.screen = 'chat'; this.sel = 0; }
    else if (this.screen === 'chat') { this.screen = 'room'; this.sel = 0; }
    else { this.screen = 'home'; this.sel = 0; }
  },

  update() {
    // звонок: гудки, потом ответ
    if (this.screen === 'call' && this.call && !this.call.reply) {
      const el = performance.now() - this.call.t0;
      if (el > 1100) {
        const r = this.call.c.call() || { text: '...' };
        this.call.reply = r.text; this.call.then = r.then || null; this.call.tAns = performance.now();
        Sfx.click();
      } else if (((el / 550) | 0) !== this.call.beep) { this.call.beep = (el / 550) | 0; Sfx.tone(440, 0.3, 'sine', 0.04); }
    }
    if (this.screen === 'call' && this.call && this.call.then && performance.now() - this.call.tAns > 1400) { this.hangup(); return; }

    if (this.screen === 'lobby' && performance.now() - Net.lobbyT > 4000) Net.fetchLobby();
    const items = this.items(), n = items.length;
    const c = G.click; G.click = null;
    if (c) {
      const L = this.layout();
      const dk = L.dock.find(r => c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h);
      if (dk) { if (dk.id === 'home') { this.screen = 'home'; this.sel = 0; this.call = null; } else this.app(dk.id); return; }
      const hitR = L.rects.find(r => c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h);
      if (hitR && items[hitR.i]) { items[hitR.i].act(); return; }
      const inR = r => r && c.x > r.x && c.x < r.x + r.w && c.y > r.y && c.y < r.y + r.h;
      if (inR(L.down)) { this.sel = Math.min(items.length - 1, this.scroll + L.visible * 2 - 1); return; }
      if (inR(L.up)) { this.sel = Math.max(0, this.scroll - L.visible); return; }
      if (L.back && c.x > L.back.x && c.x < L.back.x + L.back.w && c.y > L.back.y && c.y < L.back.y + L.back.h) { this.back(); return; }
      if (c.x < L.x || c.x > L.x + L.w || c.y < L.y || c.y > L.y + L.h) { this.close(); return; }
    }
    if (this.screen === 'keypad') {
      for (let dgt = 0; dgt <= 9; dgt++) if (hit('Digit' + dgt, 'Numpad' + dgt)) { this.code = (this.code || '') + (this.code && this.code.length >= 4 ? '' : dgt); return; }
      if (hit('Backspace') && this.code) { this.code = this.code.slice(0, -1); return; }
      if (hit('Enter', 'NumpadEnter') && this.code && this.code.length === 4) { this.keypadDone(); return; }
    }
    if (hit('Escape', 'Backspace')) { this.back(); return; }
    if (hit('KeyT')) { this.close(); return; }
    const cols = this.screen === 'home' ? 4 : this.screen === 'keypad' ? 3 : 1;
    if (n) {
      if (hit('ArrowDown', 'KeyS')) this.sel = (this.sel + cols) % n;
      if (hit('ArrowUp', 'KeyW')) this.sel = (this.sel - cols + n) % n;
      if (cols > 1 && hit('ArrowRight', 'KeyD')) this.sel = (this.sel + 1) % n;
      if (cols > 1 && hit('ArrowLeft', 'KeyA')) this.sel = (this.sel - 1 + n) % n;
      if (hit('Enter', 'NumpadEnter', 'KeyE')) { const it = items[Math.min(this.sel, n - 1)]; if (it) it.act(); }
    }
  },

  // метка GPS: снимается, когда доехал
  tick() {
    const w = this.waypoint;
    if (!w) return;
    if (w.car) { if (w.car.dead || P.car === w.car) { this.waypoint = null; return; } w.x = w.car.x; w.y = w.car.y; }
    if (w.net) { const pl = Net.players[w.net]; if (!pl) { this.waypoint = null; return; } w.x = pl.rx; w.y = pl.ry; }
    if (near(w, 90)) { HUD.toast('🧭 Ты на месте: ' + w.name); this.waypoint = null; }
  },

  // ---------- «Хрюкси Z»: горизонтальный телефон с боковой панелью приложений ----------
  layout() {
    const h = Math.min(H * 0.9, 470), w = Math.min(W - 20, h * 1.95);
    const x = (W - w) / 2, y = (H - h) / 2;
    const scrX = x + h * 0.085, scrY = y + h * 0.05, scrW = w - h * 0.17, scrH = h - h * 0.1;
    const sbH = scrH * 0.085, home = this.screen === 'home';
    const dockW = home ? 0 : Math.min(scrW * 0.1, scrH * 0.15);
    const sx = scrX + dockW + 10, sy = scrY + sbH, sw = scrW - dockW - 20, sh = scrH - sbH - 6;
    const L = { x, y, w, h, scrX, scrY, scrW, scrH, sbH, dockW, sx, sy, sw, sh, rects: [], dock: [] };
    const top = sy + sh * 0.13;
    if (home) {
      const gx = scrX + scrW * 0.43, gw = scrW * 0.55, cols = 4, rows = Math.ceil(phoneApps().length / cols);
      const cw = gw / cols, ch = Math.min(cw * 1.05, (scrH - sbH - 20) / rows), gy = sy + (sh - ch * rows) / 2;
      phoneApps().forEach((a, i) => L.rects.push({ i, x: gx + (i % cols) * cw, y: gy + Math.floor(i / cols) * ch, w: cw, h: ch }));
    } else {
      // боковая панель: домой + все приложения
      const ids = ['home', ...phoneApps().map(a => a.id)], dh = (scrH - sbH - 8) / ids.length;
      ids.forEach((id, i) => L.dock.push({ id, x: scrX + 4, y: scrY + sbH + 4 + i * dh, w: dockW - 8, h: dh }));
      if (this.screen === 'keypad') {
        const kx = sx + sw * 0.5, kw = sw * 0.48, kt = sy + sh * 0.14, cw = kw / 3, ch = (sy + sh - kt) / 4;
        for (let i = 0; i < 12; i++) L.rects.push({ i, x: kx + (i % 3) * cw + 3, y: kt + Math.floor(i / 3) * ch + 3, w: cw - 6, h: ch - 6 });
      } else if (this.screen === 'smsread' || this.screen === 'dodoChat') {
        const n = this.items().length, bh = Math.max(30, sh * 0.12);
        for (let i = 0; i < n; i++) L.rects.push({ i, x: sx + sw * 0.62, y: sy + sh - (n - i) * (bh + 6) - 2, w: sw * 0.38, h: bh });
      } else if (this.screen === 'call') {
        L.rects.push({ i: 0, x: sx + sw * 0.6, y: sy + sh * 0.62, w: sw * 0.34, h: sh * 0.18 });
      } else {
        const rh = Math.max(34, sh * 0.13), n = this.items().length;
        const visible = Math.floor((sy + sh - top) / rh);
        if (this.sel < this.scroll) this.scroll = this.sel;
        if (this.sel >= this.scroll + visible) this.scroll = this.sel - visible + 1;
        this.scroll = clamp(this.scroll, 0, Math.max(0, n - visible));
        const listW = n > visible ? sw - 40 : sw;
        for (let i = this.scroll; i < Math.min(n, this.scroll + visible); i++) L.rects.push({ i, x: sx, y: top + (i - this.scroll) * rh, w: listW, h: rh - 5 });
        if (n > visible) {
          L.visible = visible;
          L.up = { x: sx + sw - 34, y: top, w: 32, h: (visible * rh) / 2 - 3 };
          L.down = { x: sx + sw - 34, y: top + (visible * rh) / 2 + 1, w: 32, h: (visible * rh) / 2 - 3 };
        }
      }
      L.back = { x: sx, y: sy, w: Math.max(44, sw * 0.12), h: sh * 0.12 };
    }
    return L;
  },

  draw(g) {
    const L = this.layout(), { x, y, w, h, scrX, scrY, scrW, scrH, sbH, sx, sy, sw, sh } = L;
    const t = performance.now() / 1000;
    g.fillStyle = 'rgba(0,8,16,0.5)'; g.fillRect(0, 0, W, H);
    // корпус: тёмно-бирюзовый металл с золотой рамкой
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
    const body = g.createLinearGradient(x, y, x + w, y + h);
    body.addColorStop(0, '#0f3a44'); body.addColorStop(0.5, '#082129'); body.addColorStop(1, '#123f4a');
    g.fillStyle = body; rrect(g, x, y, w, h, h * 0.11); g.fill(); g.restore();
    g.strokeStyle = '#d9b45a'; g.lineWidth = 2.5; rrect(g, x + 1, y + 1, w - 2, h - 2, h * 0.11); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; rrect(g, x + 5, y + 5, w - 10, h - 10, h * 0.1); g.stroke();
    // камера и надпись бренда на рамке
    g.fillStyle = '#02080a'; g.beginPath(); g.arc(x + h * 0.042, y + h / 2, h * 0.018, 0, TAU); g.fill();
    g.fillStyle = '#1c4a7a'; g.beginPath(); g.arc(x + h * 0.042, y + h / 2, h * 0.008, 0, TAU); g.fill();
    g.save(); g.translate(x + w - h * 0.042, y + h / 2); g.rotate(Math.PI / 2);
    g.font = `${Math.max(9, h * 0.03)}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#d9b45a'; g.fillText('ХРЮКСИ', 0, h * 0.01); g.restore();
    // экран: море, волны, маяк
    g.save(); rrect(g, scrX, scrY, scrW, scrH, h * 0.05); g.clip();
    const sea = g.createLinearGradient(0, scrY, 0, scrY + scrH);
    sea.addColorStop(0, '#0b2f4f'); sea.addColorStop(0.55, '#0e4f6e'); sea.addColorStop(1, '#0a6b77');
    g.fillStyle = sea; g.fillRect(scrX, scrY, scrW, scrH);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = `rgba(80,220,230,${0.07 + k * 0.03})`; g.beginPath();
      const by = scrY + scrH * (0.68 + k * 0.1);
      g.moveTo(scrX, scrY + scrH);
      for (let xx = 0; xx <= scrW; xx += 12) g.lineTo(scrX + xx, by + Math.sin(xx * 0.02 + t * (0.8 + k * 0.3) + k) * 6);
      g.lineTo(scrX + scrW, scrY + scrH); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(scrX, scrY, scrW, scrH);
    const fs = Math.max(11, Math.min(17, Math.min(sw * 0.05, sh * 0.062)));
    // статус-бар
    const d = new Date(), hhmm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(scrX, scrY, scrW, sbH);
    g.font = `${sbH * 0.55}px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = '#e8fbff'; g.textAlign = 'left';
    g.fillText(`${hhmm}   ${TXT.city} 5G`, scrX + 14, scrY + sbH / 2 + 1);
    g.textAlign = 'right';
    g.fillText(`${fmtMoney(P.money)}  ${Police.stars() >= 6 ? '🌈'.repeat(Police.stars() - 5) : '★'.repeat(Police.stars())}  ▮▮▮ 🔋`, scrX + scrW - 14, scrY + sbH / 2 + 1);
    g.textBaseline = 'alphabetic';
    const items = this.items();
    if (this.screen === 'home') this.drawHome(g, L, items, fs, d, hhmm);
    else this.drawApp(g, L, items, fs);
    g.restore();
    if (!Touch.on) { g.font = `13px ${FONT}`; g.textAlign = 'center'; outlined(g, '↑↓←→ выбор · Enter · Backspace назад · T закрыть', x + w / 2, y + h + 18, '#ddd', '#000', 3); }
  },

  // рабочий стол: часы-виджет слева, круглые иконки справа
  drawHome(g, L, items, fs, d, hhmm) {
    const { scrX, scrW, sy, sh } = L, wx = scrX + 22, ww = scrW * 0.38;
    g.textAlign = 'left';
    g.font = `${Math.min(sh * 0.3, ww * 0.34)}px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText(hhmm, wx, sy + sh * 0.38);
    g.font = `${fs * 0.95}px ${FONT}`; g.fillStyle = '#9fe8ef';
    g.fillText(d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }), wx, sy + sh * 0.5);
    // карточка «погода и цель»
    const cy = sy + sh * 0.58, ch = sh * 0.34;
    g.fillStyle = 'rgba(255,255,255,0.1)'; rrect(g, wx, cy, ww, ch, 14); g.fill();
    g.strokeStyle = 'rgba(217,180,90,0.6)'; g.lineWidth = 1.5; g.stroke();
    g.font = `${fs}px ${FONT}`; g.fillStyle = '#ffe08a'; g.fillText('☀ +23°  ' + TXT.city, wx + 12, cy + ch * 0.3);
    g.font = `${fs * 0.8}px ${FONT}`; g.fillStyle = '#e8fbff';
    g.fillText(Missions.storyIdx < STORY.length ? `Сюжет: ${Missions.storyIdx}/${STORY.length} · ${TXT.boss}` : `Цель: ${fmtMoney(GOAL_MONEY)}`, wx + 12, cy + ch * 0.56);
    const k = Missions.storyIdx < STORY.length ? Missions.storyIdx / STORY.length : P.money / GOAL_MONEY;
    g.fillStyle = 'rgba(0,0,0,0.35)'; rrect(g, wx + 12, cy + ch * 0.7, ww - 24, ch * 0.13, ch * 0.065); g.fill();
    g.fillStyle = '#3fe0c5'; rrect(g, wx + 12, cy + ch * 0.7, Math.max(ch * 0.13, (ww - 24) * clamp(k, 0, 1)), ch * 0.13, ch * 0.065); g.fill();
    // иконки
    for (const r of L.rects) {
      const it = items[r.i], sel = r.i === this.sel && !Touch.on, s = Math.min(r.w, r.h) * 0.56;
      const cx = r.x + r.w / 2, cy2 = r.y + r.h * 0.42;
      const ig = g.createLinearGradient(cx - s / 2, cy2 - s / 2, cx + s / 2, cy2 + s / 2);
      ig.addColorStop(0, shade(it.color, 0.35)); ig.addColorStop(1, shade(it.color, -0.25));
      g.fillStyle = ig; g.beginPath(); g.arc(cx, cy2, s / 2, 0, TAU); g.fill();
      g.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.35)'; g.lineWidth = sel ? 3 : 1.5; g.stroke();
      g.font = `${s * 0.5}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(it.icon, cx, cy2 + 1); g.textBaseline = 'alphabetic';
      g.font = `${fs * 0.75}px ${FONT}`; g.fillStyle = '#e8fbff'; g.fillText(it.label, cx, cy2 + s / 2 + fs * 1.05);
      if (it.badge) { g.fillStyle = '#ff4d5e'; g.beginPath(); g.arc(cx + s * 0.38, cy2 - s * 0.38, fs * 0.62, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = `${fs * 0.7}px ${FONT}`; g.fillText(it.badge, cx + s * 0.38, cy2 - s * 0.38 + fs * 0.25); }
    }
  },

  // приложение: боковая панель + заголовок + содержимое
  drawApp(g, L, items, fs) {
    const { scrX, scrY, scrH, sbH, dockW, sx, sy, sw, sh } = L;
    // боковая панель
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(scrX, scrY + sbH, dockW, scrH - sbH);
    for (const dk of L.dock) {
      const a = PHONE_APPS.find(p => p.id === dk.id), on = dk.id === this.screen || (a && this.screen.startsWith(a.id));
      const r = Math.min(dk.w, dk.h) * 0.4, cx = dk.x + dk.w / 2, cy = dk.y + dk.h / 2;
      g.fillStyle = on ? '#3fe0c5' : (a ? shade(a.color, -0.1) : 'rgba(255,255,255,0.18)');
      g.globalAlpha = on ? 1 : 0.75; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.globalAlpha = 1;
      g.font = `${r * 1.05}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      g.fillText(a ? a.icon : '⌂', cx, cy + 1); g.textBaseline = 'alphabetic';
    }
    // заголовок
    const title = { contacts: 'Контакты', sms: 'Сообщения', gps: 'Навигатор', bank: 'Хрю-Банк', call: 'Вызов', keypad: 'Набор', smsread: 'SMS', smsTo: 'Кому написать', sms102: '🚓 ППС · 102', dodo: '🦤 Dodo', dodoAdd: 'Новый чат', dodoQuick: 'Быстрые фразы', online: '🌐 Онлайн', delivery: '🚚 Хрю-Доставка', biz: '💼 Бизнесы', music: '🎵 Моя музыка', admin: '🛡 Админ', adminCars: '🛡 Машина', adminStory: '🛡 Миссии', adminRole: '🏷 Роль', adminBugs: '🐞 Баги', lobby: 'Комнаты', room: 'Комната', chat: 'Чат', player: 'Игрок', phrases: 'Фразы' }[this.screen] || (this.screen === 'ach' ? `🏆 Достижения ${Ach.count()}/${ACH.length}` : this.screen === 'dodoChat' ? ((Dodo.data().chats[this.chatId] || {}).name || 'Dodo') : '');
    const titleFix = this.screen === 'keypad' ? (this.keypadFor === 'dodo' ? 'ID в Dodo' : 'Код комнаты') : null;
    g.textAlign = 'left'; g.font = `${fs * 1.2}px ${FONT}`; g.fillStyle = '#ffffff';
    g.fillText(titleFix || title, sx + 40, sy + sh * 0.09);
    g.fillStyle = '#3fe0c5'; g.fillRect(sx, sy + sh * 0.115, sw, 2);
    g.font = `${fs * 1.7}px ${FONT}`; g.fillStyle = '#ffe08a'; g.fillText('‹', sx + 6, sy + sh * 0.1);
    for (const [r, ch] of [[L.up, '▲'], [L.down, '▼']]) if (r) {
      g.fillStyle = 'rgba(255,255,255,0.12)'; rrect(g, r.x, r.y, r.w, r.h, 8); g.fill();
      g.fillStyle = '#3fe0c5'; g.font = `${fs}px sans-serif`; g.textAlign = 'center'; g.fillText(ch, r.x + r.w / 2, r.y + r.h / 2 + fs * 0.35);
    }
    const midX = sx + sw * 0.3;
    if (this.screen === 'dodoChat' && Dodo.data().chats[this.chatId]) {
      const c = Dodo.data().chats[this.chatId], cw = sw * 0.58, bottom = sy + sh - 4, top = sy + sh * 0.15;
      g.font = `${fs * 0.85}px ${FONT}`;
      let yy = bottom;
      g.save(); g.beginPath(); g.rect(sx, top, cw, bottom - top); g.clip();
      for (let i = c.msgs.length - 1; i >= 0 && yy > top; i--) {
        const m = c.msgs[i], lines = wrapText(g, m.text, cw * 0.78), bh = lines.length * fs * 1.05 + 10, bw = Math.min(cw * 0.86, Math.max(...lines.map(l => g.measureText(l).width)) + 18);
        yy -= bh + 6;
        const bx = m.me ? sx + cw - bw - 6 : sx + 6;
        g.fillStyle = m.me ? '#ff7a1a' : 'rgba(255,255,255,0.16)'; rrect(g, bx, yy, bw, bh, 12); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'left';
        lines.forEach((l, k) => g.fillText(l, bx + 9, yy + 6 + fs * 0.85 + k * fs * 1.05));
      }
      g.restore();
    } else if (this.screen === 'smsread' && this.reading) {
      const m = this.reading, tm = new Date(m.t || 0), cw = sw * 0.58;
      g.textAlign = 'left'; g.font = `${fs}px ${FONT}`; g.fillStyle = m.color || '#ffe08a';
      g.fillText((m.mine ? 'Кому: ' : 'От: ') + m.from, sx + 8, sy + sh * 0.22);
      g.font = `${fs * 0.7}px ${FONT}`; g.fillStyle = '#9fe8ef';
      g.fillText(tm.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }), sx + 8, sy + sh * 0.22 + fs);
      g.font = `${fs * 0.95}px ${FONT}`;
      const lines = wrapText(g, m.text, cw - 24), bubbleH = lines.length * fs * 1.2 + 14;
      g.fillStyle = m.mine ? 'rgba(63,224,197,0.3)' : 'rgba(255,255,255,0.14)'; rrect(g, sx + 4, sy + sh * 0.3, cw, bubbleH, 12); g.fill();
      g.fillStyle = '#fff'; lines.forEach((l, i) => g.fillText(l, sx + 14, sy + sh * 0.3 + 8 + fs + i * fs * 1.2));
    } else if (this.screen === 'bank') {
      g.textAlign = 'left';
      const bx = sx + 6, cw = sw - 12;
      const card = g.createLinearGradient(bx, sy + sh * 0.18, bx + cw * 0.5, sy + sh * 0.6);
      card.addColorStop(0, '#d9b45a'); card.addColorStop(1, '#8a6a20');
      g.fillStyle = card; rrect(g, bx, sy + sh * 0.18, cw * 0.48, sh * 0.42, 14); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.font = `${fs * 0.8}px ${FONT}`; g.fillText('ХРЮ-БАНК · GOLD', bx + 14, sy + sh * 0.27);
      g.font = `${fs * 2}px ${FONT}`; g.fillStyle = '#1a1200'; g.fillText(fmtMoney(P.money), bx + 14, sy + sh * 0.45);
      g.font = `${fs * 0.75}px ${FONT}`; g.fillText('**** **** **** 4343', bx + 14, sy + sh * 0.55);
      const rx = bx + cw * 0.53, rw = cw * 0.47;
      g.fillStyle = '#e8fbff'; g.font = `${fs}px ${FONT}`;
      g.fillText(`Цель: ${fmtMoney(GOAL_MONEY)}`, rx, sy + sh * 0.26);
      const k = clamp(P.money / GOAL_MONEY, 0, 1);
      g.fillStyle = 'rgba(0,0,0,0.35)'; rrect(g, rx, sy + sh * 0.3, rw, fs, fs / 2); g.fill();
      g.fillStyle = '#3fe0c5'; rrect(g, rx, sy + sh * 0.3, Math.max(fs, rw * k), fs, fs / 2); g.fill();
      g.fillStyle = '#e8fbff'; g.font = `${fs * 0.9}px ${FONT}`;
      [`Сюжет: ${Math.min(Missions.storyIdx, STORY.length)} / ${STORY.length}`, `Заданий выполнено: ${G.stats.missions}`, `Розыск: ${Police.stars()} ★`]
        .forEach((tx, i) => g.fillText(tx, rx, sy + sh * 0.5 + i * fs * 1.6));
    } else if (this.screen === 'keypad') {
      const code = (this.code || '').padEnd(4, '_').split('').join(' ');
      g.textAlign = 'center'; g.font = `${fs * 2.4}px ${FONT}`; g.fillStyle = '#fff';
      g.fillText(code, sx + sw * 0.24, sy + sh * 0.55);
    } else if (this.screen === 'call') {
      const c = this.call && this.call.c;
      if (c) {
        const px = sx + sw * 0.25, py = sy + sh * 0.45, pr = Math.min(sw, sh) * 0.2;
        for (let k = 0; k < 3; k++) {   // пульсирующие круги вызова
          const q = ((performance.now() / 900) + k / 3) % 1;
          g.strokeStyle = `rgba(63,224,197,${0.5 * (1 - q)})`; g.lineWidth = 3; g.beginPath(); g.arc(px, py, pr * (1 + q * 0.9), 0, TAU); g.stroke();
        }
        g.fillStyle = c.face; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
        HUD.pigFace(g, px, py + pr * 0.1, pr / 52);
        g.textAlign = 'left'; g.font = `${fs * 1.2}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(c.name, midX + sw * 0.25, sy + sh * 0.26);
        g.font = `${fs * 0.9}px ${FONT}`;
        if (!this.call.reply) { g.fillStyle = '#9fe8ef'; g.fillText('Вызов' + '.'.repeat(1 + ((performance.now() / 300) | 0) % 3), midX + sw * 0.25, sy + sh * 0.36); }
        else { g.fillStyle = '#ffe08a'; wrapText(g, this.call.reply, sw * 0.42).slice(0, 5).forEach((l, i) => g.fillText(l, midX + sw * 0.25, sy + sh * 0.36 + i * fs * 1.15)); }
      }
    }
    // списки и кнопки — «карточки»
    for (const r of L.rects) {
      const it = items[r.i]; if (!it) continue;
      const sel = r.i === this.sel && !Touch.on;
      g.fillStyle = it.color || (sel ? 'rgba(63,224,197,0.32)' : 'rgba(255,255,255,0.1)'); rrect(g, r.x, r.y, r.w, r.h, r.h * 0.3); g.fill();
      if (sel) { g.strokeStyle = '#3fe0c5'; g.lineWidth = 2; g.stroke(); }
      g.save(); rrect(g, r.x, r.y, r.w, r.h, r.h * 0.3); g.clip();
      let tx = r.x + 12;
      if (it.face) {
        g.fillStyle = it.face; g.beginPath(); g.arc(r.x + r.h / 2 + 2, r.y + r.h / 2, r.h * 0.34, 0, TAU); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.font = `${r.h * 0.32}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText((it.label || '?').replace(/[^А-Яа-яA-Za-z]/g, '')[0] || '•', r.x + r.h / 2 + 2, r.y + r.h / 2 + 1); g.textBaseline = 'alphabetic';
        tx = r.x + r.h + 8;
      }
      const center = !!it.color && !it.face;
      g.textAlign = center ? 'center' : 'left'; g.fillStyle = '#fff';
      const lx = center ? r.x + r.w / 2 : tx;
      if (it.sub) {
        g.font = `${fs * 0.88}px ${FONT}`; g.fillText(it.label, lx, r.y + r.h * 0.45);
        g.font = `${fs * 0.66}px ${FONT}`; g.fillStyle = '#9fe8ef';
        if (!center) { g.textAlign = 'right'; g.fillText(it.sub, r.x + r.w - 12, r.y + r.h * 0.45); }
        else g.fillText(it.sub, lx, r.y + r.h * 0.82);
      } else { g.font = `${fs * 0.92}px ${FONT}`; g.fillText(it.label, lx, r.y + r.h * 0.64); }
      g.restore();
    }
  },
};

// цель для навигации: задание важнее метки GPS
function navTarget() { return Missions.target() || Phone.waypoint; }

function askNick() {
  if (!Net.init()) return;
  if (Account.user && Account.user.verified) { HUD.toast('🔒 Ник закреплён за аккаунтом: ' + Account.user.nick); return; }
  TextInput.ask({
    title: 'Твой ник', value: Net.name, max: 16, min: 2,
    check: t => Net.nameError(t), extra: { label: '🎲', fn: () => { Net.rerollName(); return Net.name; } },
    done: t => Net.setName(t),
  });
}

function askChat() {
  TextInput.ask({
    title: 'Сообщение в чат', max: 80, placeholder: 'Напиши что-нибудь...',
    done: t => { Net.sendChat(t); Phone.close(); },
  });
}

function askSms(toId) {
  const pl = Net.players[toId];
  if (!pl) { HUD.toast('Игрок вышел из комнаты'); return; }
  TextInput.ask({
    title: 'SMS для ' + pl.n, max: 80, placeholder: 'Текст сообщения...',
    done: t => {
      Net.sendEvent(toId, 'sms', { m: t });
      Phone.sms(pl.n, t, { mine: true, color: '#8a8296' });
      HUD.toast('✉️ Отправлено: ' + pl.n);
      Phone.screen = 'sms'; Phone.sel = 0;
    },
  });
}

function fmtNum(n) { return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

function askMoney(toId) {
  const pl = Net.players[toId];
  if (!pl) { HUD.toast('Игрок вышел из комнаты'); return; }
  TextInput.ask({
    title: `Сколько перевести ${pl.n}?`, max: 7, numeric: true, placeholder: 'Сумма в $',
    hint: `У тебя ${fmtMoney(P.money)}`,
    check: t => { const v = Number(t); return !/^\d+$/.test(t) || v < 1 ? 'Только целое число больше 0' : v > P.money ? `У тебя только ${fmtMoney(P.money)}` : null; },
    done: t => { if (Net.sendMoney(toId, Number(t))) { Phone.screen = 'room'; Phone.sel = 0; } },
  });
}

function askDodo(id) {
  TextInput.ask({
    title: 'Сообщение в Dodo', max: 80, placeholder: 'Например: ППС',
    done: t => { Dodo.send(id, t); Phone.screen = 'dodoChat'; Phone.sel = 0; },
  });
}

// ---------- SMS в ППС (102) ----------
const TERROR_RE = /теракт|бомб|взорв|взрыв|заминир|террор|захват заложник/i;
function askPolice() {
  TextInput.ask({
    title: 'SMS в ППС · 102', max: 80, placeholder: 'Что случилось?',
    done: t => { if (TERROR_RE.test(t)) fakeTerror(t); else policeSms(t); },
  });
}

function policeSms(t) {
  Phone.sms('ППС · 102', t, { mine: true, color: '#1d3d8f' });
  Phone.screen = 'sms'; Phone.sel = 0;
  HUD.toast('✉️ Отправлено в ППС');
  setTimeout(() => Phone.sms('ППС · 102', pick([
    'Заявление принято. Срок рассмотрения — 3–5 рабочих лет.',
    'Спасибо за обращение! Ваш звонок очень важен для нас. Наверное.',
    'Наряд выехал. Обед закончится — сразу будем.',
    'Это не к нам. Обратитесь в Свинсовет.',
  ]), { color: '#1d3d8f' }), 2500);
}

// ложное сообщение о теракте: ППС быстро вычисляет отправителя
function fakeTerror(t) {
  if (G.fakeTerrorT && Date.now() - G.fakeTerrorT < 15000) { HUD.toast('ППС уже едет. Хватит!'); return; }
  G.fakeTerrorT = Date.now();
  Phone.sms('ППС · 102', t || 'В Свинском Банке бомба!!! Срочно!!!', { mine: true, color: '#8f1d1d' });
  Phone.close();
  HUD.toast('✉️ Отправлено в ППС');
  setTimeout(() => {
    Phone.sms('ППС · 102', 'Принято! Сапёры, спецназ и весь наряд выезжают на место!', { color: '#1d3d8f' });
    HUD.say('🚨 Весь город перекрыт: ППС ищет бомбу!', '#6bb8ff', 3);
  }, 2500);
  setTimeout(() => {
    if (G.state === 'title') return;
    Phone.sms('ППС · 102', 'Бомбы нет. Зато есть ваш номер. Ложный теракт — статья! Выезжаем к ВАМ.', { color: '#ff4040' });
    HUD.big('📵 ЛОЖНЫЙ ТЕРАКТ', 'Номер отследили. Беги!', '#ff4040', 3);
    Sfx.jingle(false);
    Police.crime(1.5, 4);
    Dodo.news('Ложное сообщение о бомбе в Свинском Банке! Сапёры обнюхали всё и ничего не нашли. ППС ищет шутника.', true);
    Ach.add('prank');
  }, 7000);
}

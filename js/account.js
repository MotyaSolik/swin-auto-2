'use strict';
// ---------- Аккаунты: ник + почта + пароль, подтверждение по почте ----------
// Сейчас аккаунты хранит Firebase Authentication (пароли там хранятся в виде хэша, письма шлёт он же).
// Когда появится свой сервер, достаточно написать объект с теми же методами, что у AccountFirebase,
// и подставить его в Account.backend — остальная игра ничего не заметит.

const ACC_NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_\-]{3,16}$/;
const ACC_MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// переводим ошибки Firebase на человеческий
function accError(e) {
  const c = (e && (e.code || e.message)) || String(e);
  const M = {
    'auth/email-already-in-use': 'Эта почта уже занята. Попробуй войти.',
    'auth/invalid-email': 'Почта написана с ошибкой.',
    'auth/weak-password': 'Слишком простой пароль — нужно хотя бы 6 символов.',
    'auth/wrong-password': 'Неверная почта или пароль.',
    'auth/user-not-found': 'Неверная почта или пароль.',
    'auth/invalid-credential': 'Неверная почта или пароль.',
    'auth/invalid-login-credentials': 'Неверная почта или пароль.',
    'auth/too-many-requests': 'Слишком много попыток. Подожди пару минут.',
    'auth/network-request-failed': 'Нет интернета или сервер недоступен.',
    'auth/operation-not-allowed': 'Вход по почте ещё не включён в Firebase (Authentication → Email/Password).',
    'auth/configuration-not-found': 'Аккаунты ещё не включены в Firebase (Authentication → Get started).',
    'nick-taken': 'Этот ник уже занят.',
    'no-backend': 'Сервер аккаунтов недоступен.',
  };
  for (const k in M) if (c.includes(k)) return M[k];
  if (/permission/i.test(c)) return 'База не пускает: опубликуй новые правила (firebase-rules.json).';
  return 'Ошибка: ' + c;
}

const AccountFirebase = {
  auth: null, db: null,
  init() {
    if (this.auth) return true;
    if (!(window.firebase && firebase.auth && window.SWIN_FIREBASE)) return false;
    try {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.SWIN_FIREBASE);
      this.auth = app.auth(); this.db = app.database();
      this.auth.languageCode = 'ru';   // письма — по-русски
      this.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
    } catch (e) { console.error(e); return false; }
    return true;
  },
  onChange(cb) { if (this.init()) this.auth.onAuthStateChanged(u => cb(u)); },
  nickKey: n => n.toLowerCase(),
  async nickFree(nick) {
    const s = await this.db.ref('nicks2/' + this.nickKey(nick)).once('value');
    return !s.exists();
  },
  async register(nick, email, pass) {
    if (!this.init()) throw new Error('no-backend');
    if (!(await this.nickFree(nick))) throw new Error('nick-taken');
    const cred = await this.auth.createUserWithEmailAndPassword(email, pass);
    const u = cred.user;
    // занимаем ник (транзакция: если кто-то успел раньше — отменяем регистрацию)
    const r = await this.db.ref('nicks2/' + this.nickKey(nick)).transaction(cur => (cur === null ? u.uid : undefined));
    if (!r.committed) { await u.delete().catch(() => {}); throw new Error('nick-taken'); }
    await this.db.ref('users2/' + u.uid).set({ nick, created: firebase.database.ServerValue.TIMESTAMP });
    await u.updateProfile({ displayName: nick });
    await u.sendEmailVerification();
    return u;
  },
  async login(email, pass) { if (!this.init()) throw new Error('no-backend'); return (await this.auth.signInWithEmailAndPassword(email, pass)).user; },
  async resend() { const u = this.auth && this.auth.currentUser; if (u) await u.sendEmailVerification(); },
  async refresh() { const u = this.auth && this.auth.currentUser; if (u) await u.reload(); return this.auth.currentUser; },
  async reset(email) { if (!this.init()) throw new Error('no-backend'); await this.auth.sendPasswordResetEmail(email); },
  async logout() { if (this.auth) await this.auth.signOut(); },
  async nickOf(u) {
    if (u.displayName) return u.displayName;
    const s = await this.db.ref('users2/' + u.uid + '/nick').once('value');
    return s.val() || 'Свин';
  },
};

const Account = {
  backend: AccountFirebase,
  user: null,        // { uid, nick, email, verified }
  busy: false, msg: '', msgOk: false,

  start() {
    try { this.backend.onChange(u => this.set(u)); } catch (e) { console.error(e); }
    Admin.load();
    setTimeout(() => { Roles.listen(); Mods.listen(); }, 0);
  },
  async set(u) {
    if (!u) { this.user = null; return; }
    let nick = 'Свин';
    try { nick = await this.backend.nickOf(u); } catch (e) { /* без сети */ }
    this.user = { uid: u.uid, nick, email: u.email, verified: !!u.emailVerified };
    await Admin.load();
    this.applyNick();
    if (Admin.me()) HUD.toast('🛡 Вход как админ');
    Support.start();
  },
  // подтверждённый аккаунт даёт свой ник в онлайне
  applyNick() {
    if (this.user && this.user.verified && Net.name !== this.user.nick) {
      Net.name = this.user.nick;
      try { localStorage.setItem('swinauto2.nick', Net.name); } catch (e) { /* без хранилища */ }
      if (Net.me) Net.sendState(true);
    }
  },
  status() {
    if (!this.user) return 'Гость · войди или зарегистрируйся';
    if (Admin.me()) return '🛡 ' + this.user.nick + ' · АДМИН';
    return this.user.nick + (this.user.verified ? ' · почта подтверждена ✓' : ' · подтверди почту');
  },
  say(t, ok) { this.msg = t; this.msgOk = !!ok; },

  async run(fn, okMsg) {
    if (this.busy) return;
    this.busy = true; this.say('Секунду...', true);
    try { await fn(); if (okMsg) this.say(okMsg, true); else this.msg = ''; }
    catch (e) { this.say(accError(e), false); }
    this.busy = false;
  },

  register() {
    AccForm.ask('Регистрация', [
      { id: 'nick', label: 'Ник (3–16: буквы, цифры, _ -)', max: 16 },
      { id: 'email', label: 'Почта', type: 'email', max: 80 },
      { id: 'pass', label: 'Пароль (минимум 6 символов)', type: 'password', max: 64 },
      { id: 'pass2', label: 'Пароль ещё раз', type: 'password', max: 64 },
    ], v => {
      if (!ACC_NICK_RE.test(v.nick)) return 'Ник: 3–16 символов, буквы, цифры, _ и -';
      if (!ACC_MAIL_RE.test(v.email)) return 'Почта написана с ошибкой';
      if (v.pass.length < 6) return 'Пароль — минимум 6 символов';
      if (v.pass !== v.pass2) return 'Пароли не совпадают';
      return null;
    }, v => this.run(async () => {
      const u = await this.backend.register(v.nick, v.email, v.pass);
      await this.set(u);
    }, `Готово! Письмо отправлено на ${v.email}. Открой ссылку в нём и нажми «Я подтвердил».`));
  },

  login() {
    AccForm.ask('Вход', [
      { id: 'email', label: 'Почта', type: 'email', max: 80 },
      { id: 'pass', label: 'Пароль', type: 'password', max: 64 },
    ], v => (!ACC_MAIL_RE.test(v.email) ? 'Почта написана с ошибкой' : !v.pass ? 'Введи пароль' : null),
    v => this.run(async () => { const u = await this.backend.login(v.email, v.pass); await this.set(u); }, 'С возвращением!'));
  },

  forgot() {
    AccForm.ask('Сброс пароля', [{ id: 'email', label: 'Почта аккаунта', type: 'email', max: 80 }],
      v => (!ACC_MAIL_RE.test(v.email) ? 'Почта написана с ошибкой' : null),
      v => this.run(() => this.backend.reset(v.email), `Письмо для сброса пароля отправлено на ${v.email}.`));
  },

  checkVerified() {
    this.run(async () => {
      const u = await this.backend.refresh();
      await this.set(u);
      if (!this.user || !this.user.verified) throw new Error('Почта ещё не подтверждена. Открой ссылку из письма (проверь «Спам»).');
    }, 'Почта подтверждена! Ник закреплён за тобой.');
  },
  resend() { this.run(() => this.backend.resend(), 'Письмо отправлено ещё раз. Проверь и папку «Спам».'); },
  logout() { this.run(async () => { await this.backend.logout(); this.user = null; }, 'Ты вышел из аккаунта.'); },
};

// ---------- Форма с несколькими полями (системная клавиатура) ----------
const AccForm = {
  el: null, open: false,
  build() {
    if (this.el) return;
    const st = document.createElement('style');
    st.textContent = `
      .af-wrap { position: fixed; inset: 0; z-index: 11; display: flex; justify-content: center; align-items: flex-start; overflow-y: auto;
        background: rgba(0,10,18,0.6); padding: 3vh 12px; box-sizing: border-box; }
      .af-box { width: min(460px, 100%); background: linear-gradient(160deg, #0f3a44, #082129); border: 2px solid #d9b45a; border-radius: 18px;
        padding: 12px 16px 14px; font-family: "Russo One", Arial, sans-serif; color: #e8fbff; box-sizing: border-box; }
      .af-title { color: #ffe08a; font-size: 20px; margin: 0 0 8px; }
      .af-lab { display: block; font-size: 12px; color: #9fe8ef; margin: 6px 0 3px; }
      .af-in { width: 100%; box-sizing: border-box; font: 16px "Russo One", Arial, sans-serif; padding: 8px 10px; border-radius: 10px;
        border: 2px solid #2b5a66; background: #06171c; color: #fff; outline: none; }
      .af-in:focus { border-color: #3fe0c5; }
      .af-err { color: #ff8a8a; font-size: 12px; min-height: 15px; margin-top: 6px; }
      .af-row { display: flex; gap: 8px; margin-top: 8px; }
      .af-btn { flex: 1; font: 16px "Russo One", Arial, sans-serif; padding: 10px; border-radius: 10px; border: 2px solid #2b5a66; background: #0b2b33; color: #fff; }
      .af-btn.ok { border-color: #3fe0c5; background: #0f4a44; }
      .af-wrap[hidden] { display: none; }`;
    document.head.appendChild(st);
    const w = document.createElement('div'); w.className = 'af-wrap'; w.hidden = true;
    w.innerHTML = `<form class="af-box" autocomplete="on"><p class="af-title"></p><div class="af-fields"></div><div class="af-err"></div>
      <div class="af-row"><button class="af-btn" type="button" data-k="cancel">Отмена</button><button class="af-btn ok" type="submit">OK</button></div></form>`;
    document.body.appendChild(w);
    this.el = w;
    w.querySelector('form').addEventListener('submit', e => { e.preventDefault(); this.submit(); });
    w.querySelector('[data-k=cancel]').addEventListener('click', () => this.close());
    w.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); this.close(); } });
  },
  ask(title, fields, check, done) {
    this.build();
    this.check = check; this.done = done; this.fields = fields;
    this.el.querySelector('.af-title').textContent = title;
    this.el.querySelector('.af-err').textContent = '';
    const box = this.el.querySelector('.af-fields'); box.innerHTML = '';
    for (const f of fields) {
      const lab = document.createElement('label'); lab.className = 'af-lab'; lab.textContent = f.label;
      const inp = document.createElement('input'); inp.className = 'af-in'; inp.name = f.id; inp.type = f.type || 'text'; inp.maxLength = f.max || 80;
      inp.autocomplete = f.type === 'password' ? (fields.length > 2 ? 'new-password' : 'current-password') : f.type === 'email' ? 'email' : 'username';
      inp.autocapitalize = 'off'; inp.spellcheck = false;
      inp.addEventListener('focus', () => { try { if (window.Android && window.Android.showKeyboard) window.Android.showKeyboard(); } catch (e) { /* нет моста */ } });
      lab.appendChild(inp); box.appendChild(lab);
    }
    this.el.hidden = false; this.open = true;
    for (const k in Keys) Keys[k] = false;
    setTimeout(() => { const i = box.querySelector('input'); if (i) i.focus(); }, 30);
  },
  values() { const v = {}; for (const f of this.fields) v[f.id] = this.el.querySelector(`[name=${f.id}]`).value.trim(); return v; },
  submit() {
    const v = this.values(), err = this.check ? this.check(v) : null;
    if (err) { this.el.querySelector('.af-err').textContent = err; return; }
    const done = this.done; this.close(); done && done(v);
  },
  close() {
    if (!this.el) return;
    for (const i of this.el.querySelectorAll('input')) { i.blur(); if (i.type === 'password') i.value = ''; }
    this.el.hidden = true; this.open = false;
    try { if (window.Android && window.Android.hideKeyboard) window.Android.hideKeyboard(); } catch (e) { /* нет моста */ }
    document.getElementById('game').focus();
  },
};

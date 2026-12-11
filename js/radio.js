'use strict';
// ---------- Радио в машине ----------
// Музыка: Tanner Helland, «Free music for games and film», лицензия CC BY 4.0
// (https://github.com/tannerhelland/free-music). Файлы пережаты в assets/music.
// Станции идут «в эфире»: где трек сейчас, считается по часам, поэтому, переключившись,
// попадаешь в середину песни, как на настоящем радио.

const STATIONS = [
  { name: 'Хрюк FM', sub: 'драйв для погонь', color: '#ff5c7a', tracks: [['thugs', 'Thugs', 172.7], ['syntheticity', 'Syntheticity', 205.1], ['now_or_never', 'Now or Never', 86.0], ['reign_of_anarchy', 'Reign of Anarchy', 59.5]] },
  { name: 'Свиношансон', sub: 'душевно и с пианино', color: '#ffd54a', tracks: [['honky_tonk_villain', 'Honky-Tonk Villain', 59.8], ['leaving_millie', 'Leaving Millie', 153.4], ['home', 'Home', 89.9]] },
  { name: 'Радио «Маяк Окорока»', sub: 'эпично, как свержение Короля', color: '#7fd4ff', tracks: [['retribution', 'Retribution', 206.7], ['defiance', 'Defiance', 164.6]] },
];
const RADIO_ARTIST = 'Tanner Helland';

// ---------- «Моя музыка»: свои mp3 с телефона ----------
// В APK: файлы копируются в папку приложения (Android.pickMusic) и отдаются по адресу https://mymusic.local/<имя>.
// В браузере: выбранные файлы играют до перезагрузки страницы.
const MyMusic = {
  list: [], urls: {}, i: 0,
  native() { return !!(window.Android && window.Android.pickMusic); },
  load() {
    try { if (this.native()) this.list = JSON.parse(window.Android.listMusic() || '[]'); } catch (e) { this.list = []; }
    return this.list;
  },
  title(name) { return String(name).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' '); },
  url(name) { return this.urls[name] || ('https://mymusic.local/' + encodeURIComponent(name)); },
  pick() {
    if (this.native()) { window.Android.pickMusic(); HUD.toast('🎵 Выбери mp3 в памяти телефона'); return; }
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'audio/*'; inp.multiple = true;
    inp.onchange = () => {
      for (const f of inp.files) { this.urls[f.name] = URL.createObjectURL(f); if (!this.list.includes(f.name)) this.list.push(f.name); }
      HUD.toast(`🎵 Добавлено песен: ${inp.files.length}`);
    };
    inp.click();
  },
  remove(name) {
    if (this.native()) window.Android.removeMusic(name);
    this.list = this.list.filter(n => n !== name);
    if (Radio.st === MY_ST && Radio.cur && Radio.cur[0] === name) Radio.tune(true);
  },
};
window.onMyMusic = (list, info) => {
  if (!list) { HUD.toast('⚠ ' + (info || 'Не получилось')); return; }
  MyMusic.list = list;
  if (info && Number(info) > 0) HUD.toast(`🎵 Добавлено песен: ${info}`);
};
const MY_ST = STATIONS.length;
STATIONS.push({ name: 'Моя музыка', sub: 'твои песни с телефона', color: '#7CFF6B', my: true, tracks: [] });

const Radio = {
  st: -1,            // текущая станция, -1 — выключено
  el: null, cur: null, vol: 0.55,

  audio() {
    if (!this.el) {
      this.el = new Audio(); this.el.preload = 'auto';
      this.el.addEventListener('ended', () => this.tune(true));
      this.el.addEventListener('error', () => { if (this.st === MY_ST && MyMusic.list.length > 1) setTimeout(() => this.tune(true), 500); });
    }
    return this.el;
  },

  // что сейчас «в эфире» станции: трек и секунда в нём
  onAir(i) {
    const S = STATIONS[i], total = S.tracks.reduce((a, t) => a + t[2], 0);
    let t = (Date.now() / 1000 + i * 977) % total;
    for (const tr of S.tracks) { if (t < tr[2]) return { tr, t }; t -= tr[2]; }
    return { tr: S.tracks[0], t: 0 };
  },

  tune(next) {
    if (this.st < 0) return;
    const a = this.audio();
    if (this._seek) { a.removeEventListener('loadedmetadata', this._seek); this._seek = null; }
    if (this.st === MY_ST) {   // свои песни — по очереди, с начала
      const L = MyMusic.list.length ? MyMusic.list : MyMusic.load();
      if (!L.length) { this.cur = ['', 'нет песен — добавь: телефон → Музыка']; a.pause(); return; }
      if (next) MyMusic.i = (MyMusic.i + 1) % L.length;
      MyMusic.i = MyMusic.i % L.length;
      const name = L[MyMusic.i];
      this.cur = [name, MyMusic.title(name)];
      a.src = MyMusic.url(name);
      a.volume = Sfx.on ? this.vol : 0;
      a.play().catch(() => {});
      return;
    }
    const { tr, t } = this.onAir(this.st);
    this.cur = tr;
    a.src = 'assets/music/' + tr[0] + '.mp3';
    const seek = this._seek = () => { try { a.currentTime = next ? 0 : Math.min(t, (a.duration || tr[2]) - 1); } catch (e) { /* ещё не готово */ } a.removeEventListener('loadedmetadata', seek); this._seek = null; };
    a.addEventListener('loadedmetadata', seek);
    a.volume = Sfx.on ? this.vol : 0;
    a.play().catch(() => {});
  },

  // станция, которую игрок выбрал сам: играет в любой машине, куда он сядет (и после перезапуска)
  pref: (() => { try { const v = localStorage.getItem('swinauto2.radio'); return v === null ? null : Number(v); } catch (e) { return null; } })(),

  set(i, quiet) {
    this.st = i;
    if (P.car) P.car.radio = i;
    if (!quiet) { this.pref = i; try { localStorage.setItem('swinauto2.radio', String(i)); } catch (e) { /* без хранилища */ } }
    if (i < 0) { if (this.el) this.el.pause(); this.cur = null; if (!quiet) HUD.toast('📻 Радио выключено'); return; }
    this.tune(false);
    if (!quiet) HUD.toast(`📻 ${STATIONS[i].name} — ${this.cur[1]}`);
    Sfx.tone(900, 0.04, 'sine', 0.03);
  },

  next() { this.set(this.st + 1 >= STATIONS.length ? -1 : this.st + 1); },

  // сел в машину: своя станция у каждой машины (первый раз — случайная)
  enter(c) {
    if (this.pref !== null && this.pref < STATIONS.length) c.radio = this.pref;   // любимая станция едет с тобой
    else if (c.radio === undefined) c.radio = c.m.heli ? -1 : Math.floor(Math.random() * MY_ST);
    this.set(c.radio, true);
    if (c.radio >= 0) HUD.toast(`📻 ${STATIONS[c.radio].name} — ${this.cur[1]}`);
  },
  exit() { if (this.el) this.el.pause(); this.st = -1; },

  // каждый кадр: играет только в машине во время игры, тише на паузе нельзя — просто стоп
  update() {
    if (!this.el || this.st < 0) return;
    const play = !Sfx.bg && !document.hidden && !!P.car && (G.state === 'play' || G.state === 'phone' || G.state === 'dialog' || G.state === 'map');
    if (play && this.el.paused && Sfx.on) this.el.play().catch(() => {});
    if ((!play || !Sfx.on) && !this.el.paused) this.el.pause();
    this.el.volume = Sfx.on ? this.vol : 0;
  },
};

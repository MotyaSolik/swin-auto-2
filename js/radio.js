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

const Radio = {
  st: -1,            // текущая станция, -1 — выключено
  el: null, cur: null, vol: 0.55,

  audio() {
    if (!this.el) {
      this.el = new Audio(); this.el.preload = 'auto';
      this.el.addEventListener('ended', () => this.tune(true));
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
    const a = this.audio(), { tr, t } = this.onAir(this.st);
    this.cur = tr;
    a.src = 'assets/music/' + tr[0] + '.mp3';
    const seek = () => { try { a.currentTime = next ? 0 : Math.min(t, (a.duration || tr[2]) - 1); } catch (e) { /* ещё не готово */ } a.removeEventListener('loadedmetadata', seek); };
    a.addEventListener('loadedmetadata', seek);
    a.volume = Sfx.on ? this.vol : 0;
    a.play().catch(() => {});
  },

  set(i, quiet) {
    this.st = i;
    if (P.car) P.car.radio = i;
    if (i < 0) { if (this.el) this.el.pause(); this.cur = null; if (!quiet) HUD.toast('📻 Радио выключено'); return; }
    this.tune(false);
    if (!quiet) HUD.toast(`📻 ${STATIONS[i].name} — ${this.cur[1]}`);
    Sfx.tone(900, 0.04, 'sine', 0.03);
  },

  next() { this.set(this.st + 1 >= STATIONS.length ? -1 : this.st + 1); },

  // сел в машину: своя станция у каждой машины (первый раз — случайная)
  enter(c) {
    if (c.radio === undefined) c.radio = c.m.heli ? -1 : Math.floor(Math.random() * STATIONS.length);
    this.set(c.radio, true);
    if (c.radio >= 0) HUD.toast(`📻 ${STATIONS[c.radio].name} — ${this.cur[1]}`);
  },
  exit() { if (this.el) this.el.pause(); this.st = -1; },

  // каждый кадр: играет только в машине во время игры, тише на паузе нельзя — просто стоп
  update() {
    if (!this.el || this.st < 0) return;
    const play = !!P.car && (G.state === 'play' || G.state === 'phone' || G.state === 'dialog' || G.state === 'map');
    if (play && this.el.paused && Sfx.on) this.el.play().catch(() => {});
    if ((!play || !Sfx.on) && !this.el.paused) this.el.pause();
    this.el.volume = Sfx.on ? this.vol : 0;
  },
};

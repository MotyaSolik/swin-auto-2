'use strict';
// ---------- Новогодняя обнова: снег, ёлка, гирлянды, подарки, салют, Дед Хрюроз ----------
// Включается сама с 1 декабря по 20 января (по дате на телефоне), потом город возвращается к обычному виду.

const NY_LINES = ['Хо-хо-хрю! С Новым годом!', 'Был хорошим поросёнком в этом году?', 'Подарки спрятаны по всему городу!',
  'Колбасный Король в этом году получит уголёк.', 'Не забудь загадать желание под бой курантов!', 'Мои олени — это кабаны. Не говори никому.'];

const NY = {
  force: null,        // админ может включить/выключить вручную
  gifts: [], built: false, bursts: [], fwT: 3, santa: null, santaT: 0, newYearShown: false,

  on() {
    if (this.force !== null) return this.force;
    const d = new Date(), m = d.getMonth(), day = d.getDate();
    return m === 11 || (m === 0 && day <= 20);
  },
  data() { G.ny = G.ny || { got: [] }; return G.ny; },

  // ёлка в самом большом парке у центра и 25 подарков по городу
  init() {
    const N = World.N, cx = World.L * 0.45 * T, cy = N * 0.5 * T;
    let best = null, bd = 1e18;
    for (const d of World.decor) if (d.type === 'fountain') { const dd = d2(d.x, d.y, cx, cy); if (dd < bd) { bd = dd; best = d; } }
    this.tree = best ? { x: best.x, y: best.y } : World.places.bacon;
    if (best) { const p = { x: this.tree.x, y: this.tree.y, r: 34, k: 'tree' }; const k = Math.floor(p.y / T) * N + Math.floor(p.x / T); if (!World.propGrid.has(k)) World.propGrid.set(k, []); World.propGrid.get(k).push(p); }
    const R = mulberry32(2027);
    this.gifts = [];
    for (let k = 0; k < 400 && this.gifts.length < 25; k++) {
      const tx = Math.floor(R() * World.L), ty = Math.floor(R() * N), t = World.type(tx, ty);
      if (t !== TL.WALK && t !== TL.PARK && t !== TL.SAND) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
      if (this.gifts.some(g => d2(g.x, g.y, x, y) < 600 * 600)) continue;
      this.gifts.push({ i: this.gifts.length, x, y, col: ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa'][this.gifts.length % 5] });
    }
    if (this.on()) TXT.menuNews.unshift('🎄 Порт-Окорок встречает Новый год! По городу спрятаны 25 подарков, у ёлки ждёт Дед Хрюроз.', 'Колбасный Король заказал себе на Новый год корону побольше. Ветчина против.');
  },
  left() { if (!this.on()) return []; const got = this.data().got; return this.gifts.filter(g => !got.includes(g.i)); },
  nearestGift() { const o = playerPos(); let b = null, bd = 1e18; for (const g of this.left()) { const d = d2(g.x, g.y, o.x, o.y); if (d < bd) { bd = d; b = g; } } return b; },

  tick(dt) {
    if (!this.on() || G.state !== 'play') return;
    const o = playerPos(), d = this.data();
    // подбираем подарки (пешком или на машине)
    for (const g of this.left()) if (d2(g.x, g.y, o.x, o.y) < 46 * 46) {
      d.got.push(g.i);
      const n = d.got.length, pay = n >= this.gifts.length ? 10000 : 300;
      P.money += pay; Sfx.cash(); Sfx.jingle(true); FX.text(g.x, g.y, '🎁 +' + fmtMoney(pay), '#ffd54a');
      HUD.big(n >= this.gifts.length ? 'ВСЕ ПОДАРКИ СОБРАНЫ!' : 'ПОДАРОК!', n >= this.gifts.length ? 'Ты — главный Дед Хрюроз Порт-Окорока! +$10 000' : `${n} из ${this.gifts.length} · ${pick(['Носки с пятачками', 'Мандарины', 'Шоколадный желудь', 'Свитер с оленем', 'Хлопушка', 'Сертификат в «Хрю-Шик»'])}`, '#ff3d5c', 2.5);
      if (n >= this.gifts.length) Dodo.news('Все 25 новогодних подарков Порт-Окорока найдены! Дед Хрюроз прослезился.');
      Save.save();
    }
    // Дед Хрюроз у ёлки
    if (!this.santa || this.santa.dead) {
      this.santa = null;
      if (this.tree && d2(o.x, o.y, this.tree.x, this.tree.y) < 1200 * 1200) {
        const s = World.nearestTile(this.tree.x + 60, this.tree.y + 30, [TL.WALK, TL.PARK]), p = spawnPed(s.x, s.y);
        if (p) { p.shirt = '#c62828'; p.skin = '#f9c0cb'; p.hat = 'santa'; p.vip = 'santa'; p.mission = true; p.state = 'idle'; p.maxHp = p.hp = 300; this.santa = p; }
      }
    } else {
      const p = this.santa;
      if (p.state === 'walk' && d2(p.x, p.y, this.tree.x, this.tree.y) > 160 * 160) { p.fx = this.tree.x - p.x; p.fy = this.tree.y - p.y; }
      this.santaT -= dt;
      if (this.santaT <= 0 && p.state !== 'down' && d2(p.x, p.y, o.x, o.y) < 100 * 100) { this.santaT = 8; p.sayIt(pick(NY_LINES)); }
    }
    // полночь 1 января: большой салют
    const now = new Date();
    if (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0 && !this.newYearShown) {
      this.newYearShown = true;
      HUD.big('🎆 С НОВЫМ ГОДОМ!', `Порт-Окорок поздравляет с ${now.getFullYear()} годом!`, '#ffd54a', 6); Sfx.jingle(true);
    }
  },
  santaNear() { const p = this.santa; return this.on() && p && p.state !== 'down' && near(p, 70); },
  santaGift() {
    const key = 'swinauto2.santa', today = new Date().toDateString();
    let last = null; try { last = localStorage.getItem(key); } catch (e) { /* без хранилища */ }
    if (last === today) { this.santa.sayIt('Подарок — раз в день! Приходи завтра, хо-хо-хрю!'); return; }
    try { localStorage.setItem(key, today); } catch (e) { /* без хранилища */ }
    const pay = randi(4, 10) * 100; P.money += pay; Sfx.cash(); Sfx.jingle(true);
    Game.dialog('Дед Хрюроз', 'Новогодний подарок', `Хо-хо-хрю! Держи подарок — ${fmtMoney(pay)}! А ещё по городу спрятаны подарки: осталось ${this.left().length}. Ищи их на карте — красные точки.`, null, null);
    Save.save();
  },

  // ---------- 3D: ёлка, гирлянды, подарки, снег, салют ----------
  build() {
    if (this.built || !R3D.ok) return;
    this.built = true;
    const sc = R3D.scene, parts = [], t = this.tree;
    // ёлка
    parts.push({ geo: GEO.cylLo, m: M4(t.x, 12, t.y, 0, 0, 0, 5, 24, 5), color: '#6b4a2e' });
    for (let k = 0; k < 5; k++) parts.push({ geo: GEO.cone, m: M4(t.x, 34 + k * 26, t.y, 0, k * 0.5, 0, 46 - k * 8, 44, 46 - k * 8), color: k % 2 ? '#1f7a3a' : '#2a8a45' });
    parts.push({ geo: GEO.cyl, m: M4(t.x, 2, t.y, 0, 0, 0, 34, 4, 34), color: '#c62828' });
    const treeMesh = new THREE.Mesh(mergeParts(parts), R3D.M.vcol); treeMesh.castShadow = true; sc.add(treeMesh);
    this.star = new THREE.Mesh(GEO.ico, new THREE.MeshBasicMaterial({ color: '#ffd54a' })); this.star.position.set(t.x, 178, t.y); this.star.scale.setScalar(9); sc.add(this.star);
    // огоньки: на ёлке, на фонарях, по краю крыш знаковых зданий
    const pts = [];
    for (let i = 0; i < 70; i++) { const h = i / 70, a = i * 2.4, r = 44 * (1 - h) + 6; pts.push([t.x + Math.cos(a) * r, 16 + h * 150, t.y + Math.sin(a) * r]); }
    for (const l of R3D.lampPos || []) pts.push([l.x, 39.5, l.z]);
    for (const bi of R3D.bInfo || []) if (bi.b.label) {
      for (let x = bi.x0; x <= bi.x1; x += 16) pts.push([x, bi.h + 5, bi.z0 - 1], [x, bi.h + 5, bi.z1 + 1]);
      for (let z = bi.z0; z <= bi.z1; z += 16) pts.push([bi.x0 - 1, bi.h + 5, z], [bi.x1 + 1, bi.h + 5, z]);
    }
    this.bulbs = new THREE.InstancedMesh(GEO.sphLo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), pts.length);
    pts.forEach((p, i) => this.bulbs.setMatrixAt(i, M4(p[0], p[1], p[2], 0, 0, 0, 2.6, 2.6, 2.6)));
    this.bulbN = pts.length; sc.add(this.bulbs);
    // подарки
    this.giftBox = new THREE.InstancedMesh(GEO.box, new THREE.MeshLambertMaterial({ color: '#ffffff' }), this.gifts.length);
    this.giftRib = new THREE.InstancedMesh(GEO.box, new THREE.MeshBasicMaterial({ color: '#ffd54a' }), this.gifts.length * 2);
    this.gifts.forEach(g => this.giftBox.setColorAt(g.i, new THREE.Color(g.col)));
    this.giftBox.frustumCulled = this.giftRib.frustumCulled = false; this.giftBox.castShadow = true;
    sc.add(this.giftBox, this.giftRib);
    // снегопад
    const n = 1400, pos = new Float32Array(n * 3), R = mulberry32(31);
    this.flakes = [];
    for (let i = 0; i < n; i++) this.flakes.push({ x: (R() - 0.5) * 1500, y: R() * 600, z: (R() - 0.5) * 1500, s: R() * TAU });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 4.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }));
    this.snow.frustumCulled = false; sc.add(this.snow);
    // иней: светлее земля, крыши и кроны
    this.frost = [];
    sc.traverse(o => { if (o.material && !Array.isArray(o.material) && o.material.map && o.material.alphaTest > 0) { o.material.emissive = new THREE.Color('#b8c8dc'); this.frost.push([o.material, 0.2]); } });
    for (const m of [R3D.M.roofs, R3D.M.leaf]) { m.emissive = new THREE.Color('#dde8f4'); this.frost.push([m, m === R3D.M.roofs ? 0.3 : 0.16]); }
  },

  render(dt) {
    if (!R3D.ok) return;
    const on = this.on();
    if (on && !this.built) this.build();
    if (!this.built) return;
    for (const o of [this.bulbs, this.giftBox, this.giftRib, this.star]) o.visible = on;
    for (const [m, k] of this.frost) m.emissiveIntensity = on ? k * (1 - (R3D.nightK || 0) * 0.85) : 0;   // иней: днём заметен, ночью не светится
    if (!on) { this.snow.visible = false; return; }
    // мигающие огоньки
    this.blinkT = (this.blinkT || 0) - dt;
    if (this.blinkT <= 0) {
      this.blinkT = 0.45; this.phase = (this.phase || 0) + 1;
      const pal = ['#ff3d5c', '#ffd54a', '#3fe0c5', '#4fc3ff', '#ff8fc0', '#7CFF6B'], c = new THREE.Color();
      for (let i = 0; i < this.bulbN; i++) this.bulbs.setColorAt(i, c.set(pal[(i + this.phase) % pal.length]).multiplyScalar((i + this.phase) % 3 ? 1 : 0.35));
      this.bulbs.instanceColor.needsUpdate = true;
    }
    this.star.rotation.y += dt * 1.2;
    // подарки крутятся и подпрыгивают
    const got = this.data().got;
    for (const g of this.gifts) {
      const taken = got.includes(g.i), b = Math.abs(Math.sin(G.time * 3 + g.i)) * 4, r = G.time * 1.5 + g.i, s = taken ? 0.001 : 1;
      this.giftBox.setMatrixAt(g.i, M4(g.x, 8 + b, g.y, 0, r, 0, 14 * s, 14 * s, 14 * s));
      this.giftRib.setMatrixAt(g.i * 2, M4(g.x, 8 + b, g.y, 0, r, 0, 15 * s, 15 * s, 3 * s));
      this.giftRib.setMatrixAt(g.i * 2 + 1, M4(g.x, 8 + b, g.y, 0, r, 0, 3 * s, 15 * s, 15 * s));
    }
    this.giftBox.instanceMatrix.needsUpdate = this.giftRib.instanceMatrix.needsUpdate = true;
    // снег
    const k = Weather.snow || 0;
    this.snow.visible = k > 0.02 && G.state !== 'title';
    if (this.snow.visible) {
      const A = this.snow.geometry.attributes.position.array, c = R3D.cam.position;
      this.flakes.forEach((f, i) => {
        f.y -= 55 * dt; f.s += dt; f.x += Math.sin(f.s) * 18 * dt;
        if (f.y < 0) { f.y += 600; f.x = (Math.random() - 0.5) * 1500; f.z = (Math.random() - 0.5) * 1500; }
        A[i * 3] = c.x + f.x; A[i * 3 + 1] = c.y - 300 + f.y; A[i * 3 + 2] = c.z + f.z;
      });
      this.snow.geometry.attributes.position.needsUpdate = true;
      this.snow.material.opacity = 0.85 * k;
    }
    this.fireworks(dt);
  },

  // салют: ночью над городом, в новогоднюю ночь — почти без перерыва
  fireworks(dt) {
    const now = new Date(), nyNight = (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() < 2) || (now.getMonth() === 11 && now.getDate() === 31 && now.getHours() >= 23);
    this.fwT -= dt;
    if (this.fwT <= 0 && (R3D.nightK > 0.6 || nyNight) && G.state !== 'title' && this.bursts.length < 8) {
      this.fwT = nyNight ? rand(0.3, 0.9) : rand(3, 8);
      const f = R3D.camFocus || R3D.cam.position, x = f.x + rand(-700, 700), z = f.z + rand(-700, 700), y = rand(320, 520);
      const n = 70, pos = new Float32Array(n * 3), vel = [], col = new THREE.Color(pick(['#ff3d5c', '#ffd54a', '#3fe0c5', '#4fc3ff', '#ff8fc0', '#7CFF6B', '#ffffff']));
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.acos(rand(-1, 1)), s = rand(90, 150); vel.push(Math.sin(e) * Math.cos(a) * s, Math.cos(e) * s, Math.sin(e) * Math.sin(a) * s); pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: 7, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      pts.frustumCulled = false; R3D.scene.add(pts);
      this.bursts.push({ pts, vel, t: 0 });
      setTimeout(() => { if (Sfx.ctx && Sfx.on) { Sfx.noise(0.5, 0.18, 700); Sfx.tone(rand(180, 260), 0.3, 'triangle', 0.03, 60); } }, 300);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]; b.t += dt;
      const A = b.pts.geometry.attributes.position.array;
      for (let j = 0; j < b.vel.length; j += 3) { b.vel[j + 1] -= 60 * dt; A[j] += b.vel[j] * dt; A[j + 1] += b.vel[j + 1] * dt; A[j + 2] += b.vel[j + 2] * dt; b.vel[j] *= 0.985; b.vel[j + 2] *= 0.985; }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.t / 2.2);
      if (b.t > 2.2) { R3D.scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); this.bursts.splice(i, 1); }
    }
  },

  // главное меню: падающий снег и поздравление
  drawMenu(g, L) {
    if (!this.on()) return;
    this.menuFlakes = this.menuFlakes || Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: rand(1.5, 4), v: rand(0.04, 0.12) }));
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of this.menuFlakes) {
      f.y += f.v / 60; if (f.y > 1) { f.y = 0; f.x = Math.random(); }
      g.beginPath(); g.arc((f.x + Math.sin(G.time + f.s) * 0.01) * W, f.y * H, f.s, 0, TAU); g.fill();
    }
    g.textAlign = 'left'; g.font = `${Math.max(13, L.logoS * 0.24)}px ${FONT}`;
    outlined(g, '🎄 С Новым годом!', L.pad + 8, L.logoY - L.logoS * 0.85, '#ff3d5c', '#000', 4);
  },
};

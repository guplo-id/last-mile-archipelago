// The courier's day: ride, pick parcels at the hub, choose your own route
// across the archipelago, and finish thirty deliveries before dusk. Systems
// interlock on purpose — fuel, weather, parcel integrity, COD cash in hand,
// reputation, upgrades and feats all push on the same route decision.

import { WORLD, DISTRICTS, CHANNELS, ROADS_X, ROADS_Y, HUB, WARUNGS, UPGRADES, FEATS, buildWorld, rng } from './world.js';

export function newGame(seed = 20261225) {
  const world = buildWorld(seed);
  return {
    seed, world, t: 0, clock: 8 * 60, // minutes since midnight; day ends 19:00
    weather: 'clear', weatherT: 55, rain: 0,
    player: { x: HUB.x, y: HUB.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2, speed: 0, crashT: 0 },
    fuel: 100, money: 20000, codCash: 0, reputation: 5, xp: 0, level: 1,
    carried: [], delivered: 0, streak: 0, bestStreak: 0, crashes: 0,
    upgrades: new Set(), feats: new Set(), featFlags: {},
    popups: [], callout: '', calloutT: 0, dialog: null,
    cekdulu: null, shopOpen: false, mapOpen: false, featsOpen: false,
    over: false, won: false, paused: false, started: false,
    traffic: makeTraffic(seed), shake: 0, bridgesUsed: new Set(),
    stats: { fragileClean: 0, cekFilmed: 0, pinsFound: 0, setor: 0, warung: 0, fastest: 999 },
    questClock: 0,
  };
}

function makeTraffic(seed) {
  const rand = rng(seed + 7);
  const out = [];
  for (let i = 0; i < 14; i++) {
    const horizontal = rand() < 0.5;
    out.push({
      horizontal,
      lane: horizontal ? ROADS_Y[Math.floor(rand() * ROADS_Y.length)] + (rand() < 0.5 ? -14 : 14)
        : ROADS_X[Math.floor(rand() * ROADS_X.length)] + (rand() < 0.5 ? -14 : 14),
      pos: 150 + rand() * 2200, dir: rand() < 0.5 ? 1 : -1,
      speed: 90 + rand() * 70, hue: Math.floor(rand() * 360),
    });
  }
  return out;
}

export const bagCapacity = (g) => (g.upgrades.has('bag') ? 5 : 3);
export const activeQuest = (g) => g.world.quests.find((q) => q.state === 'carried') || null;
export const districtAt = (x, y) => DISTRICTS.find((d) => x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h)?.name || 'The Bridges';

function onRoad(x, y) {
  return ROADS_X.some((rx) => Math.abs(rx - x) < 34) || ROADS_Y.some((ry) => Math.abs(ry - y) < 34);
}
function inWater(x, y) {
  return CHANNELS.some((c) => x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) && !onRoad(x, y);
}

function popup(g, x, y, text, color = '#ffd166') {
  g.popups.push({ x, y, text, color, t: 0 });
}
function callout(g, text) { g.callout = text; g.calloutT = 4; }
function earnFeat(g, i) {
  if (g.feats.has(i)) return;
  g.feats.add(i);
  callout(g, `★ Feat unlocked: ${FEATS[i]} (${g.feats.size}/24)`);
  g.money += 1000;
}

export function update(g, dt, input) {
  if (g.over || g.paused || g.shopOpen || g.mapOpen || g.featsOpen) return;
  g.t += dt;
  g.clock += dt * 1.15; // a working day in about nine minutes of riding
  if (g.clock >= 19 * 60) return endDay(g);
  g.calloutT = Math.max(0, g.calloutT - dt);
  g.popups = g.popups.filter((p) => (p.t += dt) < 1.8);
  g.shake = Math.max(0, g.shake - dt * 3);

  // Weather fronts roll in; rain makes the roads honest.
  g.weatherT -= dt;
  if (g.weatherT <= 0) {
    const order = ['clear', 'cloudy', 'rain', 'storm', 'rain', 'clear'];
    const next = order[(order.indexOf(g.weather) + 1 + Math.floor(Math.random() * 2)) % order.length];
    g.weather = next; g.weatherT = 45 + Math.random() * 40;
    if (next === 'rain') callout(g, '🌧 Rain over the archipelago — roads are slippery');
    if (next === 'storm') callout(g, '⛈ Storm! Fragile parcels and COD cash at risk');
    if (next === 'clear') callout(g, '☀ Skies clearing — clean-sweep weather');
  }
  const targetRain = g.weather === 'rain' ? 0.65 : g.weather === 'storm' ? 1 : 0;
  g.rain += (targetRain - g.rain) * Math.min(1, dt * 0.8);

  rideBike(g, dt, input);
  movePeople(g, dt);
  checkStops(g, input);
  if (g.cekdulu) {
    g.cekdulu.t -= dt;
    if (g.cekdulu.t <= 0) finishCekDulu(g);
  }
  if (g.carried.length) g.questClock += dt;
}

function rideBike(g, dt, input) {
  const p = g.player;
  const wet = g.rain > 0.25 && !g.upgrades.has('rain');
  const stormSlow = g.weather === 'storm' && !g.upgrades.has('coat') ? 0.78 : 1;
  const offRoad = !onRoad(p.x, p.y) && !g.upgrades.has('suspension');
  let top = 330 * stormSlow * (offRoad ? 0.55 : 1);
  if (g.upgrades.has('engine')) top *= 1.18;
  if (input.boost && g.fuel > 0) top *= 1.45;

  const turn = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const grip = wet ? 1.55 : 2.5;
  if (Math.abs(p.speed) > 4) p.angle += turn * grip * dt * Math.sign(p.speed) * Math.min(1, Math.abs(p.speed) / 140);
  if (input.up && g.fuel > 0) p.speed += (wet ? 210 : 300) * dt;
  if (input.down) p.speed -= (g.upgrades.has('brakes') ? 520 : 300) * dt;
  p.speed -= p.speed * (input.up ? 0.55 : 1.5) * dt; // engine drag / coast
  p.speed = Math.max(-90, Math.min(top, p.speed));
  if (g.fuel <= 0) p.speed -= p.speed * 2 * dt;

  const slide = wet ? 0.35 : 0; // a little drift keeps wet corners lively
  p.vx = Math.cos(p.angle) * p.speed - Math.sin(p.angle) * turn * slide * Math.abs(p.speed) * 0.4;
  p.vy = Math.sin(p.angle) * p.speed + Math.cos(p.angle) * turn * slide * Math.abs(p.speed) * 0.4;
  let nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  nx = Math.max(40, Math.min(WORLD.w - 40, nx));
  ny = Math.max(40, Math.min(WORLD.h - 40, ny));

  if (inWater(nx, ny)) { // the channels are not a shortcut
    crash(g, 0.4); p.speed *= 0.25; return;
  }
  for (const b of g.world.buildings) {
    if (nx > b.x - 14 && nx < b.x + b.w + 14 && ny > b.y - 14 && ny < b.y + b.h + 14) {
      if (Math.abs(p.speed) > 150) crash(g, Math.abs(p.speed) / 330);
      p.speed *= -0.18; nx = p.x; ny = p.y; break;
    }
  }
  p.x = nx; p.y = ny;
  p.crashT = Math.max(0, p.crashT - dt);

  const burn = Math.abs(p.speed) / 330 * dt * (g.upgrades.has('battery') ? 0.55 : 0.9);
  g.fuel = Math.max(0, g.fuel - burn);
  if (g.fuel === 0 && !g.featFlags.fuelWarned) { g.featFlags.fuelWarned = true; callout(g, '⛽ Tank empty! Push to a warung or the hub'); }

  for (const c of CHANNELS) if (p.x > c.x && p.x < c.x + c.w) g.bridgesUsed.add(Math.round(p.y / 100));
  if (g.bridgesUsed.size >= 3) earnFeat(g, 6);
}

function crash(g, force) {
  const p = g.player;
  if (p.crashT > 0) return;
  p.crashT = 0.7; g.crashes++; g.shake = Math.min(1, force + 0.3); g.streak = 0;
  const dmg = (g.upgrades.has('box') ? 6 : 13) * force;
  for (const q of g.carried) if (q.type === 'fragile') q.integrity = Math.max(0, q.integrity - dmg);
  if (g.codCash > 60000 && !g.upgrades.has('wallet') && Math.random() < 0.5) {
    const lost = Math.floor(g.codCash * 0.15);
    g.codCash -= lost;
    popup(g, p.x, p.y - 30, `COD cash scattered! -Rp${lost.toLocaleString('id-ID')}`, '#ff7b6b');
  } else popup(g, p.x, p.y - 30, '💥 Crash!', '#ff7b6b');
}

function movePeople(g, dt) {
  for (const n of g.world.npcs) {
    n.phase += dt;
    n.x += Math.cos(n.dir) * n.speed * dt;
    n.y += Math.sin(n.dir) * n.speed * dt;
    if (n.x < 80 || n.x > WORLD.w - 80 || n.y < 80 || n.y > WORLD.h - 80 || Math.random() < dt * 0.08) n.dir += Math.PI * (0.6 + Math.random() * 0.8);
  }
  for (const t of g.traffic) {
    const limit = t.horizontal ? WORLD.w - 120 : WORLD.h - 120;
    const tx = t.horizontal ? t.pos : t.lane, ty = t.horizontal ? t.lane : t.pos;
    const yields = g.upgrades.has('horn') && Math.hypot(tx - g.player.x, ty - g.player.y) < 150;
    t.pos += t.dir * t.speed * (yields ? 0.35 : 1) * dt; // Friendly Horn: traffic makes room
    if (t.pos > limit) { t.pos = limit; t.dir = -1; }
    if (t.pos < 120) { t.pos = 120; t.dir = 1; }
    const x = t.horizontal ? t.pos : t.lane, y = t.horizontal ? t.lane : t.pos;
    const p = g.player;
    if (Math.hypot(x - p.x, y - p.y) < 34 && Math.abs(p.speed) > 60) crash(g, 0.7);
  }
}

// E is the courier's one verb: load at the hub, setor COD, refuel, deliver.
function checkStops(g, input) {
  const p = g.player;
  const nearHub = Math.hypot(p.x - HUB.x, p.y - HUB.y) < 95;
  const warung = WARUNGS.find((w) => Math.hypot(p.x - w.x, p.y - w.y) < 80);
  const drop = g.carried.find((q) => q.revealed && Math.hypot(p.x - q.x, p.y - q.y) < 62);
  const resident = g.world.npcs.find((n) => Math.hypot(p.x - n.x, p.y - n.y) < 70);
  g.prompt = null;
  if (g.cekdulu) g.prompt = `🎥 Filming the sealed label… buyer decides in ${Math.ceil(g.cekdulu.t)}s`;
  else if (drop) g.prompt = `Press E — deliver to ${drop.name} (${drop.goods})`;
  else if (nearHub && g.codCash > 0) g.prompt = `Press E — setor COD Rp${g.codCash.toLocaleString('id-ID')} at the hub`;
  else if (nearHub && g.carried.length < bagCapacity(g)) g.prompt = `Press E — load parcels (${g.carried.length}/${bagCapacity(g)} in bag) · U upgrades`;
  else if (warung) g.prompt = `Press E — ${warung.name}: fuel + parcel repair (Rp3.000)`;
  else if (resident) g.prompt = `“${resident.line}”`;

  if (!input.interact || Math.abs(p.speed) > 60) return;
  input.interact = false;
  if (drop && !g.cekdulu) return deliver(g, drop);
  if (nearHub) {
    if (g.codCash > 0) {
      g.stats.setor += g.codCash;
      popup(g, HUB.x, HUB.y - 50, `Setor COD Rp${g.codCash.toLocaleString('id-ID')} ✓`, '#7be495');
      g.codCash = 0;
      if (g.stats.setor >= 200000) earnFeat(g, 4);
      return;
    }
    loadParcels(g);
    return;
  }
  if (warung && g.money >= 3000) {
    g.money -= 3000; g.fuel = 100; g.stats.warung++;
    for (const q of g.carried) q.integrity = Math.min(100, q.integrity + 35);
    popup(g, warung.x, warung.y - 46, '⛽ Full tank, parcels re-taped', '#7be495');
    if (g.stats.warung >= 3) earnFeat(g, 14);
    return;
  }
  if (resident) askResident(g, resident);
}

function loadParcels(g) {
  const waiting = g.world.quests.filter((q) => q.state === 'waiting');
  if (!waiting.length) { callout(g, 'All thirty parcels are out — finish the route!'); return; }
  // The hub loads a geographic sweep: nearest cluster first, like a real route card.
  waiting.sort((a, b) => Math.hypot(a.x - HUB.x, a.y - HUB.y) - Math.hypot(b.x - HUB.x, b.y - HUB.y));
  // Keep the sweep geographic, but never load a bag of only no-landmark stops:
  // swap the nearest revealed parcel in when every loaded one is hidden.
  const firstBatch = waiting.slice(0, bagCapacity(g) - g.carried.length);
  if (firstBatch.length && firstBatch.every((q) => !q.revealed)) {
    const swap = waiting.findIndex((q) => q.revealed);
    if (swap > 0) waiting.unshift(waiting.splice(swap, 1)[0]);
  }
  let loaded = 0;
  while (g.carried.length < bagCapacity(g) && waiting.length) {
    const q = waiting.shift();
    q.state = 'carried'; q.integrity = 100;
    if (q.type === 'nopatokan' && g.upgrades.has('pins')) q.revealed = true;
    g.carried.push(q); loaded++;
  }
  g.questClock = 0;
  callout(g, `📦 Loaded ${loaded} parcel${loaded > 1 ? 's' : ''} — follow the pin, sweep one district clean`);
  if (g.carried.length >= 5) earnFeat(g, 8);
}

function askResident(g, resident) {
  const hidden = g.carried.find((q) => !q.revealed);
  if (hidden && Math.hypot(resident.x - hidden.x, resident.y - hidden.y) < 520) {
    hidden.revealed = true; g.stats.pinsFound++;
    callout(g, `📍 “Oh, ${hidden.name}? Gang sebelah sana.” Pin revealed!`);
    if (g.stats.pinsFound >= 5) earnFeat(g, 13);
  } else {
    g.dialog = { text: resident.line, t: 2.5 };
  }
}

function deliver(g, q) {
  if (q.type === 'cekdulu') {
    g.cekdulu = { quest: q, t: 4 };
    callout(g, '🎥 Cek Dulu: recording the sealed AWB before handover…');
    return;
  }
  completeDelivery(g, q, true);
}

function finishCekDulu(g) {
  const q = g.cekdulu.quest;
  g.cekdulu = null;
  g.stats.cekFilmed++;
  if (g.stats.cekFilmed >= 5) earnFeat(g, 12);
  const accepts = Math.random() < 0.85;
  if (accepts) completeDelivery(g, q, true);
  else {
    q.state = 'returned';
    g.carried = g.carried.filter((c) => c !== q);
    g.reputation = Math.max(1, g.reputation - 0.2);
    popup(g, q.x, q.y - 40, 'Buyer refused after Cek Dulu — parcel returns', '#ffb36b');
    callout(g, '↩ Refused at the door. The video protects you — no penalty points.');
  }
}

function completeDelivery(g, q, accepted) {
  q.state = 'done';
  g.carried = g.carried.filter((c) => c !== q);
  g.delivered++; g.streak++; g.bestStreak = Math.max(g.bestStreak, g.streak);
  let pay = q.pay;
  if (q.type === 'fragile') {
    if (q.integrity >= 60) { g.stats.fragileClean++; if (g.stats.fragileClean >= 5) earnFeat(g, 3); }
    else { pay = Math.floor(pay * 0.5); g.reputation = Math.max(1, g.reputation - 0.3); }
  }
  g.money += pay;
  if (q.cod) g.codCash += q.cod;
  g.xp += 20;
  if (g.xp >= g.level * 100) { g.level++; callout(g, `⭐ Courier level ${g.level}! The hub trusts you with more.`); }
  const mins = Math.floor(g.questClock);
  if (mins > 0 && mins < g.stats.fastest) g.stats.fastest = mins;
  g.questClock = 0; // the Speedy feat times each drop, not the whole bag
  popup(g, q.x, q.y - 44, `✓ ${q.name} +Rp${pay.toLocaleString('id-ID')}${q.cod ? ` · COD Rp${q.cod.toLocaleString('id-ID')}` : ''}`, '#7be495');
  if (g.streak >= 3) popup(g, q.x, q.y - 72, `🔥 Clean sweep ×${g.streak}`, '#ffd166');

  if (g.delivered === 1) earnFeat(g, 0);
  if (g.delivered >= 5 && g.clock < 12 * 60) earnFeat(g, 1);
  if (g.delivered >= 10) earnFeat(g, 9);
  if (g.delivered >= 15) earnFeat(g, 10);
  if (g.delivered >= 20) earnFeat(g, 18);
  if (g.delivered >= 30) earnFeat(g, 19);
  const perDistrict = {};
  for (const d of g.world.quests) if (d.state === 'done') perDistrict[d.district] = (perDistrict[d.district] || 0) + 1;
  if (Object.values(perDistrict).some((n) => n >= 5)) earnFeat(g, 2);
  if (Object.keys(perDistrict).length >= 6) earnFeat(g, 11);
  if (g.rain > 0.3) earnFeat(g, 5);
  if (g.clock > 18 * 60) earnFeat(g, 7); // Night Owl
  if (g.stats.fastest <= 40) earnFeat(g, 16);
  if (g.delivered >= 30) endDay(g);
}

export function buyUpgrade(g, i) {
  const u = UPGRADES[i];
  if (!u || g.upgrades.has(u.id) || g.money < u.price) return false;
  g.money -= u.price;
  g.upgrades.add(u.id);
  callout(g, `🛠 ${u.name} fitted — ${u.desc}`);
  return true;
}

function endDay(g) {
  g.over = true;
  g.won = g.delivered >= 30;
  if (g.reputation >= 4.8 && g.delivered >= 20) earnFeat(g, 20);
  if (g.crashes === 0 && g.delivered >= 10) earnFeat(g, 21);
  if (g.weather === 'storm') earnFeat(g, 22);
  if (g.won && g.feats.size >= 18) earnFeat(g, 23);
  g.score = g.delivered * 1000 + g.money + g.feats.size * 2500 + Math.round(g.reputation * 1000) - g.crashes * 300;
}

// Stage a real mid-route state for the cover screenshot: seven drops done,
// a fragile COD parcel aboard, rain at dusk, checklist part-ticked.
export function stageShot(g, kind) {
  g.started = true;
  const qs = g.world.quests;
  if (kind === 'start') return;
  const doneCount = kind === 'end' ? 30 : 7;
  if (kind === 'end') qs.forEach((q) => { q.state = 'done'; });
  else [0, 1, 2, 5, 6, 15, 16].forEach((i) => { qs[i].state = 'done'; });
  g.delivered = doneCount; g.streak = 4; g.bestStreak = 6;
  g.money = 68500; g.codCash = 132000; g.fuel = 62; g.level = 3; g.xp = 240;
  g.upgrades = new Set(['bag', 'rain', 'box']);
  g.feats = new Set([0, 1, 5, 8, 16]);
  if (kind === 'end') { g.clock = 18 * 60 + 40; endDay(g); return; }
  const aboard = qs.slice(17, 20); // Market Rows run, mid-map for the camera
  aboard.forEach((q) => { q.state = 'carried'; q.revealed = true; });
  aboard[0].type = 'fragile'; aboard[0].integrity = 84;
  g.carried = aboard;
  const target = aboard[0];
  g.player.x = target.x - 150; g.player.y = target.y + 205;
  g.player.angle = Math.atan2(target.y - g.player.y, target.x - g.player.x);
  g.player.speed = 210;
  if (kind === 'rain') { g.weather = 'rain'; g.rain = 0.8; g.clock = 16 * 60 + 50; }
  if (kind === 'map') { g.mapOpen = true; g.clock = 13 * 60 + 20; }
  if (kind === 'shop') { g.shopOpen = true; g.player.x = HUB.x; g.player.y = HUB.y + 60; g.clock = 11 * 60 + 5; }
  if (kind === 'cover') { g.weather = 'cloudy'; g.clock = 17 * 60 + 35; }
  g.callout = '🔥 Clean sweep ×4 — Market Rows almost done';
  g.calloutT = 99;
}

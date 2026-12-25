// Drawing the archipelago: district ground, water channels and bridges, the
// road net, rooftops with long dusk shadows, landmarks, residents, traffic,
// the courier, weather and light — then a HUD that shows every system at
// once, because the route decision lives in those numbers.

import { WORLD, DISTRICTS, CHANNELS, ROADS_X, ROADS_Y, HUB, WARUNGS, LANDMARKS, UPGRADES, FEATS } from './world.js';
import { bagCapacity, districtAt } from './game.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const rp = (n) => 'Rp' + n.toLocaleString('id-ID');

export function draw(ctx, g, W, H) {
  const p = g.player;
  const camX = clamp(p.x - W / 2, 0, Math.max(0, WORLD.w - W));
  const camY = clamp(p.y - H / 2, 0, Math.max(0, WORLD.h - H));
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * g.shake, (Math.random() - 0.5) * 10 * g.shake);
  drawWorld(ctx, g, camX, camY, W, H);
  ctx.restore();
  drawLight(ctx, g, W, H);
  if (g.rain > 0.05) drawRain(ctx, g, W, H);
  drawHud(ctx, g, W, H);
  if (g.mapOpen) drawFullMap(ctx, g, W, H);
  if (g.shopOpen) drawShop(ctx, g, W, H);
  if (g.featsOpen) drawFeats(ctx, g, W, H);
  if (!g.started) drawTitle(ctx, g, W, H);
  if (g.over) drawDayEnd(ctx, g, W, H);
  if (g.paused && g.started && !g.over) banner(ctx, W, H, 'Paused — P to ride on');
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const visible = (x, y, camX, camY, W, H, m = 90) => x > camX - m && x < camX + W + m && y > camY - m && y < camY + H + m;

function drawWorld(ctx, g, camX, camY, W, H) {
  ctx.fillStyle = '#2e7fa8'; // the sea around everything
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-camX, -camY);

  for (const d of DISTRICTS) {
    ctx.fillStyle = d.ground;
    roundRect(ctx, d.x - 46, d.y - 46, d.w + 92, d.h + 92, 46); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(d.name.toUpperCase(), d.x + 16, d.y + 6);
  }
  // Channels cut the islands apart; bridge decks carry the roads over.
  for (const c of CHANNELS) {
    const grad = ctx.createLinearGradient(c.x, c.y, c.x + c.w, c.y);
    grad.addColorStop(0, '#2a7196'); grad.addColorStop(0.5, '#3d97c4'); grad.addColorStop(1, '#2a7196');
    ctx.fillStyle = grad;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
    for (let y = c.y + 30; y < c.y + c.h; y += 74) {
      ctx.beginPath(); ctx.moveTo(c.x + 12, y); ctx.quadraticCurveTo(c.x + c.w / 2, y + 10, c.x + c.w - 12, y); ctx.stroke();
    }
  }

  // Roads: asphalt, centre dashes, bridge rails.
  ctx.lineCap = 'round';
  for (const x of ROADS_X) road(ctx, x, 60, x, WORLD.h - 60);
  for (const y of ROADS_Y) road(ctx, 60, y, WORLD.w - 60, y);
  ctx.strokeStyle = '#f4e3b2'; ctx.lineWidth = 3; ctx.setLineDash([16, 18]);
  for (const x of ROADS_X) line(ctx, x, 60, x, WORLD.h - 60);
  for (const y of ROADS_Y) line(ctx, 60, y, WORLD.w - 60, y);
  ctx.setLineDash([]);

  // Route line to the next carried parcel — the courier's sweep, drawn.
  const next = g.carried.find((q) => q.revealed);
  if (next && g.started) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 5; ctx.setLineDash([4, 14]);
    ctx.beginPath(); ctx.moveTo(g.player.x, g.player.y);
    ctx.lineTo(next.x, g.player.y); ctx.lineTo(next.x, next.y); ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const t of g.world.trees) if (visible(t.x, t.y, camX, camY, W, H)) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; circle(ctx, t.x + 5, t.y + 7, t.r);
    ctx.fillStyle = '#4a7d46'; circle(ctx, t.x, t.y, t.r);
    ctx.fillStyle = '#5d9a57'; circle(ctx, t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.62);
  }
  for (const b of g.world.buildings) if (visible(b.x + b.w / 2, b.y + b.h / 2, camX, camY, W, H, 140)) drawBuilding(ctx, b, g);
  for (const l of LANDMARKS) drawLandmark(ctx, l, g);
  drawHub(ctx, g);
  for (const w of WARUNGS) drawWarung(ctx, w);

  for (const q of g.world.quests) {
    if (q.state === 'done' || q.state === 'returned') continue;
    if (q.state === 'waiting') continue;
    drawPin(ctx, q, g);
  }
  for (const n of g.world.npcs) if (visible(n.x, n.y, camX, camY, W, H)) drawPerson(ctx, n, g);
  for (const t of g.traffic) {
    const x = t.horizontal ? t.pos : t.lane, y = t.horizontal ? t.lane : t.pos;
    if (visible(x, y, camX, camY, W, H)) drawScooter(ctx, x, y, t.horizontal ? (t.dir > 0 ? 0 : Math.PI) : (t.dir > 0 ? Math.PI / 2 : -Math.PI / 2), `hsl(${t.hue} 55% 55%)`, false);
  }
  drawCourier(ctx, g);

  ctx.font = `700 17px ${FONT}`; ctx.textAlign = 'center';
  for (const pop of g.popups) {
    ctx.globalAlpha = 1 - pop.t / 1.8;
    ctx.fillStyle = 'rgba(10,25,35,0.75)';
    const w = ctx.measureText(pop.text).width + 22;
    roundRect(ctx, pop.x - w / 2, pop.y - pop.t * 34 - 16, w, 28, 14); ctx.fill();
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y - pop.t * 34 + 4);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  ctx.restore();
}

function road(ctx, x1, y1, x2, y2) {
  ctx.strokeStyle = '#8a8378'; ctx.lineWidth = 58; line(ctx, x1, y1, x2, y2);
  ctx.strokeStyle = '#4c4a4d'; ctx.lineWidth = 50; line(ctx, x1, y1, x2, y2);
}
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawBuilding(ctx, b, g) {
  const dusk = g.clock > 17 * 60;
  ctx.fillStyle = 'rgba(40,30,20,0.28)';
  roundRect(ctx, b.x + 7, b.y + 9, b.w, b.h, 6); ctx.fill();
  ctx.fillStyle = b.wall; roundRect(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
  ctx.fillStyle = b.roof; roundRect(ctx, b.x + 5, b.y + 5, b.w - 10, b.h - 10, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2;
  line(ctx, b.x + 5, b.y + b.h / 2, b.x + b.w - 5, b.y + b.h / 2);
  // Windows glow as the day fades — the city clocks out, the courier rides on.
  const lit = dusk || g.weather === 'storm';
  ctx.fillStyle = lit ? '#ffd98a' : 'rgba(255,255,255,0.5)';
  const cols = Math.max(2, Math.floor(b.w / 24));
  for (let i = 0; i < cols; i++) for (let j = 0; j < b.floors; j++) {
    if ((b.seed * 97 + i * 13 + j * 7) % 3 < 1.4) ctx.fillRect(b.x + 10 + i * 22, b.y + b.h - 14 - j * 12, 9, 6);
  }
}

function drawLandmark(ctx, l, g) {
  ctx.save(); ctx.translate(l.x, l.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; circle(ctx, 6, 8, 30);
  if (l.kind === 'lighthouse') {
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#c2452d' : '#f2ede0'; ctx.fillRect(-13 + i * 1.5, -64 + i * 17, 26 - i * 3, 17); }
    ctx.fillStyle = '#ffd166'; circle(ctx, 0, -72, 9);
    if (g.clock > 17 * 60) {
      const a = g.t * 0.5;
      ctx.fillStyle = 'rgba(255,230,160,0.20)';
      ctx.beginPath(); ctx.moveTo(0, -72); ctx.arc(0, -72, 330, a, a + 0.32); ctx.closePath(); ctx.fill();
    }
  } else if (l.kind === 'crane') {
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 7;
    line(ctx, 0, 30, 0, -70); line(ctx, -8, -70, 78, -70); line(ctx, 62, -70, 62, -26);
    ctx.fillStyle = '#c2452d'; ctx.fillRect(44, -26, 36, 22);
  } else if (l.kind === 'tower') {
    ctx.fillStyle = '#e8dcc4'; ctx.fillRect(-17, -78, 34, 108);
    ctx.fillStyle = '#4a7d8c'; ctx.beginPath(); ctx.moveTo(-24, -78); ctx.lineTo(0, -112); ctx.lineTo(24, -78); ctx.fill();
    ctx.fillStyle = '#fff8e6'; circle(ctx, 0, -58, 13);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 3;
    const mins = g.clock % 720;
    line(ctx, 0, -58, Math.sin(mins / 720 * Math.PI * 2) * 8, -58 - Math.cos(mins / 720 * Math.PI * 2) * 8);
  } else if (l.kind === 'market') {
    ctx.fillStyle = '#a83a5e'; roundRect(ctx, -58, -34, 116, 30, 8); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.font = `800 17px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('NIGHT MARKET', 0, -13); ctx.textAlign = 'left';
    for (let i = -2; i <= 2; i++) { ctx.fillStyle = ['#ffd166', '#ff7b6b', '#7be495'][Math.abs(i) % 3]; circle(ctx, i * 26, 6 + Math.abs(i) * 3, 6); }
  } else if (l.kind === 'mosque') {
    ctx.fillStyle = '#efe6d2'; roundRect(ctx, -38, -22, 76, 52, 8); ctx.fill();
    ctx.fillStyle = '#2e7d5b'; ctx.beginPath(); ctx.arc(0, -22, 30, Math.PI, 0); ctx.fill();
    ctx.fillRect(-4, -72, 8, 22); circle(ctx, 0, -76, 6);
  } else {
    ctx.fillStyle = '#8a6a48'; ctx.fillRect(-52, -8, 104, 16);
    ctx.fillStyle = '#c2452d'; ctx.beginPath(); ctx.moveTo(20, -8); ctx.lineTo(52, -8); ctx.lineTo(40, 14); ctx.lineTo(26, 14); ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,25,35,0.72)';
  ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'center';
  const w = ctx.measureText(l.name).width + 16;
  roundRect(ctx, -w / 2, 34, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(l.name, 0, 49); ctx.textAlign = 'left';
  ctx.restore();
}

function drawHub(ctx, g) {
  ctx.save(); ctx.translate(HUB.x, HUB.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(ctx, -78, -52, 168, 118, 10); ctx.fill();
  ctx.fillStyle = '#f4f6f8'; roundRect(ctx, -84, -60, 168, 118, 10); ctx.fill();
  ctx.fillStyle = '#ee4d2d'; roundRect(ctx, -84, -60, 168, 40, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `800 21px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('SPX HUB', 0, -33);
  ctx.fillStyle = '#37474f'; ctx.font = `600 14px ${FONT}`;
  const waiting = g.world.quests.filter((q) => q.state === 'waiting').length;
  ctx.fillText(`${waiting} parcels waiting · setor COD here`, 0, -4);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = ['#d9a05b', '#c98d4b', '#e5b877'][i % 3];
    ctx.fillRect(-66 + i * 23, 12 + (i % 2) * 16, 19, 15);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.strokeRect(-66 + i * 23, 12 + (i % 2) * 16, 19, 15);
  }
  ctx.textAlign = 'left'; ctx.restore();
}

function drawWarung(ctx, w) {
  ctx.save(); ctx.translate(w.x, w.y);
  ctx.fillStyle = '#7a4a2b'; roundRect(ctx, -40, -26, 80, 52, 7); ctx.fill();
  ctx.fillStyle = '#2e7d5b'; ctx.beginPath(); ctx.moveTo(-48, -26); ctx.lineTo(0, -52); ctx.lineTo(48, -26); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('⛽ ' + w.name, 0, 44); ctx.textAlign = 'left'; ctx.restore();
}

function drawPin(ctx, q, g) {
  const bob = Math.sin(g.t * 3 + q.id) * 4;
  ctx.save(); ctx.translate(q.x, q.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 16 - bob, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  const colors = { normal: '#2e9e6b', cod: '#e8a13a', fragile: '#a86fd6', cekdulu: '#3a8fd6', nopatokan: '#d65a3a' };
  ctx.fillStyle = q.revealed ? colors[q.type] : '#888';
  ctx.beginPath(); ctx.arc(0, -16, 17, 0, Math.PI * 2);
  ctx.moveTo(-9, -6); ctx.lineTo(0, 14); ctx.lineTo(9, -6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `800 16px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(q.revealed ? { normal: '📦', cod: 'Rp', fragile: '⚠', cekdulu: '🎥', nopatokan: '?' }[q.type] : '?', 0, -10);
  ctx.font = `700 14px ${FONT}`;
  const label = q.revealed ? `${q.name} · ${q.district}` : `${q.name} · no landmark — ask around`;
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(10,25,35,0.78)'; roundRect(ctx, -w / 2, -62, w, 23, 11); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(label, 0, -46);
  ctx.textAlign = 'left'; ctx.restore();
}

function drawPerson(ctx, n, g) {
  const step = Math.sin(g.t * 7 + n.phase) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(n.x, n.y + 11, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${n.hue} 60% 52%)`; roundRect(ctx, n.x - 6, n.y - 6 + step * 0.3, 12, 15, 5); ctx.fill();
  ctx.fillStyle = '#e8b88a'; circle(ctx, n.x, n.y - 12 + step * 0.3, 6);
}

function drawScooter(ctx, x, y, angle, color, courier) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(2, 5, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222'; circle(ctx, 15, 0, 7); circle(ctx, -15, 0, 7);
  ctx.fillStyle = color; roundRect(ctx, -19, -7, 38, 14, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; roundRect(ctx, 8, -5, 9, 10, 4); ctx.fill(); // headlamp cowl
  if (courier) {
    ctx.fillStyle = '#ee4d2d'; roundRect(ctx, -30, -13, 17, 26, 4); ctx.fill(); // the big delivery box
    ctx.fillStyle = '#fff'; ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(-21, 3); ctx.rotate(0); ctx.fillText('SPX', 0, 0); ctx.restore(); ctx.textAlign = 'left';
  }
  ctx.fillStyle = courier ? '#1d6f8e' : '#455a64'; circle(ctx, -2, 0, 8); // rider jacket
  ctx.fillStyle = courier ? '#ffd166' : '#eceff1'; circle(ctx, 3, 0, 6.5); // helmet
  ctx.restore();
}

function drawCourier(ctx, g) {
  const p = g.player;
  if (Math.abs(p.speed) > 120) { // speed streaks sell the rush
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      const ox = Math.cos(p.angle + Math.PI / 2) * i * 22, oy = Math.sin(p.angle + Math.PI / 2) * i * 22;
      line(ctx, p.x + ox - Math.cos(p.angle) * 34, p.y + oy - Math.sin(p.angle) * 34, p.x + ox - Math.cos(p.angle) * 62, p.y + oy - Math.sin(p.angle) * 62);
    }
  }
  drawScooter(ctx, p.x, p.y, p.angle, '#e8b13a', true);
  if (g.cekdulu) {
    ctx.fillStyle = '#ff4757'; circle(ctx, p.x + 26, p.y - 30, 6 + Math.sin(g.t * 8) * 2);
    ctx.fillStyle = '#fff'; ctx.font = `700 13px ${FONT}`; ctx.fillText('REC', p.x + 36, p.y - 25);
  }
}

function drawLight(ctx, g, W, H) {
  const h = g.clock / 60;
  let tint = null;
  if (h > 16.5 && h <= 18) tint = 'rgba(255,140,60,0.16)';
  else if (h > 18) tint = `rgba(20,30,80,${Math.min(0.38, (h - 18) * 0.3)})`;
  else if (g.weather === 'storm') tint = 'rgba(40,50,70,0.22)';
  else if (g.weather === 'cloudy') tint = 'rgba(90,100,110,0.10)';
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }
  if (h > 17.8 && !g.upgrades.has('lamp')) {
    const grad = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, Math.max(W, H) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,20,0)'); grad.addColorStop(1, 'rgba(0,0,25,0.45)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
}

function drawRain(ctx, g, W, H) {
  ctx.strokeStyle = `rgba(190,220,245,${0.35 + g.rain * 0.4})`; ctx.lineWidth = 1.6;
  ctx.beginPath();
  const n = Math.floor(140 * g.rain);
  for (let i = 0; i < n; i++) {
    const x = ((i * 173 + g.t * 620) % (W + 60)) - 30;
    const y = ((i * 269 + g.t * 980) % (H + 60)) - 30;
    ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(9,26,38,0.86)'; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}
function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(ctx, x, y, w, 9, 4); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, x, y, Math.max(6, w * clamp(frac, 0, 1)), 9, 4); ctx.fill();
}

function drawHud(ctx, g, W, H) {
  if (!g.started) return;
  const hh = Math.floor(g.clock / 60), mm = Math.floor(g.clock % 60);
  const weatherIcon = { clear: '☀ Clear', cloudy: '⛅ Cloudy', rain: '🌧 Rain — slippery', storm: '⛈ Storm' }[g.weather];

  panel(ctx, 14, 14, 330, 118);
  ctx.fillStyle = '#ffd166'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText(`🛵 LAST-MILE ARCHIPELAGO`, 28, 42);
  ctx.fillStyle = '#fff'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText(`🕐 ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}  ${weatherIcon}  ·  ${districtAt(g.player.x, g.player.y)}`, 28, 66);
  ctx.fillText(`📦 ${g.delivered}/30 delivered   ⭐ Lv ${g.level}   ★ ${g.reputation.toFixed(1)}   🔥 streak ${g.streak}`, 28, 90);
  ctx.fillStyle = '#bfe3f2'; ctx.font = `600 13px ${FONT}`;
  ctx.fillText('6 districts · 30 deliveries · 12 upgrades · 24 feats', 28, 112);

  panel(ctx, W - 300, 14, 286, 118);
  ctx.fillStyle = '#fff'; ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`💰 ${rp(g.money)}`, W - 284, 42);
  ctx.fillStyle = g.codCash > 60000 && !g.upgrades.has('wallet') ? '#ffb36b' : '#bfe3f2';
  ctx.fillText(`🧾 COD cash ${rp(g.codCash)}${g.codCash > 60000 && !g.upgrades.has('wallet') ? ' — setor!' : ''}`, W - 284, 64);
  ctx.fillStyle = '#fff'; ctx.fillText('⛽ Fuel', W - 284, 88);
  bar(ctx, W - 220, 79, 190, g.fuel / 100, g.fuel < 22 ? '#ff7b6b' : '#7be495');
  const fragile = g.carried.find((q) => q.type === 'fragile');
  ctx.fillText(fragile ? `⚠ Fragile ${Math.round(fragile.integrity)}%` : `🎒 Bag ${g.carried.length}/${bagCapacity(g)}`, W - 284, 114);
  if (fragile) bar(ctx, W - 160, 105, 130, fragile.integrity / 100, fragile.integrity < 60 ? '#ff7b6b' : '#c9a0e8');

  // Objective checklist, part-ticked — the day at a glance.
  panel(ctx, 14, H - 188, 348, 156);
  ctx.fillStyle = '#ffd166'; ctx.font = `800 15px ${FONT}`;
  ctx.fillText('📋 ROUTE CARD — today', 28, H - 160);
  ctx.font = `600 14px ${FONT}`;
  const rows = [];
  const done = g.world.quests.filter((q) => q.state === 'done').slice(-2);
  for (const q of done) rows.push([`☑ ${q.name} · ${q.district}`, '#7be495']);
  for (const q of g.carried.slice(0, 3)) rows.push([`☐ ${q.name} · ${q.district} (${q.type}${q.cod ? ' ' + rp(q.cod) : ''})`, '#fff']);
  if (!g.carried.length) rows.push(['☐ Load parcels at the SPX Hub', '#fff']);
  rows.push([`☐ Setor COD at hub before 19:00`, '#bfe3f2']);
  rows.slice(0, 6).forEach(([text, color], i) => { ctx.fillStyle = color; ctx.fillText(text, 28, H - 134 + i * 20); });

  drawMinimap(ctx, g, W - 218, H - 218, 204, 204);

  if (g.calloutT > 0 && g.callout) {
    ctx.font = `700 17px ${FONT}`; ctx.textAlign = 'center';
    const w = ctx.measureText(g.callout).width + 36;
    panel(ctx, W / 2 - w / 2, 18, w, 38);
    ctx.fillStyle = '#ffd166'; ctx.fillText(g.callout, W / 2, 43);
    ctx.textAlign = 'left';
  }
  if (g.prompt) {
    ctx.font = `700 16px ${FONT}`; ctx.textAlign = 'center';
    const w = ctx.measureText(g.prompt).width + 36;
    panel(ctx, W / 2 - w / 2, H - 58, w, 38);
    ctx.fillStyle = '#fff'; ctx.fillText(g.prompt, W / 2, H - 33);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `600 13px ${FONT}`;
  ctx.fillText('WASD ride · Shift boost · E deliver/load · M map · U upgrades · F feats · P pause', 16, H - 10 + 0);
}

function drawMinimap(ctx, g, x, y, w, h) {
  panel(ctx, x - 6, y - 6, w + 12, h + 12);
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.fillStyle = '#2e7fa8'; ctx.fillRect(x, y, w, h);
  for (const d of DISTRICTS) { ctx.fillStyle = d.ground; ctx.fillRect(x + d.x * sx, y + d.y * sy, d.w * sx, d.h * sy); }
  ctx.strokeStyle = 'rgba(60,60,60,0.55)'; ctx.lineWidth = 2;
  for (const rx of ROADS_X) line(ctx, x + rx * sx, y, x + rx * sx, y + h);
  for (const ry of ROADS_Y) line(ctx, x, y + ry * sy, x + w, y + ry * sy);
  ctx.fillStyle = '#ee4d2d'; ctx.fillRect(x + HUB.x * sx - 4, y + HUB.y * sy - 4, 8, 8);
  for (const q of g.carried) if (q.revealed) { ctx.fillStyle = '#ffd166'; circle(ctx, x + q.x * sx, y + q.y * sy, 4.5); }
  ctx.fillStyle = '#fff'; circle(ctx, x + g.player.x * sx, y + g.player.y * sy, 5);
  ctx.strokeStyle = '#123'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + g.player.x * sx, y + g.player.y * sy, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `700 12px ${FONT}`; ctx.fillText('MAP · M', x + 6, y + 16);
}

function drawFullMap(ctx, g, W, H) {
  ctx.fillStyle = 'rgba(6,20,30,0.88)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(W - 120, (H - 150) * WORLD.w / WORLD.h), h = w * WORLD.h / WORLD.w;
  const x = (W - w) / 2, y = 64;
  ctx.fillStyle = '#ffd166'; ctx.font = `800 26px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('🗺 The Archipelago — plan your sweep (M to close)', W / 2, 42); ctx.textAlign = 'left';
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.fillStyle = '#2e7fa8'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.ground; ctx.fillRect(x + d.x * sx, y + d.y * sy, d.w * sx, d.h * sy);
    const left = g.world.quests.filter((q) => q.district === d.name && q.state !== 'done').length;
    ctx.fillStyle = '#24303a'; ctx.font = `800 16px ${FONT}`;
    ctx.fillText(`${d.name} · ${left} left`, x + d.x * sx + 10, y + d.y * sy + 24);
  }
  ctx.strokeStyle = 'rgba(60,60,60,0.6)'; ctx.lineWidth = 3;
  for (const rx of ROADS_X) line(ctx, x + rx * sx, y, x + rx * sx, y + h);
  for (const ry of ROADS_Y) line(ctx, x, y + ry * sy, x + w, y + ry * sy);
  for (const l of LANDMARKS) { ctx.fillStyle = '#c2452d'; circle(ctx, x + l.x * sx, y + l.y * sy, 5); ctx.fillStyle = '#24303a'; ctx.font = `600 12px ${FONT}`; ctx.fillText(l.name, x + l.x * sx + 8, y + l.y * sy + 4); }
  ctx.fillStyle = '#ee4d2d'; ctx.fillRect(x + HUB.x * sx - 6, y + HUB.y * sy - 6, 12, 12);
  for (const q of g.world.quests) {
    if (q.state === 'done') continue;
    ctx.fillStyle = q.state === 'carried' ? '#ffd166' : 'rgba(255,255,255,0.65)';
    circle(ctx, x + q.x * sx, y + q.y * sy, q.state === 'carried' ? 6 : 3.5);
  }
  ctx.fillStyle = '#fff'; circle(ctx, x + g.player.x * sx, y + g.player.y * sy, 7);
  ctx.fillStyle = '#bfe3f2'; ctx.font = `600 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('Gold pins ride with you · white dots still wait at the hub · bridges carry the ring roads', W / 2, y + h + 34);
  ctx.textAlign = 'left';
}

function drawShop(ctx, g, W, H) {
  ctx.fillStyle = 'rgba(6,20,30,0.88)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd166'; ctx.font = `800 27px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(`🛠 Hub Workshop — 12 upgrades · you have ${rp(g.money)}`, W / 2, 52);
  ctx.fillStyle = '#bfe3f2'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Press 1–9, 0, -, = to buy · U or Esc to close · wages buy the tools that finish the route', W / 2, 78);
  ctx.textAlign = 'left';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
  UPGRADES.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = W / 2 - 480 + col * 326, y = 104 + row * 118;
    const owned = g.upgrades.has(u.id), afford = g.money >= u.price;
    panel(ctx, x, y, 310, 104);
    ctx.fillStyle = owned ? '#7be495' : '#fff'; ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`[${keys[i]}] ${u.name}`, x + 16, y + 30);
    ctx.fillStyle = '#bfe3f2'; ctx.font = `600 14px ${FONT}`;
    wrapText(ctx, u.desc, x + 16, y + 54, 278, 18);
    ctx.fillStyle = owned ? '#7be495' : afford ? '#ffd166' : '#ff7b6b'; ctx.font = `800 16px ${FONT}`;
    ctx.fillText(owned ? '✓ FITTED' : rp(u.price), x + 16, y + 92);
  });
}

function drawFeats(ctx, g, W, H) {
  ctx.fillStyle = 'rgba(6,20,30,0.88)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd166'; ctx.font = `800 27px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(`★ Feats — ${g.feats.size}/24 earned (F to close)`, W / 2, 54); ctx.textAlign = 'left';
  FEATS.forEach((f, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = W / 2 - 480 + col * 326, y = 92 + row * 62;
    panel(ctx, x, y, 310, 50);
    ctx.fillStyle = g.feats.has(i) ? '#ffd166' : 'rgba(255,255,255,0.55)';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`${g.feats.has(i) ? '★' : '☆'} ${f}`, x + 14, y + 31);
  });
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let lineText = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(lineText + word).width > maxW) { ctx.fillText(lineText, x, yy); yy += lh; lineText = ''; }
    lineText += word + ' ';
  }
  ctx.fillText(lineText, x, yy);
}

function banner(ctx, W, H, text) {
  ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 60;
  panel(ctx, W / 2 - w / 2, H / 2 - 34, w, 62);
  ctx.fillStyle = '#ffd166'; ctx.fillText(text, W / 2, H / 2 + 8);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, g, W, H) {
  ctx.fillStyle = 'rgba(6,20,30,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 430, H / 2 - 230, 860, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `900 52px ${FONT}`;
  ctx.fillText('LAST-MILE ARCHIPELAGO', W / 2, H / 2 - 150);
  ctx.fillStyle = '#fff'; ctx.font = `700 21px ${FONT}`;
  ctx.fillText('6 Districts · 30 Deliveries · 12 Upgrades · 24 Feats', W / 2, H / 2 - 112);
  ctx.fillStyle = '#bfe3f2'; ctx.font = `600 17px ${FONT}`;
  const lines = [
    'One courier, one motorbike, one working day across three islands.',
    'Load parcels at the SPX Hub, sweep each district clean, mind the rain,',
    'the fuel gauge, fragile boxes and the COD cash in your pocket —',
    'and setor it all back at the hub before 19:00.',
    '',
    'WASD / arrows ride · Shift boost · E load & deliver · M map',
    'U workshop upgrades · F feats · P pause',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 64 + i * 27));
  ctx.fillStyle = '#7be495'; ctx.font = `900 26px ${FONT}`;
  ctx.fillText('▶  Press ENTER to start the route', W / 2, H / 2 + 168);
  ctx.textAlign = 'left';
}

function drawDayEnd(ctx, g, W, H) {
  ctx.fillStyle = 'rgba(6,20,30,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 380, H / 2 - 240, 760, 480);
  ctx.textAlign = 'center';
  ctx.fillStyle = g.won ? '#7be495' : '#ffd166'; ctx.font = `900 44px ${FONT}`;
  ctx.fillText(g.won ? '🏆 ALL 30 DELIVERED!' : '🌆 Dusk over the archipelago', W / 2, H / 2 - 160);
  ctx.fillStyle = '#fff'; ctx.font = `700 20px ${FONT}`;
  const rows = [
    `📦 Delivered ${g.delivered}/30 across six districts`,
    `💰 Wages kept ${rp(g.money)} · COD setor ${rp(g.stats.setor)}`,
    `★ Reputation ${g.reputation.toFixed(1)} · Courier level ${g.level}`,
    `🔥 Best clean-sweep streak ${g.bestStreak} · crashes ${g.crashes}`,
    `★ Feats ${g.feats.size}/24 · upgrades fitted ${g.upgrades.size}/12`,
    `🏅 Day score ${g.score.toLocaleString('id-ID')}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, W / 2, H / 2 - 92 + i * 36));
  ctx.fillStyle = '#bfe3f2'; ctx.font = `600 16px ${FONT}`;
  ctx.fillText(g.won ? 'Beat it tomorrow: fewer crashes, more feats, setor earlier.' : 'Tomorrow: load a full bag, sweep one district at a time, setor COD early.', W / 2, H / 2 + 148);
  ctx.fillStyle = '#7be495'; ctx.font = `900 24px ${FONT}`;
  ctx.fillText('Press R for a new day', W / 2, H / 2 + 196);
  ctx.textAlign = 'left';
}

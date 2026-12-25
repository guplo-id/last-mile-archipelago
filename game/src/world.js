// The archipelago itself: six named districts on three islands joined by
// bridges, a road net the courier can read at a glance, solid buildings,
// landmarks that pull the eye, wandering residents, and the thirty delivery
// quests of the day. Everything is generated from a seed so a run is
// reproducible and the screenshots stage real states of this same world.

export const WORLD = { w: 2600, h: 1700 };

// Deterministic RNG (mulberry32) so the city is the same every visit.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DISTRICTS = [
  { id: 'harbour', name: 'Harbour', x: 120, y: 980, w: 760, h: 600, ground: '#c9b189', roof: ['#b5563c', '#c96f4a', '#a34a38'], accent: '#1d6f8e' },
  { id: 'oldtown', name: 'Old Town', x: 120, y: 120, w: 760, h: 760, ground: '#b7c49a', roof: ['#7d5a3c', '#96684a', '#6b4c34'], accent: '#8e5a1d' },
  { id: 'campus', name: 'Campus Hill', x: 980, y: 120, w: 720, h: 700, ground: '#a8c8a0', roof: ['#4a7d8c', '#5d93a5', '#3c6b7a'], accent: '#2e7d5b' },
  { id: 'market', name: 'Market Rows', x: 980, y: 920, w: 720, h: 660, ground: '#d3bd8f', roof: ['#c2452d', '#d97742', '#a83a5e'], accent: '#c2452d' },
  { id: 'river', name: 'Riverside', x: 1800, y: 760, w: 680, h: 820, ground: '#b9cfa4', roof: ['#5e8c61', '#7aa874', '#4a7a52'], accent: '#3c7a8c' },
  { id: 'lighthouse', name: 'Lighthouse Point', x: 1800, y: 120, w: 680, h: 540, ground: '#cbbfa3', roof: ['#e8e3d5', '#c2452d', '#e8e3d5'], accent: '#c2452d' },
];

// Water channels between the islands; bridges cross them on the road lines.
export const CHANNELS = [
  { x: 880, y: 0, w: 100, h: 1700 },
  { x: 1700, y: 0, w: 100, h: 1700 },
  { x: 0, y: 880, w: 980, h: 40 },
];

// Road centre-lines. Verticals and horizontals form the readable grid;
// the two bridge roads run the full width of the map.
export const ROADS_X = [240, 500, 760, 1100, 1340, 1580, 1920, 2160, 2400];
export const ROADS_Y = [240, 500, 760, 1080, 1340, 1540];
export const BRIDGE_Y = [500, 1080, 1340];

export const HUB = { x: 500, y: 1080, name: 'SPX Hub Kembaran' };
export const WARUNGS = [
  { x: 1100, y: 500, name: 'Warung Bu Sari' },
  { x: 2160, y: 1080, name: 'Warung Pak Dedi' },
  { x: 760, y: 1540, name: 'Bengkel & Bensin Jaya' },
];

export const LANDMARKS = [
  { x: 2400, y: 240, kind: 'lighthouse', name: 'Lighthouse' },
  { x: 240, y: 1540, kind: 'crane', name: 'Harbour Crane' },
  { x: 1340, y: 240, kind: 'tower', name: 'Campus Clock Tower' },
  { x: 1340, y: 1340, kind: 'market', name: 'Night Market Arch' },
  { x: 2160, y: 1540, kind: 'bridge', name: 'Riverside Jetty' },
  { x: 500, y: 240, kind: 'mosque', name: 'Old Town Dome' },
];

const FIRST = ['Sari', 'Budi', 'Rina', 'Agus', 'Dewi', 'Joko', 'Fitri', 'Rudi', 'Ani', 'Bambang', 'Sri', 'Dedi', 'Wulan', 'Eko', 'Ratna', 'Hadi', 'Maya', 'Tono', 'Lilis', 'Yusuf', 'Nina', 'Galih', 'Putri', 'Rian', 'Sinta', 'Fajar', 'Intan', 'Bagus', 'Ayu', 'Dimas'];
const GOODS = ['phone case', 'rice cooker', 'sneakers', 'skincare set', 'school books', 'coffee beans', 'headphones', 'baby clothes', 'fishing reel', 'batik shirt', 'LED lamp', 'spice box', 'toy drone', 'water bottle', 'yoga mat'];
export const QUEST_TYPES = ['normal', 'cod', 'fragile', 'cekdulu', 'nopatokan'];

export function buildWorld(seed = 20261225) {
  const rand = rng(seed);
  const buildings = [];
  const trees = [];
  for (const d of DISTRICTS) {
    const cols = Math.floor(d.w / 112), rows = Math.floor(d.h / 112);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const cx = d.x + 62 + i * 112, cy = d.y + 62 + j * 112;
      if (ROADS_X.some((x) => Math.abs(x - cx) < 64) || ROADS_Y.some((y) => Math.abs(y - cy) < 64)) continue;
      if (Math.hypot(cx - HUB.x, cy - HUB.y) < 150) continue;
      if (rand() < 0.16) { trees.push({ x: cx + rand() * 40 - 20, y: cy + rand() * 40 - 20, r: 16 + rand() * 14 }); continue; }
      const w = 62 + rand() * 42, h = 52 + rand() * 40;
      buildings.push({
        x: cx - w / 2, y: cy - h / 2, w, h, district: d.id,
        roof: d.roof[Math.floor(rand() * d.roof.length)],
        wall: ['#e8dcc4', '#dcc7a8', '#efe6d2', '#d8bfa0'][Math.floor(rand() * 4)],
        floors: 1 + Math.floor(rand() * 3), seed: rand(),
      });
    }
  }
  // Residents stroll the roads and gossip; asking one reveals a no-landmark pin.
  const npcs = [];
  const lines = ['Hujan sore ini, hati-hati licin!', 'Paketku kemarin cepat banget.', 'Jembatan pasar macet kalau jam lima.', 'Warung Bu Sari kopinya juara.', 'Anakku nunggu paket sepatu.', 'Gang sempit itu tembus ke kampus.'];
  for (let i = 0; i < 26; i++) {
    const onX = rand() < 0.5;
    npcs.push({
      x: onX ? ROADS_X[Math.floor(rand() * ROADS_X.length)] + 26 : 160 + rand() * (WORLD.w - 320),
      y: onX ? 160 + rand() * (WORLD.h - 320) : ROADS_Y[Math.floor(rand() * ROADS_Y.length)] + 26,
      dir: rand() * Math.PI * 2, speed: 22 + rand() * 20,
      hue: Math.floor(rand() * 360), line: lines[i % lines.length], phase: rand() * 9,
    });
  }
  // Thirty deliveries, five per district, types rotating so every system shows.
  const quests = [];
  DISTRICTS.forEach((d, di) => {
    for (let k = 0; k < 5; k++) {
      const n = di * 5 + k;
      const type = QUEST_TYPES[n % QUEST_TYPES.length];
      let x = d.x + 90 + rand() * (d.w - 180), y = d.y + 90 + rand() * (d.h - 180);
      // Snap the door to the nearest road so every stop is reachable.
      const nx = ROADS_X.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
      const ny = ROADS_Y.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
      if (Math.abs(nx - x) < Math.abs(ny - y)) x = nx + 34; else y = ny + 34;
      quests.push({
        id: n, name: FIRST[n], goods: GOODS[n % GOODS.length], type,
        district: d.name, x, y,
        pay: 1800 + Math.floor(rand() * 5) * 200,
        cod: type === 'cod' || type === 'cekdulu' ? 15000 + Math.floor(rand() * 40) * 1000 : 0,
        state: 'waiting', integrity: 100, revealed: type !== 'nopatokan',
        brief: briefFor(type, FIRST[n], d.name),
      });
    }
  });
  return { buildings, trees, npcs, quests };
}

function briefFor(type, name, district) {
  switch (type) {
    case 'cod': return `${name} (${district}) pays cash on delivery. Carry the COD money back to the hub.`;
    case 'fragile': return `${name} (${district}): fragile. Every crash dents the parcel — arrive above 60% for full pay.`;
    case 'cekdulu': return `${name} (${district}) wants to open it first (Cek Dulu). Film the sealed label, wait for the verdict.`;
    case 'nopatokan': return `${name} (${district}) gave no landmark. Ask a resident nearby to reveal the pin.`;
    default: return `${name} (${district}) is waiting at home. A clean, quick drop.`;
  }
}

export const UPGRADES = [
  { id: 'bag', name: 'Big Courier Bag', price: 9000, desc: 'Carry 5 parcels at once (was 3)' },
  { id: 'rain', name: 'Rain Tyres', price: 7000, desc: 'Wet roads grip like dry ones' },
  { id: 'battery', name: 'Spare Battery', price: 8000, desc: '+60% fuel range' },
  { id: 'coat', name: 'Rain Coat', price: 4000, desc: 'Storms no longer slow you' },
  { id: 'pins', name: 'Pin Map', price: 6000, desc: 'No-landmark pins reveal themselves' },
  { id: 'box', name: 'Foam Parcel Box', price: 7500, desc: 'Fragile parcels take half crash damage' },
  { id: 'engine', name: 'Tuned Engine', price: 12000, desc: '+18% top speed' },
  { id: 'brakes', name: 'Disc Brakes', price: 6500, desc: 'Brake twice as hard, fewer crashes' },
  { id: 'wallet', name: 'COD Belt Wallet', price: 5000, desc: 'Carrying COD cash no longer risks a drop' },
  { id: 'lamp', name: 'LED Headlamp', price: 4500, desc: 'Dusk streets stay bright' },
  { id: 'suspension', name: 'Soft Suspension', price: 8500, desc: 'Shortcuts over grass at full speed' },
  { id: 'horn', name: 'Friendly Horn', price: 3000, desc: 'Residents step aside; traffic yields' },
];

export const FEATS = [
  'First Drop', 'Five Before Noon', 'Clean Sweep: one district', 'No Scratches (5 fragile)',
  'COD Runner: setor Rp200rb', 'Rain Rider', 'Bridge Hopper: all 3 bridges', 'Night Owl: last drop after 18:00',
  'Full Bag, Empty Roads', 'Ten Streak', 'Half the City (15)', 'All Six Districts',
  'Cek Dulu Pro: 5 filmed', 'Ask Around: 5 pins found', 'Warung Regular', 'Fuel Miser',
  'Speedy: drop in 40s', 'Gentle Hands', 'Twenty Down', 'The Whole Map (30)',
  'Five-Star Day', 'No Crash Day', 'Storm Chaser', 'Last-Mile Legend',
];

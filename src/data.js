// Static world definitions. Names follow the lore and are provisional.

export const WORLD = { w: 4000, h: 4000 };
export const ROCKET = { x: 2000, y: 2000, r: 64, hatch: 140, maxIntegrity: 100 };

// Each level is its own stretch of seabed around the submersible.
// Clearing a level means bringing its part back aboard.
export const LEVELS = [
  { id: 'shallows', name: 'The Shallows',   color: '#1d6b74', o2: 1.0, gem: 'seaglass',   part: 'power_seed',    monsters: ['buttonback', 'shellskip'] },
  { id: 'wreckage', name: 'Wreckage Field', color: '#15485e', o2: 1.4, gem: 'pearl',      part: 'scanning_lens', monsters: ['glasswalker', 'choir_eel'] },
  { id: 'deep',     name: 'The Deep',       color: '#0a2539', o2: 1.9, gem: 'emberstone', part: 'thermal_heart', monsters: ['lantern_maw', 'listener'] },
];

export const PLAYER = {
  maxHp: 100, maxO2: 100, accel: 1100, maxSpeed: 230, carrySpeed: 175, drag: 3.2, radius: 16,
  attack: { range: 100, arc: 70, cooldown: 0.42, dmg: [8, 14], crit: 0.12 },
  suffocate: 7, // hp per second once oxygen is empty
};

// Art lives in public/art/creatures (normal and hurt states from the Figma sticker sheets).
export const MONSTERS = {
  buttonback:  { name: 'Buttonback',   level: 'shallows', count: 7, hp: 30,  dmg: [4, 6],   speed: 75,  aggro: 230, reach: 46, size: 24, windup: .55, cooldown: 1.5, flee: 0,   color: '#e0b46a', sound: 'chitter' },
  shellskip:   { name: 'Shellskip',    level: 'shallows', count: 6, hp: 22,  dmg: [3, 5],   speed: 135, aggro: 260, reach: 40, size: 18, windup: .35, cooldown: 1.0, flee: 1.3, color: '#f2d7a0', sound: 'chitter' },
  glasswalker: { name: 'Glasswalker',  level: 'wreckage', count: 6, hp: 70,  dmg: [9, 13],  speed: 95,  aggro: 300, reach: 56, size: 28, windup: .6,  cooldown: 1.6, flee: 0,   color: '#bfe8ef', sound: 'growl' },
  choir_eel:   { name: 'Choir Eel',    level: 'wreckage', count: 5, hp: 90,  dmg: [10, 15], speed: 150, aggro: 320, reach: 60, size: 28, windup: .45, cooldown: 1.3, flee: .8,  color: '#8fb7ff', sound: 'growl' },
  lantern_maw: { name: 'Lantern Maw',  level: 'deep',     count: 4, hp: 180, dmg: [20, 28], speed: 85,  aggro: 200, reach: 80, size: 42, windup: .8,  cooldown: 2.0, flee: 0,   color: '#ffcf6e', sound: 'close' },
  listener:    { name: 'The Listener', level: 'deep',     count: 2, hp: 260, dmg: [24, 32], speed: 60,  aggro: 340, reach: 90, size: 52, windup: 1.0, cooldown: 2.4, flee: 0,   color: '#9fb4ff', sound: 'close' },
};

export const GEMS = {
  seaglass:   { name: 'Sea glass',  level: 'shallows', count: 16, color: '#9ff3e0' },
  pearl:      { name: 'Pearl',      level: 'wreckage', count: 14, color: '#f4eadf' },
  emberstone: { name: 'Emberstone', level: 'deep',     count: 12, color: '#ff9f7a' },
};

// One ship part per level.
export const PARTS = [
  { id: 'power_seed',    name: 'Power seed',    color: '#a3ffe2', dist: 900,  angle: 40 },
  { id: 'scanning_lens', name: 'Scanning lens', color: '#9cc8ff', dist: 1350, angle: 215 },
  { id: 'thermal_heart', name: 'Thermal heart', color: '#ffb38a', dist: 1750, angle: 110 },
].map(p => ({ ...p, x: ROCKET.x + Math.sin(p.angle * Math.PI / 180) * p.dist, y: ROCKET.y - Math.cos(p.angle * Math.PI / 180) * p.dist }));

// Submersible interior: views in the order they pan past.
export const VIEWS = [
  { id: 'central',   icon: '⌂', tip: 'Hatch' },
  { id: 'window',    icon: '◐', tip: 'Window' },
  { id: 'photos',    icon: '▣', tip: 'Creatures' },
  { id: 'cabinet',   icon: '◇', tip: 'Collection' },
  { id: 'machines',  icon: '⚙', tip: 'Parts' },
  { id: 'dashboard', icon: '▤', tip: 'Status' },
];

// Deterministic RNG so each level is the same on every visit.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const pointAround = (rand, min = 300, max = 1900) => {
  const d = min + rand() * (max - min), t = rand() * Math.PI * 2;
  return { x: ROCKET.x + Math.cos(t) * d, y: ROCKET.y + Math.sin(t) * d };
};

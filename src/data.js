// Static world definitions. Names follow the lore and are provisional.

export const WORLD = { w: 4000, h: 4000 };
export const ROCKET = { x: 2000, y: 2000, r: 64, hatch: 140, maxIntegrity: 100 };

// Concentric depth bands around the crash site, from the rocket outward.
export const ZONES = [
  { id: 'shallows', r: 900, color: '#1d6b74', o2: 1.0 },
  { id: 'wreckage', r: 1600, color: '#15485e', o2: 1.4 },
  { id: 'deep', r: Infinity, color: '#0a2539', o2: 1.9 },
];
export const zoneAt = (x, y) => {
  const d = Math.hypot(x - ROCKET.x, y - ROCKET.y);
  return ZONES.find(z => d < z.r);
};

export const PLAYER = {
  maxHp: 100, maxO2: 100, accel: 1100, maxSpeed: 230, carrySpeed: 175, drag: 3.2, radius: 16,
  attack: { range: 100, arc: 70, cooldown: 0.42, dmg: [8, 14], crit: 0.12 },
  suffocate: 7, // hp per second once oxygen is empty
};

// Each creature has its own attack `style` (see ATTACKS in src/ocean.js) and its own
// attack/hurt voice (see VOICES in src/audio.js). `range` is how close it must be to start an attack.
export const MONSTERS = {
  // Hops up and lands where you were standing.
  buttonback:  { name: 'Buttonback',   zone: 'shallows', count: 5, hp: 30,  dmg: [12, 16],   speed: 70,  aggro: 240, range: 150, size: 22, windup: .6,  cooldown: 1.5, splash: 64, style: 'bounce',  color: '#6fd3c0', sound: 'chitter' },
  // Zig-zags in, double-pinches, then scuttles away.
  shellskip:   { name: 'Shellskip',    zone: 'shallows', count: 4, hp: 22,  dmg: [6, 9],   speed: 140, aggro: 260, range: 40,  size: 18, windup: .25, cooldown: 1.0, flee: 1.3, style: 'nip', color: '#f2d7a0', sound: 'chitter' },
  // Slams a shockwave up close, throws glass shards at range.
  glasswalker: { name: 'Glasswalker',  zone: 'wreckage', count: 4, hp: 70,  dmg: [16, 22], projectileDmg: [10, 15],  speed: 90,  aggro: 300, range: 300, size: 28, windup: .6,  cooldown: 1.6, style: 'shatter', color: '#7fc9a8', sound: 'growl' },
  // Keeps its distance and sings a beam down a line.
  choir_eel:   { name: 'Choir Eel',    zone: 'wreckage', count: 3, hp: 90,  dmg: [18, 25], speed: 120, aggro: 340, range: 320, keep: 230, size: 30, windup: .9, cooldown: 1.4, style: 'chorus', color: '#9fae6a', sound: 'growl' },
  // Glows, then lunges a long way with a heavy bite.
  lantern_maw: { name: 'Lantern Maw',  zone: 'deep',     count: 3, hp: 180, dmg: [30, 40], speed: 80,  aggro: 260, range: 290, size: 40, windup: .85, cooldown: 2.0, style: 'lunge', color: '#4b6fb8', sound: 'close' },
  // Rings of echoes, or draws you in before a close pulse.
  listener:    { name: 'The Listener', zone: 'deep',     count: 1, hp: 320, dmg: [24, 32], projectileDmg: [14, 20], speed: 55,  aggro: 360, range: 330, keep: 210, size: 48, windup: 1.0, cooldown: 1.8, style: 'echo', color: '#6b5fb0', sound: 'deepcall' },
};

export const GEMS = {
  seaglass:   { name: 'Sea glass',  zone: 'shallows', count: 14, color: '#9ff3e0' },
  pearl:      { name: 'Pearl',      zone: 'wreckage', count: 12, color: '#f4eadf' },
  emberstone: { name: 'Emberstone', zone: 'deep',     count: 10, color: '#ff9f7a' },
};

// Ship parts, recovered in order. Each becomes the next objective.
export const PARTS = [
  { id: 'power_seed',    name: 'Power seed',    color: '#a3ffe2', dist: 650,  angle: 40 },
  { id: 'scanning_lens', name: 'Scanning lens', color: '#9cc8ff', dist: 1300, angle: 215 },
  { id: 'thermal_heart', name: 'Thermal heart', color: '#ffb38a', dist: 1850, angle: 110 },
].map(p => ({ ...p, x: ROCKET.x + Math.sin(p.angle * Math.PI / 180) * p.dist, y: ROCKET.y - Math.cos(p.angle * Math.PI / 180) * p.dist }));

// Rocket interior stations, by yaw angle in degrees.
export const STATIONS = [
  { id: 'window',    angle: 0,   width: 70, icon: '◐' },
  { id: 'dashboard', angle: 90,  width: 64, icon: '▤' },
  { id: 'cabinet',   angle: 180, width: 60, icon: '◇' },
  { id: 'photos',    angle: 270, width: 66, icon: '▣' },
  { id: 'hatch',     angle: 325, width: 22, icon: '↗' },
];

// Deterministic RNG so the map is the same on every visit.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ZONE_RANGE = { shallows: [260, 860], wreckage: [960, 1560], deep: [1660, 1950] };
export const pointInZone = (rand, zone) => {
  const [a, b] = ZONE_RANGE[zone];
  const d = a + rand() * (b - a), t = rand() * Math.PI * 2;
  return { x: ROCKET.x + Math.cos(t) * d, y: ROCKET.y + Math.sin(t) * d };
};

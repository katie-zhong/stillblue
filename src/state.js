// Authoritative game state. Only `progress` is saved between sessions.
import { ROCKET, PLAYER, GEMS, WORLD, LEVELS, PARTS } from './data.js';

const SAVE_KEY = 'stillblue-2d-v2';
export const FOG_CELL = 100;
export const FOG_COLS = Math.ceil(WORLD.w / FOG_CELL);
const blankFog = () => '0'.repeat(FOG_COLS * FOG_COLS);

const freshProgress = () => ({
  installed: [],                                       // part ids installed in the submersible
  collected: [],                                       // world gem ids already picked up
  gems: Object.fromEntries(Object.keys(GEMS).map(k => [k, 0])),
  seen: {},                                            // monster type -> { first, defeated }
  levels: Object.fromEntries(LEVELS.map(l => [l.id, { gems: 0, seen: [], explored: blankFog() }])),
  rocketHealth: ROCKET.maxIntegrity,
  blackouts: 0,
});

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!saved) return freshProgress();
    const base = freshProgress();
    return { ...base, ...saved, gems: { ...base.gems, ...saved.gems }, levels: { ...base.levels, ...saved.levels } };
  } catch { return freshProgress(); }
}

export const state = {
  view: 'rocket',         // 'ocean' | 'rocket' — the game opens aboard
  time: 0,
  player: {
    x: ROCKET.x, y: ROCKET.y + ROCKET.hatch - 30, vx: 0, vy: 0, heading: 180,
    hp: PLAYER.maxHp, o2: PLAYER.maxO2, carrying: null, attackCd: 0, swingT: 0, hurtT: 0,
  },
  progress: load(),
  refill: null,           // { from, t, dur } while the tank refills inside
  mapOpen: false,
};

export function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state.progress)); } catch { /* storage unavailable */ }
}

export function resetProgress() {
  state.progress = freshProgress();
  Object.assign(state.player, { hp: PLAYER.maxHp, o2: PLAYER.maxO2, carrying: null });
  save();
}

// Levels unlock in order; after the last one is cleared it stays available.
export const clearedCount = () => LEVELS.filter(l => state.progress.installed.includes(l.part)).length;
export const currentLevel = () => LEVELS[Math.min(clearedCount(), LEVELS.length - 1)];
export const levelProgress = (level = currentLevel()) => state.progress.levels[level.id];

export function markExplored(x, y, radius) {
  const lp = levelProgress(), cells = lp.explored.split('');
  let changed = false;
  const r = Math.ceil(radius / FOG_CELL);
  const cx = Math.floor(x / FOG_CELL), cy = Math.floor(y / FOG_CELL);
  for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
    if (i < 0 || j < 0 || i >= FOG_COLS || j >= FOG_COLS) continue;
    if (Math.hypot((i + .5) * FOG_CELL - x, (j + .5) * FOG_CELL - y) > radius) continue;
    const k = j * FOG_COLS + i;
    if (cells[k] !== '1') { cells[k] = '1'; changed = true; }
  }
  if (changed) lp.explored = cells.join('');
  return changed;
}

// The part the current level asks for, if it is still out there.
export const levelPart = () => {
  const part = PARTS.find(p => p.id === currentLevel().part);
  return state.progress.installed.includes(part.id) ? null : part;
};

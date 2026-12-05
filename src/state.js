// Authoritative game state. Only `progress` is saved between sessions.
import { ROCKET, PLAYER, GEMS, WORLD } from './data.js';

const SAVE_KEY = 'stillblue-2d-v1';
export const FOG_CELL = 100;
export const FOG_COLS = Math.ceil(WORLD.w / FOG_CELL);

const freshProgress = () => ({
  installed: [],                                       // part ids installed in the rocket
  collected: [],                                       // world gem ids already picked up
  gems: Object.fromEntries(Object.keys(GEMS).map(k => [k, 0])),
  seen: {},                                            // monster type -> { first, defeated }
  rocketHealth: ROCKET.maxIntegrity,
  explored: '0'.repeat(FOG_COLS * FOG_COLS),           // fog-of-war grid
  blackouts: 0,
});

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!saved) return freshProgress();
    const base = freshProgress();
    return { ...base, ...saved, gems: { ...base.gems, ...saved.gems } };
  } catch { return freshProgress(); }
}

export const state = {
  view: 'ocean',          // 'ocean' | 'rocket'
  time: 0,
  player: {
    x: ROCKET.x, y: ROCKET.y + ROCKET.hatch - 30, vx: 0, vy: 0, heading: 180,
    hp: PLAYER.maxHp, o2: PLAYER.maxO2, carrying: null, attackCd: 0, swingT: 0, hurtT: 0,
  },
  progress: load(),
  refill: null,           // { from, t, dur } while the tank refills inside the rocket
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

export function markExplored(x, y, radius) {
  const p = state.progress, cells = p.explored.split('');
  let changed = false;
  const r = Math.ceil(radius / FOG_CELL);
  const cx = Math.floor(x / FOG_CELL), cy = Math.floor(y / FOG_CELL);
  for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
    if (i < 0 || j < 0 || i >= FOG_COLS || j >= FOG_COLS) continue;
    if (Math.hypot((i + .5) * FOG_CELL - x, (j + .5) * FOG_CELL - y) > radius) continue;
    const k = j * FOG_COLS + i;
    if (cells[k] !== '1') { cells[k] = '1'; changed = true; }
  }
  if (changed) p.explored = cells.join('');
  return changed;
}

export const nextPart = (parts) => parts.find(part => !state.progress.installed.includes(part.id)) || null;

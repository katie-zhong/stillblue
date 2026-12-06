// Authoritative game state. Only `progress` is saved between sessions.
import { ROCKET, PLAYER, GEMS, WORLD, LEVELS, PARTS } from './data.js';

const SAVE_KEY = 'stillblue-2d-v2';
export const FOG_CELL = 100;
export const FOG_COLS = Math.ceil(WORLD.w / FOG_CELL);
const blankFog = () => '0'.repeat(FOG_COLS * FOG_COLS);

const freshProgress = () => ({
  installed: [],                                       // part ids installed in the submersible
  carriedPart: null,
  droppedParts: {},                                    // positions of parts dropped on blackout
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
    const progress = { ...base, ...saved, gems: { ...base.gems, ...saved.gems }, levels: { ...base.levels, ...saved.levels } };
    const validIds = new Set(PARTS.map(part => part.id));
    progress.installed = Array.isArray(saved.installed) ? [...new Set(saved.installed.filter(id => validIds.has(id)))] : [];
    const objective = PARTS.find(part => !progress.installed.includes(part.id));
    progress.carriedPart = objective && saved.carriedPart === objective.id ? saved.carriedPart : null;
    progress.droppedParts = {};
    if (saved.droppedParts && typeof saved.droppedParts === 'object' && !Array.isArray(saved.droppedParts)) {
      for (const [id, position] of Object.entries(saved.droppedParts)) {
        if (id !== objective?.id || id === progress.carriedPart || !position || typeof position !== 'object') continue;
        if (Number.isFinite(position.x) && Number.isFinite(position.y) && position.x >= 0 && position.x <= WORLD.w && position.y >= 0 && position.y <= WORLD.h) {
          progress.droppedParts[id] = { x: position.x, y: position.y };
        }
      }
    }
    return progress;
  } catch { return freshProgress(); }
}

export const state = {
  view: 'rocket',         // 'ocean' | 'rocket' — the game opens aboard
  time: 0,
  player: {
    x: ROCKET.x, y: ROCKET.y + ROCKET.hatch - 30, vx: 0, vy: 0, heading: 180,
    hp: PLAYER.maxHp, o2: PLAYER.maxO2, attackCd: 0, swingT: 0, hurtT: 0,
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
  Object.assign(state.player, { hp: PLAYER.maxHp, o2: PLAYER.maxO2 });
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
export const nextPart = (parts = PARTS) => parts.find(part => !state.progress.installed.includes(part.id)) || null;
export const levelPart = () => {
  const part = PARTS.find(p => p.id === currentLevel().part);
  return state.progress.installed.includes(part.id) ? null : part;
};

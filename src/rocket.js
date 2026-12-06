// Submersible interior: Figma room views panned side by side, with live overlays.
// The game opens here; the hatch in the central view leads outside to the current level.
import { VIEWS, PARTS, GEMS, MONSTERS, PLAYER, ROCKET, LEVELS } from './data.js';
import { state, clearedCount, currentLevel, levelPart, levelProgress } from './state.js';
import { spriteUrl } from './sprites.js';
import { artifactPosition } from './artifacts.js';

const $ = s => document.querySelector(s);
const N = VIEWS.length;
const wrapView = d => ((d % N) + N * 1.5) % N - N / 2;           // -N/2 .. N/2
const bearing = (dx, dy) => (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
const pct = (x, y, w, h, W = 800, H = 448) => `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%`;

// Cabinet cells in the artwork (4 columns x 3 rows). Each item cell is hidden by a copy of an
// empty cell from the same column until it is earned.
const CAB_COLS = [185, 295, 405, 515], CAB_ROWS = [65, 170, 272], CAB_W = 105, CAB_H = 100;
const CAB_EMPTY = [2, 1, 2, 0];                                    // empty row per column
const CABINET = [
  { cell: [0, 0], gem: 'seaglass', min: 1 },  { cell: [2, 1], gem: 'seaglass', min: 6 },
  { cell: [0, 2], gem: 'pearl', min: 1 },     { cell: [1, 0], gem: 'pearl', min: 6 },
  { cell: [0, 1], gem: 'emberstone', min: 1 }, { cell: [2, 3], gem: 'emberstone', min: 5 },
  { cell: [1, 2], cleared: 1 },               { cell: [1, 3], cleared: 2 },
];
// Machine bay: one column of salvaged components per installed part.
const BAY = [[228, 107], [340, 105], [450, 115]], BAY_ROWS = [[128, 60], [190, 57]];
// Photo wall: the six prints, in monster order.
const PHOTOS = [[142, 100], [313, 97], [463, 99], [163, 238], [310, 252], [477, 238]];
const PHOTO_ORDER = ['buttonback', 'shellskip', 'glasswalker', 'choir_eel', 'lantern_maw', 'listener'];

export function createRocket({ ocean, emit }) {
  const root = $('#rocket');
  const viewEls = VIEWS.map(v => root.querySelector(`[data-view="${v.id}"]`));
  const view = { pos: 0, target: 0, locked: false, get yaw() { return (this.pos / N) * 360; } };   // locked during the dashboard guide
  const wctx = $('#window-view').getContext('2d');

  // ---------- panning ----------
  let drag = null;
  root.addEventListener('pointerdown', e => {
    if (view.locked || e.target.closest('button, #debrief')) return;
    drag = { x: e.clientX, pos: view.pos, moved: 0 };
    root.setPointerCapture(e.pointerId); root.classList.add('grabbing');
  });
  root.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x));
    view.pos = view.target = drag.pos - (e.clientX - drag.x) / innerWidth;
  });
  const endDrag = () => {
    if (!drag) return;
    const delta = view.pos - drag.pos;
    // A short flick is enough to move to the neighbouring view.
    view.target = Math.abs(delta) > .12 ? drag.pos + Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta))) : drag.pos;
    drag = null; root.classList.remove('grabbing');
  };
  root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
  let wheelT = 0;
  root.addEventListener('wheel', e => {
    if (view.locked || performance.now() - wheelT < 350) return;
    const d = e.deltaX || e.deltaY; if (Math.abs(d) < 8) return;
    wheelT = performance.now(); step(Math.sign(d));
  }, { passive: true });
  $('#pan-left').addEventListener('click', () => step(-1));
  $('#pan-right').addEventListener('click', () => step(1));
  const step = dir => { if (!view.locked) view.target = Math.round(view.target) + dir; };
  const turnTo = id => { const i = VIEWS.findIndex(v => v.id === id); view.target = view.pos + wrapView(i - view.pos); };

  // ---------- central view ----------
  const centralBg = $('#central-bg'), dots = $('#level-dots');
  dots.innerHTML = LEVELS.map(l => `<i data-tip="${l.name}"></i>`).join('');
  $('#go-out').addEventListener('click', () => emit('go-outside'));

  // ---------- dashboard ----------
  const dash = { level: $('#dash-level'), o2: $('#dash-o2 i'), hp: $('#dash-hp i'), task: $('#dash-task') };
  $('#reset').addEventListener('click', () => { if (confirm('Erase all progress?')) emit('reset'); });

  function renderDashboard() {
    const p = state.player, lvl = currentLevel(), target = levelPart();
    dash.level.innerHTML = `${LEVELS.map(l => `<i class="${state.progress.installed.includes(l.part) ? 'done' : l === lvl ? 'now' : ''}"></i>`).join('')}<span>${lvl.name}</span>`;
    dash.o2.style.transform = `scaleX(${p.o2 / PLAYER.maxO2})`;
    dash.hp.style.transform = `scaleX(${p.hp / PLAYER.maxHp})`;
    if (target) {
      const pos = artifactPosition(target);   // where it lies now, if it was dropped in a blackout
      const dist = Math.round(Math.hypot(pos.x - ROCKET.x, pos.y - ROCKET.y) / 10);
      const deg = bearing(pos.x - ROCKET.x, pos.y - ROCKET.y);
      dash.task.innerHTML = `<i style="color:${target.color}">◆</i><span>${target.name}</span><em style="transform:rotate(${deg}deg)">↑</em><small>${dist}m</small>`;
    } else dash.task.innerHTML = '<i>✦</i>';
  }

  // ---------- collections ----------
  const cabinet = $('#cabinet-items'), cabCaption = $('#cabinet-caption');
  cabinet.innerHTML = CABINET.map(({ cell: [r, c] }, i) => {
    const ex = CAB_COLS[c], ey = CAB_ROWS[CAB_EMPTY[c]];
    const bg = `background-size:${800 / CAB_W * 100}% auto;background-position:${ex / (800 - CAB_W) * 100}% ${ey / (448 - CAB_H) * 100}%`;
    return `<div class="cover" data-i="${i}" style="${pct(CAB_COLS[c], CAB_ROWS[r], CAB_W, CAB_H)};${bg}"></div>`;
  }).join('');
  const bay = $('#machine-items'), bayCaption = $('#machine-caption');
  bay.innerHTML = PARTS.map((p, i) => BAY_ROWS.map(([y, h]) => `<div class="slot-cover" data-part="${p.id}" style="${pct(BAY[i][0], y, BAY[i][1], h)}"></div>`).join('')).join('');
  const photos = $('#photo-items');
  photos.innerHTML = PHOTO_ORDER.map((k, i) => `<figure data-monster="${k}" style="${pct(PHOTOS[i][0], PHOTOS[i][1], 114, 108)}"><img alt="" draggable="false"></figure>`).join('');

  function renderCollections() {
    const prog = state.progress, cleared = clearedCount();
    const stage = Math.min(3, cleared + 1);
    centralBg.src = `/art/rooms/stage${stage}.jpg`;
    root.querySelector('[data-view="central"] .scene').dataset.stage = stage;
    CABINET.forEach((item, i) => {
      const have = item.gem ? prog.gems[item.gem] >= item.min : cleared >= item.cleared;
      cabinet.querySelector(`[data-i="${i}"]`).classList.toggle('open', have);
    });
    cabCaption.innerHTML = Object.entries(GEMS).map(([k, g]) => `<span data-tip="${g.name}"><i style="color:${g.color}">◆</i> ${prog.gems[k]}</span>`).join('');
    for (const el of bay.children) el.classList.toggle('open', prog.installed.includes(el.dataset.part));
    bayCaption.innerHTML = PARTS.map(p => `<span data-tip="${p.name}" class="${prog.installed.includes(p.id) ? 'done' : ''}" style="--c:${p.color}"><i class="slot"></i></span>`).join('');
    for (const fig of photos.children) {
      const k = fig.dataset.monster, seen = prog.seen[k];
      fig.classList.toggle('seen', !!seen);
      fig.dataset.tip = seen ? `${MONSTERS[k].name}${seen.defeated ? ` · ✕${seen.defeated}` : ''}` : '?';
      fig.querySelector('img').src = seen ? spriteUrl(k) : '';
    }
    dots.querySelectorAll('i').forEach((d, i) => {
      d.className = prog.installed.includes(LEVELS[i].part) ? 'done' : LEVELS[i] === currentLevel() ? 'now' : '';
    });
    $('#go-out').dataset.tip = currentLevel().name;
  }

  // ---------- oxygen refill on entry ----------
  const refillEl = $('#refill'), refillFill = $('#refill i'), refillNum = $('#refill b');
  function startRefill() {
    const from = state.player.o2;
    const dur = 1.2 + (1 - from / PLAYER.maxO2) * 2;
    state.refill = { from, t: 0, dur };
    if (PLAYER.maxO2 - from > 1) { refillEl.classList.add('show'); emit('refill', dur); }
  }

  // ---------- post-level debrief ----------
  const debrief = $('#debrief'), debriefRing = $('#debrief-o2');
  let debriefO2 = null;
  function showDebrief(level) {
    const lp = levelProgress(level), gem = GEMS[level.gem];
    $('#debrief-title').textContent = level.name;
    $('#debrief-gems').innerHTML = `<span class="gem" style="--c:${gem.color}" data-tip="${gem.name}"></span><b>${lp.gems}</b>`;
    $('#debrief-monsters').innerHTML = lp.seen.length
      ? lp.seen.map(k => `<figure data-tip="${MONSTERS[k].name}"><img src="${spriteUrl(k)}" alt="${MONSTERS[k].name}"></figure>`).join('')
      : '<span class="none">—</span>';
    debriefO2 = { from: state.refill?.from ?? state.player.o2, t: 0 };
    debrief.hidden = false;
    debrief.classList.remove('in'); void debrief.offsetWidth; debrief.classList.add('in');
  }
  const closeDebrief = () => { debrief.hidden = true; debriefO2 = null; emit('debrief-closed'); };
  $('#debrief-close').addEventListener('click', closeDebrief);

  // ---------- frame ----------
  let dashT = 0;
  function update(dt) {
    const p = state.player;
    if (!drag) {
      const d = view.target - view.pos;
      view.pos += Math.abs(d) < .002 ? d : d * Math.min(1, dt * 9);
    }
    for (let i = 0; i < N; i++) {
      const d = wrapView(i - view.pos);
      const el = viewEls[i];
      const show = Math.abs(d) < 1.05;
      el.style.visibility = show ? 'visible' : 'hidden';
      if (show) el.style.transform = `translateX(${d * 100}%)`;
      el.classList.toggle('facing', Math.abs(d) < .3);
    }
    if (drag || Math.abs(view.target - view.pos) > .01) $('#tip').classList.remove('show');

    // Heal and refill while sheltered.
    p.hp = Math.min(PLAYER.maxHp, p.hp + 12 * dt);
    if (state.refill) {
      const r = state.refill; r.t += dt;
      const k = Math.min(1, r.t / r.dur), eased = 1 - (1 - k) ** 3;
      p.o2 = r.from + (PLAYER.maxO2 - r.from) * eased;
      refillFill.style.transform = `scaleY(${p.o2 / PLAYER.maxO2})`;
      refillNum.textContent = `+${Math.round(p.o2 - r.from)}`;
      if (k >= 1) { state.refill = null; setTimeout(() => refillEl.classList.remove('show'), 900); }
    } else p.o2 = PLAYER.maxO2;

    if (debriefO2) {
      debriefO2.t = Math.min(1, debriefO2.t + dt / 1.6);
      const v = debriefO2.from + (PLAYER.maxO2 - debriefO2.from) * (1 - (1 - debriefO2.t) ** 3);
      debriefRing.style.setProperty('--v', v / PLAYER.maxO2 * 100);
      debriefRing.querySelector('b').textContent = Math.round(v);
    }

    // Window: the water around the hull, with this level's creatures drifting past.
    const win = viewEls[1];
    if (win.style.visibility !== 'hidden') {
      const c = wctx.canvas, w = c.clientWidth, h = c.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ocean.render(wctx, { x: ROCKET.x, y: ROCKET.y - 40, w, h, scale: h / 520 }, { showPlayer: false, vignette: false, showRocket: false });
    }

    dashT -= dt;
    if (dashT <= 0) { dashT = 0.2; renderDashboard(); }
  }

  function enter({ cleared = null } = {}) {
    root.hidden = false;
    view.pos = view.target = 0;
    startRefill();
    ocean.gatherAtWindow();
    renderCollections(); renderDashboard();
    if (cleared) showDebrief(cleared);
  }
  function leave() { root.hidden = true; refillEl.classList.remove('show'); state.refill = null; debrief.hidden = true; debriefO2 = null; }

  return { update, enter, leave, view, step, turnTo, renderCollections, get debriefOpen() { return !debrief.hidden; } };
}

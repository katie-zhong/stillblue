// Rocket interior: a 360° pannable room with interactive stations.
import { STATIONS, PARTS, GEMS, MONSTERS, PLAYER, ROCKET } from './data.js';
import { state, nextPart } from './state.js';
import { artifactPosition, installCarriedArtifact } from './artifacts.js';
import { drawPortrait } from './sprites.js';

const $ = s => document.querySelector(s);
const FOV = 100;                      // degrees visible across the screen
const wrap = d => ((d % 360) + 540) % 360 - 180;
const bearing = (dx, dy) => (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;

export function createRocket({ ocean, emit }) {
  const root = $('#rocket'), wall = $('#pano');
  const stations = STATIONS.map(s => ({ ...s, el: root.querySelector(`[data-station="${s.id}"]`) }));
  const view = { yaw: 0, panInput: 0, locked: false };
  const wctx = $('#window-view').getContext('2d');

  // ---------- panning ----------
  let drag = null;
  root.addEventListener('pointerdown', e => { if (view.locked || e.target.closest('button')) return; drag = { x: e.clientX, yaw: view.yaw, moved: 0 }; root.setPointerCapture(e.pointerId); root.classList.add('grabbing'); });
  root.addEventListener('pointermove', e => { if (!drag) return; drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x)); view.yaw = (drag.yaw - (e.clientX - drag.x) * FOV / innerWidth + 360) % 360; });
  const endDrag = e => {
    // A click without dragging turns to face the station under the pointer.
    if (drag && drag.moved < 5 && e.type === 'pointerup') {
      const hit = stations.find(s => s.el.style.display !== 'none' && s.el.contains(document.elementFromPoint(e.clientX, e.clientY)));
      if (hit && Math.abs(wrap(hit.angle - view.yaw)) > 8) turnTo(hit.angle);
    }
    drag = null; root.classList.remove('grabbing');
  };
  root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
  root.addEventListener('wheel', e => { if (view.locked) return; view.yaw = (view.yaw + (e.deltaX || e.deltaY) * .15 + 360) % 360; }, { passive: true });
  for (const [sel, dir] of [['#pan-left', -1], ['#pan-right', 1]]) {
    const b = $(sel);
    b.addEventListener('pointerdown', () => { view.panInput = dir; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (view.panInput === dir) view.panInput = 0; });
  }
  let turnTarget = null;
  const turnTo = angle => { turnTarget = angle; };

  // ---------- dashboard ----------
  const dash = {
    o2: $('#dash-o2'), hp: $('#dash-hp'), parts: $('#dash-parts'), task: $('#dash-task'),
    install: $('#install'), gems: $('#dash-gems'), seen: $('#dash-seen'), blackouts: $('#dash-blackouts'),
  };
  dash.parts.innerHTML = PARTS.map(p => `<span class="slot" data-part="${p.id}" style="--c:${p.color}" data-tip="${p.name}"></span>`).join('');
  dash.install.addEventListener('click', install);
  $('#reset').addEventListener('click', () => { if (confirm('Erase all progress?')) emit('reset'); });

  function install() {
    if (!installCarriedArtifact()) return false;
    emit('installed');
    renderCollections();
    return true;
  }

  function ring(el, value, color) {
    el.style.setProperty('--v', value); el.style.setProperty('--c', color);
    el.querySelector('b').textContent = Math.round(value);
  }

  function renderDashboard() {
    const p = state.player, prog = state.progress;
    ring(dash.o2, p.o2 / PLAYER.maxO2 * 100, p.o2 < 25 ? '#fa957c' : '#7df2d1');
    ring(dash.hp, p.hp / PLAYER.maxHp * 100, p.hp < 30 ? '#fa957c' : '#f0d98b');
    for (const el of dash.parts.children) {
      const id = el.dataset.part;
      el.className = 'slot' + (prog.installed.includes(id) ? ' done' : prog.carriedPart === id ? ' carried' : '');
    }
    const target = nextPart(PARTS);
    dash.install.hidden = !prog.carriedPart;
    if (prog.carriedPart) {
      const part = PARTS.find(x => x.id === prog.carriedPart);
      dash.task.innerHTML = `<i style="color:${part.color}">◆</i><span>${part.name}</span>`;
    } else if (target) {
      const pos = artifactPosition(target);
      const dist = Math.round(Math.hypot(pos.x - ROCKET.x, pos.y - ROCKET.y) / 10);
      const deg = bearing(pos.x - ROCKET.x, pos.y - ROCKET.y);
      dash.task.innerHTML = `<i style="color:${target.color}">◆</i><span>${target.name}</span><em style="transform:rotate(${deg}deg)">↑</em><small>${dist}m</small>`;
    } else {
      dash.task.innerHTML = '<i>✦</i>';
    }
    dash.gems.textContent = Object.values(prog.gems).reduce((a, b) => a + b, 0);
    dash.seen.textContent = `${Object.keys(prog.seen).length}/${Object.keys(MONSTERS).length}`;
    dash.blackouts.textContent = prog.blackouts;
  }

  // ---------- trophy cabinet & photo wall ----------
  const cabinet = $('#cabinet-items'), photos = $('#photo-items');
  cabinet.innerHTML = [
    ...Object.entries(GEMS).map(([k, g]) => `<figure data-gem="${k}"><canvas width="96" height="96"></canvas><b></b></figure>`),
    ...PARTS.map(p => `<figure data-trophy="${p.id}"><canvas width="96" height="96"></canvas></figure>`),
  ].join('');
  photos.innerHTML = Object.keys(MONSTERS).map(k => `<figure data-monster="${k}"><canvas width="120" height="96"></canvas></figure>`).join('');

  function renderCollections() {
    const prog = state.progress;
    for (const fig of cabinet.querySelectorAll('[data-gem]')) {
      const k = fig.dataset.gem, n = prog.gems[k];
      fig.classList.toggle('empty', n === 0);
      fig.querySelector('b').textContent = n ? `×${n}` : '';
      fig.dataset.tip = `${GEMS[k].name} ×${n}`;
      drawPortrait(fig.querySelector('canvas'), k, n ? GEMS[k].color : '#24455a', 'gem');
    }
    for (const fig of cabinet.querySelectorAll('[data-trophy]')) {
      const part = PARTS.find(p => p.id === fig.dataset.trophy), have = prog.installed.includes(part.id);
      fig.classList.toggle('empty', !have);
      fig.dataset.tip = have ? part.name : '?';
      drawPortrait(fig.querySelector('canvas'), part.id, have ? part.color : '#24455a', 'gem', !have);
    }
    for (const fig of photos.querySelectorAll('[data-monster]')) {
      const k = fig.dataset.monster, seen = prog.seen[k];
      fig.classList.toggle('empty', !seen);
      fig.dataset.tip = seen ? `${MONSTERS[k].name}${seen.defeated ? ` · ✕${seen.defeated}` : ''}` : '?';
      drawPortrait(fig.querySelector('canvas'), k, seen ? MONSTERS[k].color : '#0e2a3a', 'creature', !seen);
    }
  }

  // ---------- oxygen refill on entry ----------
  const refillEl = $('#refill'), refillFill = $('#refill i'), refillNum = $('#refill b');
  function startRefill() {
    const from = state.player.o2;
    const dur = 1.2 + (1 - from / PLAYER.maxO2) * 2;
    state.refill = { from, t: 0, dur };
    refillEl.classList.add('show');
    emit('refill', dur);
  }

  // ---------- frame ----------
  let dashT = 0;
  function update(dt, keys) {
    const p = state.player;
    // Panning: keys, edge buttons or a requested turn.
    let pan = view.locked ? 0 : view.panInput;
    if (!view.locked && (keys.has('a') || keys.has('arrowleft'))) pan = -1;
    if (!view.locked && (keys.has('d') || keys.has('arrowright'))) pan = 1;
    if (pan) { view.yaw = (view.yaw + pan * 110 * dt + 360) % 360; turnTarget = null; }
    if (pan || drag || turnTarget !== null) $('#tip').classList.remove('show');
    if (turnTarget !== null) {
      const d = wrap(turnTarget - view.yaw);
      view.yaw = (view.yaw + d * Math.min(1, dt * 8) + 360) % 360;
      if (Math.abs(d) < .5) turnTarget = null;
    }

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

    // Lay stations out around the viewer.
    const pxPerDeg = innerWidth / FOV;
    wall.style.backgroundPositionX = `${-view.yaw * pxPerDeg}px`;
    for (const s of stations) {
      const d = wrap(s.angle - view.yaw), w = s.width * pxPerDeg;
      const show = Math.abs(d) < FOV / 2 + s.width / 2 + 10;
      s.el.style.display = show ? '' : 'none';
      if (!show) continue;
      s.el.style.width = `${w}px`;
      s.el.style.transform = `translateX(${innerWidth / 2 + d * pxPerDeg - w / 2}px) perspective(1200px) rotateY(${d * .35}deg) scale(${1 - Math.abs(d) / 500})`;
      s.el.classList.toggle('facing', Math.abs(d) < s.width / 2);
    }

    // Window: the ocean around the rocket, creatures included.
    const windowStation = stations[0];
    if (windowStation.el.style.display !== 'none') {
      const size = windowStation.el.querySelector('.porthole').clientWidth;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (wctx.canvas.width !== Math.round(size * dpr)) { wctx.canvas.width = wctx.canvas.height = Math.round(size * dpr); }
      wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ocean.render(wctx, { x: ROCKET.x, y: ROCKET.y, w: size, h: size, scale: size / 760 }, { showPlayer: false, vignette: false, showRocket: false });
    }

    dashT -= dt;
    if (dashT <= 0) { dashT = 0.2; renderDashboard(); }
  }

  function enter() {
    root.hidden = false;
    view.yaw = 0; turnTarget = null;
    startRefill();
    renderCollections(); renderDashboard();
    if (state.progress.carriedPart) setTimeout(() => turnTo(90), 600);   // face the dashboard to install
  }
  function leave() { root.hidden = true; refillEl.classList.remove('show'); state.refill = null; }

  return { update, enter, leave, install, view, renderCollections, turnTo };
}

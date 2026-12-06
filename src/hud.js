// HUD: vitals, compass, minimap and the expanded map.
import { WORLD, ROCKET, PARTS, PLAYER, STATIONS } from './data.js';
import { state, FOG_CELL, FOG_COLS, nextPart } from './state.js';
import { artifactPosition } from './artifacts.js';
import { ROCKET_SVG, drawRocketIcon } from './icons.js';
import { drawSprite } from './sprites.js';

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const bearing = (dx, dy) => (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;

export function createHud({ onMapToggle }) {
  const o2Bar = $('#o2 i'), hpBar = $('#hp i'), rocketBar = $('#rocket-hp i'), o2El = $('#o2'), hpEl = $('#hp'), rocketEl = $('#rocket-hp');
  const carry = $('#carry');
  const compass = $('#compass'), cctx = compass.getContext('2d');
  const mini = $('#minimap'), mctx = mini.getContext('2d');
  const mapLayer = $('#map'), big = $('#map canvas'), bctx = big.getContext('2d');
  const toast = $('#toast'), lostEl = $('#lost');
  for (const el of document.querySelectorAll('.rocket-glyph')) el.innerHTML = ROCKET_SVG;

  mini.addEventListener('click', () => onMapToggle(true));
  $('#map-close').addEventListener('click', () => onMapToggle(false));
  mapLayer.addEventListener('click', e => { if (e.target === mapLayer) onMapToggle(false); });

  function sizeCanvas(canvas, w, h) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // A horizontal strip: 180° of bearing across the width, with marker icons.
  function drawCompass(heading, markers) {
    const w = 320, h = 40; sizeCanvas(compass, w, h);
    cctx.clearRect(0, 0, w, h);
    const span = 180, px = deg => w / 2 + (((deg - heading + 540) % 360) - 180) / span * w;
    cctx.textAlign = 'center'; cctx.textBaseline = 'middle';
    for (let d = 0; d < 360; d += 15) {
      const x = px(d); if (x < 0 || x > w) continue;
      const cardinal = d % 90 === 0;
      cctx.strokeStyle = cardinal ? '#c8f8e9' : '#c8f8e955'; cctx.lineWidth = cardinal ? 2 : 1;
      cctx.beginPath(); cctx.moveTo(x, h - 4); cctx.lineTo(x, h - (cardinal ? 14 : 9)); cctx.stroke();
      if (cardinal) { cctx.fillStyle = '#c8f8e9'; cctx.font = '600 11px DM Mono, monospace'; cctx.fillText('NESW'[d / 90], x, 9); }
    }
    for (const m of markers) {
      const x = Math.max(10, Math.min(w - 10, px(m.deg)));
      if (m.rocket) { drawRocketIcon(cctx, x, 22, 20, m.color); continue; }
      cctx.fillStyle = m.color; cctx.font = '15px DM Mono, monospace'; cctx.fillText(m.icon, x, 21);
    }
    cctx.fillStyle = '#7df2d1'; cctx.beginPath(); cctx.moveTo(w / 2 - 5, h); cctx.lineTo(w / 2 + 5, h); cctx.lineTo(w / 2, h - 6); cctx.fill();
  }

  // Shared map painter. `radius` is world units from centre to edge.
  function drawMap(ctx, size, cx, cy, radius, full) {
    const s = size / (radius * 2), X = x => (x - cx) * s + size / 2, Y = y => (y - cy) * s + size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#081d2e'; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0a2539'; ctx.fillRect(X(0), Y(0), WORLD.w * s, WORLD.h * s);
    for (const [r, c] of [[1600, '#15485e'], [900, '#1d6b74']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(ROCKET.x), Y(ROCKET.y), r * s, 0, TAU); ctx.fill(); }
    // Unexplored cells stay dark.
    const ex = state.progress.explored;
    ctx.fillStyle = '#040e18d9';
    const i0 = Math.max(0, Math.floor((cx - radius) / FOG_CELL)), i1 = Math.min(FOG_COLS - 1, Math.floor((cx + radius) / FOG_CELL));
    const j0 = Math.max(0, Math.floor((cy - radius) / FOG_CELL)), j1 = Math.min(FOG_COLS - 1, Math.floor((cy + radius) / FOG_CELL));
    ctx.beginPath();   // one path, so translucent fog has no seams between cells
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (ex[j * FOG_COLS + i] === '1') continue;
      ctx.rect(X(i * FOG_CELL), Y(j * FOG_CELL), FOG_CELL * s, FOG_CELL * s);
    }
    ctx.fill();
    // Rocket
    const rr = Math.max(9, ROCKET.r * s * 1.4);
    ctx.fillStyle = '#04121dcc'; ctx.beginPath(); ctx.arc(X(ROCKET.x), Y(ROCKET.y), rr, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#f0a16f'; ctx.lineWidth = 1.5; ctx.stroke();
    drawRocketIcon(ctx, X(ROCKET.x), Y(ROCKET.y), rr * 1.6, '#f4fbf8');
    // Objective
    const part = nextPart(PARTS);
    if (part && !state.progress.carriedPart) {
      const pos = artifactPosition(part);
      const pulse = 4 + Math.sin(state.time * 4) * 2;
      ctx.strokeStyle = part.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(pos.x), Y(pos.y), pulse + (full ? 6 : 2), 0, TAU); ctx.stroke();
      ctx.fillStyle = part.color; ctx.beginPath(); ctx.arc(X(pos.x), Y(pos.y), 3, 0, TAU); ctx.fill();
    }
    // Player arrow
    if (state.view === 'ocean' || full) {
      const p = state.player, a = p.heading * Math.PI / 180;
      const ps = full ? 30 : 24;
      ctx.fillStyle = '#7df2d144'; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), ps * .6, 0, TAU); ctx.fill();
      // Heading tick on the halo, then the divernaut portrait.
      ctx.fillStyle = '#7df2d1'; ctx.beginPath(); ctx.arc(X(p.x) + Math.sin(a) * ps * .6, Y(p.y) - Math.cos(a) * ps * .6, 2.5, 0, TAU); ctx.fill();
      if (!drawSprite(ctx, 'player', X(p.x), Y(p.y), ps, { flip: p.heading > 180 })) {
        ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(a);
        ctx.fillStyle = '#7df2d1'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2); ctx.lineTo(-5, 5); ctx.fill();
        ctx.restore();
      }
    }
  }

  let toastT = 0;
  function flash(html) { toast.innerHTML = html; toast.classList.add('show'); toastT = 2.2; }
  // Big centred warning for losing air or health outside. `icon` sits above the words.
  function lost(icon, words, ms = 0) {
    lostEl.querySelector('b').innerHTML = icon; lostEl.querySelector('i').textContent = words;
    lostEl.classList.add('show');
    if (ms) setTimeout(() => lostEl.classList.remove('show'), ms);
  }
  const clearLost = () => lostEl.classList.remove('show');

  function update(dt, interior) {
    const p = state.player;
    o2Bar.style.transform = `scaleX(${p.o2 / PLAYER.maxO2})`;
    hpBar.style.transform = `scaleX(${p.hp / PLAYER.maxHp})`;
    rocketBar.style.transform = `scaleX(${state.progress.rocketHealth / ROCKET.maxIntegrity})`;
    o2El.classList.toggle('low', p.o2 < 25);
    o2El.classList.toggle('empty', p.o2 <= 0 && state.view === 'ocean');
    hpEl.classList.toggle('low', p.hp < 30);
    rocketEl.classList.toggle('low', state.progress.rocketHealth < ROCKET.maxIntegrity * 0.25);
    const part = PARTS.find(x => x.id === state.progress.carriedPart);
    carry.style.display = part ? 'block' : 'none';
    if (part) carry.style.color = part.color;

    if (state.view === 'ocean') {
      const target = nextPart(PARTS);
      const markers = [{ deg: bearing(ROCKET.x - p.x, ROCKET.y - p.y), rocket: true, color: '#f4fbf8' }];
      if (target && !state.progress.carriedPart) { const pos = artifactPosition(target); markers.push({ deg: bearing(pos.x - p.x, pos.y - p.y), icon: '◆', color: target.color }); }
      drawCompass(p.heading, markers);
    } else {
      drawCompass(interior.yaw, STATIONS.map(s => ({ deg: s.angle, icon: s.icon, color: '#c8f8e9' })));
    }

    sizeCanvas(mini, 150, 150);
    drawMap(mctx, 150, state.view === 'ocean' ? p.x : ROCKET.x, state.view === 'ocean' ? p.y : ROCKET.y, 900, false);
    if (state.mapOpen) {
      const size = Math.min(innerWidth, innerHeight) * .82;
      sizeCanvas(big, size, size); big.style.width = big.style.height = `${size}px`;
      drawMap(bctx, size, WORLD.w / 2, WORLD.h / 2, WORLD.w / 2, true);
    }
    mapLayer.classList.toggle('open', state.mapOpen);

    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.classList.remove('show'); }
  }

  return { update, flash, lost, clearLost };
}

// Top-down ocean: simulation and rendering. Emits events for sound and HUD reactions.
import { WORLD, ROCKET, PLAYER, MONSTERS, GEMS, PARTS, LEVELS, rng, pointAround } from './data.js';
import { state, save, markExplored, currentLevel, levelPart, levelProgress } from './state.js';
import { drawImage, drawSprite } from './sprites.js';
import { drawArtwork } from './artwork.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = ([a, b]) => Math.round(rand(a, b));
const angleTo = (dx, dy) => Math.atan2(dx, -dy) * 180 / Math.PI;        // 0 = north, clockwise
const angleDiff = (a, b) => ((a - b + 540) % 360) - 180;
const SEE_RANGE = 380;

export function createOcean(emit) {
  // Each level builds its own seabed: rocks, kelp, gems and creatures.
  const rocks = [], kelp = [], gems = [], monsters = [];
  let level = null;

  function loadLevel(def) {
    level = def;
    const r = rng(7 + LEVELS.indexOf(def) * 101);
    const part = PARTS.find(p => p.id === def.part);
    const keepClear = [{ x: ROCKET.x, y: ROCKET.y, r: 260 }, { x: part.x, y: part.y, r: 90 }];
    rocks.length = kelp.length = gems.length = monsters.length = 0;
    while (rocks.length < 150) {
      const x = r() * WORLD.w, y = r() * WORLD.h, rad = 18 + r() * 46;
      if (keepClear.some(k => Math.hypot(x - k.x, y - k.y) < k.r + rad)) continue;
      rocks.push({ x, y, r: rad, tint: r() });
    }
    for (let i = 0; i < 200; i++) kelp.push({ x: r() * WORLD.w, y: r() * WORLD.h, h: 20 + r() * 40, phase: r() * TAU });

    const g = GEMS[def.gem];
    for (let i = 0; i < g.count; i++) {
      let p; do { p = pointAround(r, 260, 1900); } while (rocks.some(k => Math.hypot(p.x - k.x, p.y - k.y) < k.r + 20));
      const id = `${def.gem}-${i}`;
      gems.push({ id, type: def.gem, x: p.x, y: p.y, dropped: false, taken: state.progress.collected.includes(id) });
    }
    for (const type of def.monsters) {
      const mdef = MONSTERS[type];
      for (let i = 0; i < mdef.count; i++) {
        const p = pointAround(r, 420, 1900);
        monsters.push({ type, def: mdef, x: p.x, y: p.y, homeX: p.x, homeY: p.y, hp: mdef.hp, mode: 'wander', t: 0, tx: p.x, ty: p.y, flash: 0, facing: 0, dirX: 1, wasClose: false });
      }
    }
    floaters.length = 0;
  }

  const floaters = [];      // damage numbers and pickups
  loadLevel(currentLevel());
  const addFloater = (x, y, text, color, big = false) => floaters.push({ x, y, text, color, t: 0, big });
  let rocketThreat = false, savedRocketHealth = state.progress.rocketHealth;

  const player = () => state.player;
  const inOcean = () => state.view === 'ocean';

  function collide(ent, radius) {
    for (const k of rocks) {
      const dx = ent.x - k.x, dy = ent.y - k.y, d = Math.hypot(dx, dy), min = k.r + radius;
      if (d < min && d > 0) { ent.x = k.x + dx / d * min; ent.y = k.y + dy / d * min; }
    }
    const dx = ent.x - ROCKET.x, dy = ent.y - ROCKET.y, d = Math.hypot(dx, dy), min = ROCKET.r + radius;
    if (d < min && d > 0) { ent.x = ROCKET.x + dx / d * min; ent.y = ROCKET.y + dy / d * min; }
    ent.x = Math.max(radius, Math.min(WORLD.w - radius, ent.x));
    ent.y = Math.max(radius, Math.min(WORLD.h - radius, ent.y));
  }

  function updatePlayer(dt, input) {
    const p = player();
    let ix = input.x, iy = input.y;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    p.vx += ix * PLAYER.accel * dt; p.vy += iy * PLAYER.accel * dt;
    p.vx -= p.vx * PLAYER.drag * dt; p.vy -= p.vy * PLAYER.drag * dt;
    const max = p.carrying ? PLAYER.carrySpeed : PLAYER.maxSpeed, sp = Math.hypot(p.vx, p.vy);
    if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    collide(p, PLAYER.radius);
    if (len > 0.1) p.heading += angleDiff(angleTo(ix, iy), p.heading) * Math.min(1, dt * 10);
    p.heading = (p.heading + 360) % 360;
    p.attackCd = Math.max(0, p.attackCd - dt); p.swingT = Math.max(0, p.swingT - dt); p.hurtT = Math.max(0, p.hurtT - dt);

    // Oxygen drains faster deeper down; when empty, health drains.
    const before = p.o2;
    p.o2 = Math.max(0, p.o2 - level.o2 * dt);
    for (const mark of [50, 25, 10]) if (before > mark && p.o2 <= mark) emit('o2', mark);
    if (p.o2 === 0) hurtPlayer(PLAYER.suffocate * dt, null, true);

    // Gems are collected by touch.
    for (const g of gems) {
      if (g.taken || Math.hypot(g.x - p.x, g.y - p.y) > 34) continue;
      g.taken = true;
      state.progress.gems[g.type] += 1;
      levelProgress(level).gems += 1;
      if (!g.dropped) state.progress.collected.push(g.id);
      addFloater(g.x, g.y - 10, '+1', GEMS[g.type].color);
      emit('gem', g.type); save();
    }
  }

  function hurtPlayer(amount, source, silent = false) {
    const p = player();
    if (p.hp <= 0) return;
    p.hp = Math.max(0, p.hp - amount);
    if (!silent) {
      p.hurtT = 0.35;
      addFloater(p.x, p.y - 26, `-${Math.round(amount)}`, '#ff7a6b', true);
      if (source) { const dx = p.x - source.x, dy = p.y - source.y, d = Math.hypot(dx, dy) || 1; p.vx += dx / d * 260; p.vy += dy / d * 260; }
      emit('hurt', amount);
    }
    if (p.hp <= 0) emit('blackout');
  }

  function aim(towardX, towardY) {
    const p = player(), dx = towardX - p.x, dy = towardY - p.y;
    if (inOcean() && Number.isFinite(dx) && Number.isFinite(dy) && Math.hypot(dx, dy) > 1) {
      p.heading = (angleTo(dx, dy) + 360) % 360;
    }
  }

  function attack(towardX, towardY) {
    const p = player();
    if (p.attackCd > 0 || !inOcean()) return;
    if (towardX !== undefined) aim(towardX, towardY);
    p.attackCd = PLAYER.attack.cooldown; p.swingT = 0.18;
    emit('swing');
    let hit = false;
    for (const m of monsters) {
      if (m.mode === 'gone') continue;
      const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
      if (d > PLAYER.attack.range + m.def.size) continue;
      if (Math.abs(angleDiff(angleTo(dx, dy), p.heading)) > PLAYER.attack.arc) continue;
      const crit = Math.random() < PLAYER.attack.crit;
      const dmg = Math.round(randInt(PLAYER.attack.dmg) * (crit ? 1.8 : 1));
      m.hp -= dmg; m.flash = 0.15; hit = true;
      m.x += dx / (d || 1) * 30; m.y += dy / (d || 1) * 30;
      addFloater(m.x, m.y - m.def.size - 8, crit ? `${dmg}!` : `${dmg}`, crit ? '#ffe27a' : '#ffffff', crit);
      if (m.mode === 'wander') m.mode = 'chase';
      if (m.hp <= 0) defeat(m);
    }
    if (hit) emit('hit');
  }

  function defeat(m) {
    m.mode = 'gone'; m.t = 45;
    const seen = state.progress.seen[m.type] || (state.progress.seen[m.type] = { first: Date.now(), defeated: 0 });
    seen.defeated += 1;
    emit('defeat', m.type);
    // Defeated creatures sometimes leave a gem from their zone.
    if (Math.random() < 0.6) {
      gems.push({ id: `drop-${Date.now()}`, type: level.gem, x: m.x, y: m.y, dropped: true });
    }
    save();
  }

  function updateMonsters(dt) {
    const p = player(), targetable = inOcean() && p.hp > 0;
    rocketThreat = false;
    for (const m of monsters) {
      const def = m.def;
      m.flash = Math.max(0, m.flash - dt);
      if (m.mode === 'gone') {
        m.t -= dt;
        if (m.t <= 0) Object.assign(m, { mode: 'wander', hp: def.hp, x: m.homeX, y: m.homeY, tx: m.homeX, ty: m.homeY });
        continue;
      }
      const dx = p.x - m.x, dy = p.y - m.y, dist = Math.hypot(dx, dy);
      const rocketDist = Math.hypot(ROCKET.x - m.x, ROCKET.y - m.y);
      const close = targetable && dist < SEE_RANGE;
      const lp = levelProgress(level);
      if (close && !lp.seen.includes(m.type)) {
        const first = !state.progress.seen[m.type];
        if (first) state.progress.seen[m.type] = { first: Date.now(), defeated: 0 };
        lp.seen.push(m.type);
        save(); if (first) emit('sighted', m.type);
      }
      if (close && !m.wasClose && dist < def.aggro) emit('creature', def.sound);
      m.wasClose = close && dist < def.aggro;

      let speed = 0, gx = m.tx, gy = m.ty;
      const leash = Math.hypot(m.x - m.homeX, m.y - m.homeY) > 750;
      switch (m.mode) {
        case 'wander':
          speed = def.speed * 0.4;
          if (Math.hypot(m.tx - m.x, m.ty - m.y) < 12) {
            // While the player shelters inside, nearby creatures drift over to the rocket.
            const curious = !inOcean() && Math.hypot(m.homeX - ROCKET.x, m.homeY - ROCKET.y) < 1300 && Math.random() < 0.6;
            const cx = curious ? ROCKET.x : m.homeX, cy = curious ? ROCKET.y : m.homeY, spread = curious ? 190 : 240;
            const a = Math.random() * TAU, d = curious ? rand(50, spread) : rand(0, spread);
            m.tx = cx + Math.cos(a) * d; m.ty = cy + Math.sin(a) * d;
          }
          if (targetable && dist < def.aggro && !leash) m.mode = 'chase';
          else if (!inOcean() && rocketDist < ROCKET.r + def.size + 55) { m.mode = 'attackRocket'; m.t = 0; }
          break;
        case 'chase':
          speed = def.speed; gx = p.x; gy = p.y;
          if (!targetable || dist > def.aggro * 1.8 || leash) { m.mode = 'wander'; m.tx = m.homeX; m.ty = m.homeY; }
          else if (dist < def.reach + PLAYER.radius) { m.mode = 'windup'; m.t = def.windup; }
          break;
        case 'windup':
          m.t -= dt;
          if (m.t <= 0) {
            if (targetable && dist < (def.reach + PLAYER.radius) * 1.35) { hurtPlayer(randInt(def.dmg), m); m.x += dx / (dist || 1) * 18; m.y += dy / (dist || 1) * 18; }
            m.mode = def.flee ? 'flee' : 'recover'; m.t = def.flee || def.cooldown;
          }
          break;
        case 'flee':
          m.t -= dt; speed = def.speed; gx = m.x - dx; gy = m.y - dy;
          if (m.t <= 0) { m.mode = 'recover'; m.t = def.cooldown * 0.5; }
          break;
        case 'recover':
          m.t -= dt; speed = def.speed * 0.25; gx = p.x; gy = p.y;
          if (m.t <= 0) m.mode = targetable ? 'chase' : 'wander';
          break;
        case 'attackRocket':
          if (inOcean() || rocketDist > ROCKET.r + def.size + 70) {
            m.mode = 'wander'; m.tx = m.homeX; m.ty = m.homeY;
          } else if (rocketDist > ROCKET.r + def.size + 12) {
            speed = def.speed * 0.45; gx = ROCKET.x; gy = ROCKET.y;
          } else {
            rocketThreat = true;
          }
          break;
      }
      if (speed) {
        const vx = gx - m.x, vy = gy - m.y, d = Math.hypot(vx, vy);
        if (d > 1) {
          const step = Math.min(d, speed * dt);
          m.x += vx / d * step; m.y += vy / d * step;
          m.facing = angleTo(vx, vy);
          if (Math.abs(vx) > d * .2) m.dirX = Math.sign(vx);
        }
        collide(m, def.size * 0.8);
      }
    }
    // One point every 12.5 seconds while a creature is at the hull: much slower
    // than oxygen loss or monster hits to player health. Persist in whole points.
    if (rocketThreat && state.progress.rocketHealth > 0) {
      state.progress.rocketHealth = Math.max(0, state.progress.rocketHealth - dt * 0.08);
      if (savedRocketHealth - state.progress.rocketHealth >= 1 || state.progress.rocketHealth === 0) {
        savedRocketHealth = state.progress.rocketHealth;
        save();
      }
    }
  }

  // E / interact: pick up the current part. Returns 'enter' when at the hatch.
  function interact() {
    const p = player();
    const part = levelPart();
    if (part && !p.carrying && Math.hypot(part.x - p.x, part.y - p.y) < 70) {
      p.carrying = part.id; emit('pickup', part.id); return 'pickup';
    }
    if (nearHatch()) return 'enter';
    emit('denied');
    return null;
  }
  const nearHatch = () => Math.hypot(player().x - ROCKET.x, player().y - ROCKET.y) < ROCKET.hatch;
  const nearPart = () => { const part = levelPart(); return part && !player().carrying && Math.hypot(part.x - player().x, part.y - player().y) < 70; };

  let exploreT = 0;
  function update(dt, input) {
    state.time += dt;
    if (inOcean()) {
      updatePlayer(dt, input);
      exploreT -= dt;
      if (exploreT <= 0) { exploreT = 0.25; if (markExplored(player().x, player().y, 320)) save(); }
    }
    updateMonsters(dt);
    for (const f of floaters) { f.t += dt; f.y -= dt * 34; }
    while (floaters.length && floaters[0].t > 1) floaters.shift();
  }

  // ---------- rendering ----------
  function render(ctx, cam, { showPlayer = true, vignette = true, showRocket = true } = {}) {
    const { w, h, scale } = cam;
    const sx = x => (x - cam.x) * scale + w / 2, sy = y => (y - cam.y) * scale + h / 2;
    const visible = (x, y, pad) => Math.abs(x - cam.x) * scale < w / 2 + pad * scale && Math.abs(y - cam.y) * scale < h / 2 + pad * scale;
    const t = state.time;

    // The level's authored scene, sliding gently with the camera.
    const reach = WORLD.w / 2;
    drawArtwork(ctx, level.id, w, h, t, { x: Math.max(-1, Math.min(1, (cam.x - ROCKET.x) / reach)), y: Math.max(-1, Math.min(1, (cam.y - ROCKET.y) / reach)) });
    ctx.fillStyle = '#081d2e'; ctx.globalAlpha = .12; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;

    // Drifting particles give a sense of motion.
    ctx.fillStyle = '#c8fff033';
    const cell = 90, x0 = Math.floor((cam.x - w / 2 / scale) / cell), y0 = Math.floor((cam.y - h / 2 / scale) / cell);
    for (let j = y0; j <= y0 + h / scale / cell + 1; j++) for (let i = x0; i <= x0 + w / scale / cell + 1; i++) {
      const hsh = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, fr = hsh - Math.floor(hsh);
      const px = i * cell + fr * cell + Math.sin(t * .3 + fr * 9) * 8, py = j * cell + ((fr * 7) % 1) * cell + Math.cos(t * .25 + fr * 5) * 8;
      ctx.fillRect(sx(px), sy(py), 2 * scale, 2 * scale);
    }

    // Kelp
    ctx.lineCap = 'round';
    for (const k of kelp) {
      if (!visible(k.x, k.y, 80)) continue;
      ctx.strokeStyle = '#3aa38c88'; ctx.lineWidth = 4 * scale;
      ctx.beginPath(); ctx.moveTo(sx(k.x), sy(k.y));
      ctx.quadraticCurveTo(sx(k.x + Math.sin(t + k.phase) * 10), sy(k.y - k.h * .5), sx(k.x + Math.sin(t * 1.2 + k.phase) * 16), sy(k.y - k.h));
      ctx.stroke();
    }

    // Rocks
    for (const k of rocks) {
      if (!visible(k.x, k.y, k.r)) continue;
      if (drawImage(ctx, 'rock', sx(k.x), sy(k.y), k.r * 2 * scale)) continue;
      ctx.fillStyle = k.tint > .66 ? '#2a7a78' : '#195d73';
      ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.r * scale, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff10'; ctx.beginPath(); ctx.arc(sx(k.x - k.r * .25), sy(k.y - k.r * .25), k.r * .55 * scale, 0, TAU); ctx.fill();
    }

    // Rocket and hatch ring
    const rx = sx(ROCKET.x), ry = sy(ROCKET.y);
    if (showRocket && !drawImage(ctx, 'rocket', rx, ry, ROCKET.r * 4.2 * scale)) {
      ctx.fillStyle = '#d3dfd3'; ctx.beginPath(); ctx.ellipse(rx, ry, ROCKET.r * .7 * scale, ROCKET.r * scale, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d07d69';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(rx + s * ROCKET.r * .6 * scale, ry + ROCKET.r * .4 * scale); ctx.lineTo(rx + s * ROCKET.r * 1.05 * scale, ry + ROCKET.r * 1.05 * scale); ctx.lineTo(rx + s * ROCKET.r * .3 * scale, ry + ROCKET.r * .85 * scale); ctx.fill(); }
      ctx.fillStyle = '#46d5de'; ctx.beginPath(); ctx.arc(rx, ry - ROCKET.r * .35 * scale, ROCKET.r * .22 * scale, 0, TAU); ctx.fill();
    }
    if (showPlayer) {
      ctx.strokeStyle = nearHatch() ? '#7df2d1' : '#7df2d133'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.arc(rx, ry, ROCKET.hatch * scale, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }

    // Current part
    const part = levelPart();
    if (part && player().carrying !== part.id && visible(part.x, part.y, 60)) {
      const bob = Math.sin(t * 2) * 4;
      if (!drawImage(ctx, 'part', sx(part.x), sy(part.y + bob), 40 * scale, t)) {
        const glow = ctx.createRadialGradient(sx(part.x), sy(part.y), 0, sx(part.x), sy(part.y), 60 * scale);
        glow.addColorStop(0, part.color + 'aa'); glow.addColorStop(1, part.color + '00');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx(part.x), sy(part.y), 60 * scale, 0, TAU); ctx.fill();
        diamond(ctx, sx(part.x), sy(part.y + bob), 16 * scale, part.color, t);
      }
    }

    // Gems
    for (const g of gems) {
      if (g.taken || !visible(g.x, g.y, 20)) continue;
      if (!drawImage(ctx, g.type, sx(g.x), sy(g.y), 20 * scale)) diamond(ctx, sx(g.x), sy(g.y + Math.sin(t * 3 + g.x) * 2), 7 * scale, GEMS[g.type].color, 0);
    }

    // Monsters
    for (const m of monsters) {
      if (m.mode === 'gone' || !visible(m.x, m.y, m.def.size + 30)) continue;
      const mx = sx(m.x), my = sy(m.y), size = m.def.size * scale;
      if (m.mode === 'windup') {   // telegraph the strike
        ctx.strokeStyle = `rgba(255,110,90,${0.4 + 0.5 * Math.sin(t * 30) ** 2})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(mx, my, (m.def.reach + 6) * scale, 0, TAU); ctx.stroke();
      }
      if (!drawSprite(ctx, m.type, mx, my, size * 3.2, { flip: m.dirX > 0, hurt: m.flash > 0 || m.mode === 'windup' && Math.sin(t * 30) > 0.6 })) {
        ctx.save(); ctx.translate(mx, my); ctx.rotate(m.facing * Math.PI / 180);
        ctx.fillStyle = m.flash > 0 ? '#ffffff' : m.def.color;
        ctx.beginPath(); ctx.ellipse(0, 0, size * .8, size, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#071b2b'; ctx.beginPath(); ctx.arc(-size * .3, -size * .55, size * .14, 0, TAU); ctx.arc(size * .3, -size * .55, size * .14, 0, TAU); ctx.fill();
        if (m.type === 'lantern_maw') { ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, -size * 1.5, size * .25, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      if (m.hp < m.def.hp) {
        ctx.fillStyle = '#00000088'; ctx.fillRect(mx - size, my - size - 14, size * 2, 4);
        ctx.fillStyle = '#ff8a7a'; ctx.fillRect(mx - size, my - size - 14, size * 2 * Math.max(0, m.hp / m.def.hp), 4);
      }
    }

    // Player
    if (showPlayer) {
      const p = player(), px = sx(p.x), py = sy(p.y), a = p.heading * Math.PI / 180;
      if (p.swingT > 0) {
        ctx.fillStyle = `rgba(200,255,240,${p.swingT * 2.5})`;
        ctx.beginPath(); ctx.moveTo(px, py);
        ctx.arc(px, py, PLAYER.attack.range * scale, a - Math.PI / 2 - PLAYER.attack.arc * Math.PI / 180, a - Math.PI / 2 + PLAYER.attack.arc * Math.PI / 180);
        ctx.fill();
      }
      if (!drawImage(ctx, 'player', px, py, 40 * scale, a)) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(a);
        ctx.fillStyle = p.hurtT > 0 ? '#ff9a8a' : '#e8f4ec';
        ctx.beginPath(); ctx.arc(0, 0, PLAYER.radius * scale, 0, TAU); ctx.fill();
        ctx.fillStyle = '#46d5de'; ctx.beginPath(); ctx.arc(0, -6 * scale, 7 * scale, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8f4ec'; ctx.beginPath(); ctx.moveTo(0, -26 * scale); ctx.lineTo(6 * scale, -17 * scale); ctx.lineTo(-6 * scale, -17 * scale); ctx.fill();
        ctx.restore();
      }
      if (p.carrying) {
        const cp = PARTS.find(x => x.id === p.carrying);
        diamond(ctx, px + Math.cos(t * 3) * 24 * scale, py + Math.sin(t * 3) * 24 * scale, 8 * scale, cp.color, t);
      }
    }

    // Floating numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of floaters) {
      if (!visible(f.x, f.y, 40)) continue;
      ctx.globalAlpha = Math.min(1, Math.max(0, (1 - f.t) / .4));
      ctx.font = `${f.big ? 700 : 600} ${f.big ? 22 : 16}px 'DM Mono', ui-monospace, monospace`;
      ctx.lineWidth = 3; ctx.strokeStyle = '#04121d'; ctx.strokeText(f.text, sx(f.x), sy(f.y));
      ctx.fillStyle = f.color; ctx.fillText(f.text, sx(f.x), sy(f.y));
    }
    ctx.globalAlpha = 1;

    // Darkness closes in with depth.
    if (vignette) {
      const p = player(), base = LEVELS.indexOf(level) * .25;
      const depth = Math.min(1, base + Math.max(0, (Math.hypot(p.x - ROCKET.x, p.y - ROCKET.y) - 700) / 1300) * .5);
      const g = ctx.createRadialGradient(sx(p.x), sy(p.y), (420 - depth * 220) * scale, sx(p.x), sy(p.y), Math.max(w, h) * .75);
      g.addColorStop(0, 'rgba(2,10,20,0)'); g.addColorStop(1, `rgba(2,10,20,${0.35 + depth * 0.55})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }

  function diamond(ctx, x, y, s, color, spin) {
    const k = Math.abs(Math.cos(spin)) * .5 + .5;
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x, y - s * 1.4); ctx.lineTo(x + s * k, y); ctx.lineTo(x, y + s * 1.4); ctx.lineTo(x - s * k, y); ctx.closePath(); ctx.fill();
  }

  // While the player shelters, a few of this level's creatures come to look in the window.
  function gatherAtWindow() {
    const near = monsters.filter(m => m.mode === 'wander')
      .sort((a, b) => Math.hypot(a.x - ROCKET.x, a.y - ROCKET.y) - Math.hypot(b.x - ROCKET.x, b.y - ROCKET.y)).slice(0, 3);
    near.forEach((m, i) => {
      const side = i % 2 ? 1 : -1;
      m.x = ROCKET.x + side * rand(260, 420); m.y = ROCKET.y + rand(-200, 160);
      m.tx = ROCKET.x + side * rand(110, 220); m.ty = ROCKET.y + rand(-160, 120);
    });
  }

  return { update, render, gatherAtWindow, aim, attack, interact, nearHatch, nearPart, loadLevel, get level() { return level; }, monsters, gems, rocks };
}

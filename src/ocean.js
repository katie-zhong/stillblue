// Top-down ocean: simulation and rendering. Emits events for sound and HUD reactions.
import { WORLD, ROCKET, PLAYER, MONSTERS, GEMS, PARTS, LEVELS, rng, pointAround } from './data.js';
import { state, save, markExplored, currentLevel, levelPart, levelProgress } from './state.js';
import { artifactPosition, pickupArtifact } from './artifacts.js';
import { drawImage, drawSprite } from './sprites.js';
import { drawArtwork } from './artwork.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = ([a, b]) => Math.round(rand(a, b));
const angleTo = (dx, dy) => Math.atan2(dx, -dy) * 180 / Math.PI;        // 0 = north, clockwise
const angleDiff = (a, b) => ((a - b + 540) % 360) - 180;
const SEE_RANGE = 380;
const lerp = (a, b, k) => a + (b - a) * k;

export function createOcean(emit) {
  // Each level builds its own seabed: rocks, kelp, gems and creatures.
  const rocks = [], kelp = [], gems = [], monsters = [], hazards = [];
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
        monsters.push({ type, def: mdef, x: p.x, y: p.y, homeX: p.x, homeY: p.y, hp: mdef.hp, mode: 'wander', t: 0, tx: p.x, ty: p.y, flash: 0, hurtT: 0, facing: 0, faceLeft: false, lift: 0, aim: 0, side: r() < .5 ? 1 : -1, seed: r() * 10, wasClose: false });
      }
    }
    hazards.length = 0;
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
    const max = state.progress.carriedPart ? PLAYER.carrySpeed : PLAYER.maxSpeed, sp = Math.hypot(p.vx, p.vy);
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
    if (before > 0 && p.o2 === 0) emit('o2-empty');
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
    if (p.hp <= 0 || p.attackCd > 0 || !inOcean()) return;
    if (towardX !== undefined) aim(towardX, towardY);
    p.attackCd = PLAYER.attack.cooldown; p.swingT = 0.18;
    emit('swing');
    let hit = false;
    for (const m of monsters) {
      if (m.mode === 'gone') continue;
      const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
      if (m.lift > .35 || d > PLAYER.attack.range + m.def.size) continue;   // airborne creatures can't be hit
      if (Math.abs(angleDiff(angleTo(dx, dy), p.heading)) > PLAYER.attack.arc) continue;
      const crit = Math.random() < PLAYER.attack.crit;
      const dmg = Math.round(randInt(PLAYER.attack.dmg) * (crit ? 1.8 : 1));
      m.hp -= dmg; m.flash = 0.15; m.hurtT = 0.3; hit = true;
      emit('monster-hurt', m.type);
      if (m.mode !== 'act') { m.x += dx / (d || 1) * 30; m.y += dy / (d || 1) * 30; }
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
    // Defeated creatures sometimes leave a gem from this level.
    if (Math.random() < 0.6) {
      gems.push({ id: `drop-${Date.now()}`, type: level.gem, x: m.x, y: m.y, dropped: true });
    }
    save();
  }

  // ---------- creature attacks ----------
  // Hazards are things an attack leaves in the water: rings (shockwaves / landing splashes),
  // bolts (projectiles) and beams. Each hurts the player at most once.
  const hazard = h => hazards.push({ t: 0, hit: false, ...h });
  const bolt = (m, a, speed, r, dmg, color) => hazard({ kind: 'bolt', x: m.x, y: m.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, dmg, color, dur: 2.2 });
  const sfx = m => emit('monster-attack', m.type);
  const aimAt = (m, p) => { m.aim = Math.atan2(p.y - m.y, p.x - m.x); };

  // Per-style behaviour. begin() picks the move and returns its windup; windup() runs each
  // frame of the tell (k: 0..1); fire() starts the attack and returns how long it acts;
  // act() runs while it acts; end() may return the next mode ('flee' or 'recover').
  const ATTACKS = {
    bounce: {   // Buttonback: hop up and land on the spot the player was standing
      begin(m, p) { m.aimX = p.x; m.aimY = p.y; return m.def.windup; },
      windup(m, p, k) { if (k < .7) { m.aimX = p.x; m.aimY = p.y; } },
      fire(m) { m.fromX = m.x; m.fromY = m.y; return .6; },
      act(m, p, k) { m.x = lerp(m.fromX, m.aimX, k); m.y = lerp(m.fromY, m.aimY, k); m.lift = Math.sin(Math.PI * k); },
      end(m) { m.lift = 0; sfx(m); hazard({ kind: 'ring', x: m.x, y: m.y, r0: 12, r1: m.def.splash, band: 999, dur: .22, dmg: m.def.dmg, color: '#9ff3e0' }); },
    },
    nip: {      // Shellskip: two quick pinches, then scuttle away
      begin(m) { m.n = 2; return m.def.windup; },
      fire() { return .34; },
      act(m, p, k, dist) {
        if ((m.n === 2) || (m.n === 1 && k >= .5)) {
          m.n--; sfx(m);
          const d = dist || 1; m.x += (p.x - m.x) / d * 10; m.y += (p.y - m.y) / d * 10;
          if (dist < (m.def.range + PLAYER.radius) * 1.5) hurtPlayer(randInt(m.def.dmg), m);
        }
      },
      end() { return 'flee'; },
    },
    shatter: {  // Glasswalker: shockwave slam up close, fan of glass shards at range
      begin(m, p, dist) { m.move = dist < 120 ? 'slam' : 'shards'; aimAt(m, p); return m.move === 'slam' ? .7 : .5; },
      windup(m, p, k) { if (k < .8) aimAt(m, p); },
      fire(m) {
        sfx(m);
        if (m.move === 'slam') hazard({ kind: 'ring', x: m.x, y: m.y, r0: 20, r1: 175, band: 36, dur: .5, dmg: m.def.dmg, color: '#d9fbff' });
        else for (const off of [-.3, 0, .3]) bolt(m, m.aim + off, 340, 9, m.def.projectileDmg, '#d9fbff');
        return .25;
      },
    },
    chorus: {   // Choir Eel: hold still and sing a beam down a line
      begin(m, p) { aimAt(m, p); return m.def.windup; },
      windup(m, p, k) { if (k < .65) aimAt(m, p); },
      fire(m) { sfx(m); hazard({ kind: 'beam', x: m.x, y: m.y, a: m.aim, len: 460, w: 30, dur: .35, dmg: m.def.dmg, color: '#ffe08a' }); return .35; },
    },
    lunge: {    // Lantern Maw: glow, then a long straight lunge with a heavy bite
      begin(m, p) { aimAt(m, p); return m.def.windup; },
      windup(m, p, k) { if (k < .7) aimAt(m, p); },
      fire(m) { sfx(m); m.bit = false; return .42; },
      act(m, p, k, dist, dt) {
        m.x += Math.cos(m.aim) * 680 * dt; m.y += Math.sin(m.aim) * 680 * dt;
        collide(m, m.def.size * .8);
        if (!m.bit && Math.hypot(p.x - m.x, p.y - m.y) < m.def.size + PLAYER.radius + 8) { m.bit = true; hurtPlayer(randInt(m.def.dmg), m); }
      },
    },
    echo: {     // The Listener: two rings of echoes, or draw the player in for a close pulse
      begin(m, p, dist) {
        m.move = m.last === 'burst' || (dist < 170 && m.last !== 'pull') ? 'pull' : 'burst';
        m.last = m.move;
        return m.move === 'burst' ? 1.0 : .6;
      },
      fire(m, p) {
        sfx(m); aimAt(m, p);
        if (m.move === 'burst') { for (let i = 0; i < 12; i++) bolt(m, m.aim + i * TAU / 12, 170, 11, m.def.projectileDmg, '#b9a6ff'); return .45; }
        return 1.2;
      },
      act(m, p, k, dist, dt) {
        if (m.move !== 'pull' || dist < m.def.size + 30) return;
        p.vx -= (p.x - m.x) / dist * 820 * dt; p.vy -= (p.y - m.y) / dist * 820 * dt;
      },
      end(m) {
        if (m.move === 'burst') for (let i = 0; i < 12; i++) bolt(m, m.aim + (i + .5) * TAU / 12, 150, 11, m.def.projectileDmg, '#b9a6ff');
        else { sfx(m); hazard({ kind: 'ring', x: m.x, y: m.y, r0: 20, r1: 150, band: 46, dur: .4, dmg: m.def.dmg, color: '#b9a6ff' }); }
      },
    },
  };

  function updateHazards(dt) {
    const p = player(), live = inOcean() && p.hp > 0;
    for (const h of hazards) {
      h.t += dt;
      const k = Math.min(1, h.t / h.dur);
      if (h.kind === 'bolt') {
        h.x += h.vx * dt; h.y += h.vy * dt;
        if (rocks.some(r => Math.hypot(h.x - r.x, h.y - r.y) < r.r)) h.t = h.dur;
        if (live && !h.hit && Math.hypot(p.x - h.x, p.y - h.y) < h.r + PLAYER.radius) { h.hit = true; h.t = h.dur; hurtPlayer(randInt(h.dmg), h); }
      } else if (h.kind === 'ring') {
        h.r = lerp(h.r0, h.r1, k);
        const d = Math.hypot(p.x - h.x, p.y - h.y);
        if (live && !h.hit && d < h.r + PLAYER.radius && d > h.r - h.band) { h.hit = true; hurtPlayer(randInt(h.dmg), h); }
      } else if (h.kind === 'beam') {
        const ux = Math.cos(h.a), uy = Math.sin(h.a), rx = p.x - h.x, ry = p.y - h.y, along = rx * ux + ry * uy;
        if (live && !h.hit && along > 0 && along < h.len && Math.abs(rx * uy - ry * ux) < h.w / 2 + PLAYER.radius) { h.hit = true; hurtPlayer(randInt(h.dmg), h); }
      }
    }
    for (let i = hazards.length - 1; i >= 0; i--) if (hazards[i].t >= hazards[i].dur) hazards.splice(i, 1);
  }

  function updateMonsters(dt) {
    const p = player(), targetable = inOcean() && p.hp > 0;
    rocketThreat = false;
    for (const m of monsters) {
      const def = m.def, A = ATTACKS[def.style];
      m.flash = Math.max(0, m.flash - dt); m.hurtT = Math.max(0, m.hurtT - dt);
      if (m.mode === 'gone') {
        m.t -= dt;
        if (m.t <= 0) Object.assign(m, { mode: 'wander', hp: def.hp, x: m.homeX, y: m.homeY, tx: m.homeX, ty: m.homeY, lift: 0 });
        continue;
      }
      const dx = p.x - m.x, dy = p.y - m.y, dist = Math.hypot(dx, dy);
      const rocketDist = Math.hypot(ROCKET.x - m.x, ROCKET.y - m.y);
      // Attacks aimed at the player end when they reach the rocket interior.
      if (!inOcean() && (m.mode === 'windup' || m.mode === 'act')) {
        m.mode = 'wander';
        m.lift = 0;
      }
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
        case 'recover': {
          const chasing = m.mode === 'chase';
          speed = def.speed * (chasing ? 1 : .35); gx = p.x; gy = p.y;
          const nx = dx / dist, ny = dy / dist;
          if (def.keep) {         // ranged creatures hold a distance and circle
            const k = dist > def.keep + 40 ? 1 : dist < def.keep - 40 ? -1 : 0;
            gx = m.x + nx * k * 100 - ny * m.side * 70; gy = m.y + ny * k * 100 + nx * m.side * 70;
          } else if (def.style === 'nip') {   // skittering zig-zag approach
            const w = Math.sin(state.time * 8 + m.seed) * 90;
            gx -= ny * w; gy += nx * w;
          }
          if (!chasing) { m.t -= dt; if (m.t <= 0) m.mode = targetable ? 'chase' : 'wander'; break; }
          if (!targetable || dist > def.aggro * 1.8 || leash) { m.mode = 'wander'; m.tx = m.homeX; m.ty = m.homeY; }
          else if (dist < def.range + PLAYER.radius) { m.mode = 'windup'; m.t = m.wind = A.begin(m, p, dist); }
          break;
        }
        case 'windup':
          m.t -= dt;
          A.windup?.(m, p, 1 - m.t / m.wind);
          m.faceLeft = dx < 0;
          if (m.t <= 0) { m.mode = 'act'; m.t = m.act = A.fire(m, p, dist); }
          break;
        case 'act':
          m.t -= dt;
          A.act?.(m, p, Math.min(1, 1 - m.t / m.act), dist, dt);
          if (m.t <= 0) {
            const next = A.end?.(m, p, dist);
            m.mode = next === 'flee' ? 'flee' : 'recover'; m.t = next === 'flee' ? def.flee : def.cooldown;
            collide(m, def.size * .8);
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
          if (Math.abs(vx) > d * .2) m.faceLeft = vx < 0;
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
    if (p.hp <= 0 || !inOcean()) return null;
    const part = pickupArtifact();
    if (part) { emit('pickup', part.id); return 'pickup'; }
    if (nearHatch()) return 'enter';
    emit('denied');
    return null;
  }
  const nearHatch = () => Math.hypot(player().x - ROCKET.x, player().y - ROCKET.y) < ROCKET.hatch;
  const nearPart = () => { const part = levelPart(); if (!part || state.progress.carriedPart) return false; const pos = artifactPosition(part); return Math.hypot(pos.x - player().x, pos.y - player().y) < 70; };

  let exploreT = 0;
  function update(dt, input) {
    state.time += dt;
    if (inOcean() && player().hp > 0) {
      updatePlayer(dt, input);
      exploreT -= dt;
      if (exploreT <= 0) { exploreT = 0.25; if (markExplored(player().x, player().y, 320)) save(); }
    }
    updateMonsters(dt);
    updateHazards(dt);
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
    const partPos = part && artifactPosition(part);
    if (part && !state.progress.carriedPart && visible(partPos.x, partPos.y, 60)) {
      const bob = Math.sin(t * 2) * 4;
      const glow = ctx.createRadialGradient(sx(partPos.x), sy(partPos.y), 0, sx(partPos.x), sy(partPos.y), 60 * scale);
      glow.addColorStop(0, part.color + 'aa'); glow.addColorStop(1, part.color + '00');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx(partPos.x), sy(partPos.y), 60 * scale, 0, TAU); ctx.fill();
      if (!drawSprite(ctx, part.id, sx(partPos.x), sy(partPos.y + bob), 70 * scale))
        diamond(ctx, sx(partPos.x), sy(partPos.y + bob), 16 * scale, part.color, t);
    }

    // Gems
    for (const g of gems) {
      if (g.taken || !visible(g.x, g.y, 20)) continue;
      if (!drawImage(ctx, g.type, sx(g.x), sy(g.y), 20 * scale)) diamond(ctx, sx(g.x), sy(g.y + Math.sin(t * 3 + g.x) * 2), 7 * scale, GEMS[g.type].color, 0);
    }

    // Attack tells and hazards (under the creatures)
    for (const m of monsters) {
      if (m.mode !== 'windup' || !visible(m.x, m.y, 500)) continue;
      const k = 1 - m.t / m.wind, pulse = 0.35 + 0.5 * Math.sin(t * 30) ** 2, mx = sx(m.x), my = sy(m.y);
      ctx.strokeStyle = `rgba(255,110,90,${pulse})`; ctx.fillStyle = `rgba(255,110,90,${0.12 + k * 0.18})`; ctx.lineWidth = 3;
      switch (m.def.style) {
        case 'bounce':      // landing spot
          ctx.beginPath(); ctx.arc(sx(m.aimX), sy(m.aimY), m.def.splash * scale * (0.4 + 0.6 * k), 0, TAU); ctx.fill(); ctx.stroke(); break;
        case 'chorus': case 'lunge': {   // line it will travel
          const len = (m.def.style === 'chorus' ? 460 : 300) * scale, w = (m.def.style === 'chorus' ? 30 : m.def.size * 1.4) * scale;
          ctx.save(); ctx.translate(mx, my); ctx.rotate(m.aim);
          ctx.fillRect(0, -w / 2 * k, len, w * k); ctx.setLineDash([10, 8]); ctx.strokeRect(0, -w / 2, len, w); ctx.setLineDash([]);
          ctx.restore(); break;
        }
        case 'shatter':
          if (m.move === 'slam') { ctx.beginPath(); ctx.arc(mx, my, 175 * scale * k, 0, TAU); ctx.stroke(); }
          else for (const off of [-.3, 0, .3]) { ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(m.aim + off) * 120 * scale, my + Math.sin(m.aim + off) * 120 * scale); ctx.stroke(); }
          break;
        case 'echo':
          ctx.beginPath(); ctx.arc(mx, my, (m.def.size + (m.move === 'pull' ? 150 : 60) * (1 - k)) * scale, 0, TAU); ctx.stroke(); break;
        default:
          ctx.beginPath(); ctx.arc(mx, my, (m.def.range + 10) * scale, 0, TAU); ctx.stroke();
      }
    }
    for (const h of hazards) {
      const k = Math.min(1, h.t / h.dur), hx = sx(h.x), hy = sy(h.y);
      ctx.globalAlpha = 1 - k * .7; ctx.strokeStyle = ctx.fillStyle = h.color;
      if (h.kind === 'bolt') { ctx.beginPath(); ctx.arc(hx, hy, h.r * scale, 0, TAU); ctx.fill(); ctx.globalAlpha *= .3; ctx.beginPath(); ctx.arc(hx - h.vx * .04 * scale, hy - h.vy * .04 * scale, h.r * .8 * scale, 0, TAU); ctx.fill(); }
      else if (h.kind === 'ring') {
        if (h.band > h.r1) { ctx.globalAlpha = .35 * (1 - k); ctx.beginPath(); ctx.arc(hx, hy, h.r * scale, 0, TAU); ctx.fill(); ctx.globalAlpha = 1 - k; }
        ctx.lineWidth = Math.min(h.band, 30) * scale * (1 - k * .6); ctx.beginPath(); ctx.arc(hx, hy, h.r * scale, 0, TAU); ctx.stroke();
      } else if (h.kind === 'beam') {
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(h.a);
        ctx.fillRect(0, -h.w / 2 * scale * (1 - k * .5), h.len * scale, h.w * scale * (1 - k * .5));
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, -h.w / 6 * scale, h.len * scale, h.w / 3 * scale); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    // Monsters
    for (const m of monsters) {
      if (m.mode === 'gone' || !visible(m.x, m.y, m.def.size * 2 + 30)) continue;
      const size = m.def.size * scale, lift = m.lift || 0;
      let mx = sx(m.x), my = sy(m.y);
      if (m.mode === 'windup') mx += Math.sin(t * 55) * 2.5 * scale * (1 - m.t / m.wind);   // tremble before striking
      const bob = Math.sin(t * 2.4 + m.seed) * 3 * scale;
      // Shadow on the sea floor (stays put while the creature is in the air)
      ctx.fillStyle = 'rgba(2,10,20,.35)'; ctx.beginPath(); ctx.ellipse(mx, my + size * .9, size * (1 - lift * .4), size * .32 * (1 - lift * .4), 0, 0, TAU); ctx.fill();
      const drawY = my - lift * 70 * scale + bob, drawSize = size * 2.7 * (1 + lift * .3);
      if (m.def.style === 'lunge' && m.mode === 'windup') {    // lantern swells before the lunge
        const k = 1 - m.t / m.wind, g = ctx.createRadialGradient(mx, drawY, 0, mx, drawY, size * 2.2);
        g.addColorStop(0, `rgba(140,240,255,${.45 * k})`); g.addColorStop(1, 'rgba(140,240,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, drawY, size * 2.2, 0, TAU); ctx.fill();
      }
      const key = m.hurtT > 0 ? `${m.type}_hurt` : m.type;
      if (!drawSprite(ctx, key, mx, drawY, drawSize, { flip: m.faceLeft })) {
        ctx.save(); ctx.translate(mx, drawY);
        ctx.fillStyle = m.flash > 0 ? '#ffffff' : m.def.color;
        ctx.beginPath(); ctx.ellipse(0, 0, size * .8, size, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#071b2b'; ctx.beginPath(); ctx.arc(-size * .3, -size * .35, size * .14, 0, TAU); ctx.arc(size * .3, -size * .35, size * .14, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (m.hp < m.def.hp) {
        const top = drawY - drawSize / 2 - 10;
        ctx.fillStyle = '#00000088'; ctx.fillRect(mx - size, top, size * 2, 4);
        ctx.fillStyle = '#ff8a7a'; ctx.fillRect(mx - size, top, size * 2 * Math.max(0, m.hp / m.def.hp), 4);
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
      const flip = p.heading > 180, bob = Math.sin(t * 2.2) * 2 * scale;
      if (!drawSprite(ctx, p.hurtT > 0 ? 'player_hurt' : 'player', px, py + bob, 58 * scale, { flip })) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(a);
        ctx.fillStyle = p.hurtT > 0 ? '#ff9a8a' : '#e8f4ec';
        ctx.beginPath(); ctx.arc(0, 0, PLAYER.radius * scale, 0, TAU); ctx.fill();
        ctx.fillStyle = '#46d5de'; ctx.beginPath(); ctx.arc(0, -6 * scale, 7 * scale, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8f4ec'; ctx.beginPath(); ctx.moveTo(0, -26 * scale); ctx.lineTo(6 * scale, -17 * scale); ctx.lineTo(-6 * scale, -17 * scale); ctx.fill();
        ctx.restore();
      }
      if (state.progress.carriedPart) {
        const cp = PARTS.find(x => x.id === state.progress.carriedPart);
        const x = px + Math.cos(t * 3) * 30 * scale, y = py + Math.sin(t * 3) * 30 * scale;
        if (!drawSprite(ctx, cp.id, x, y, 34 * scale)) diamond(ctx, x, y, 8 * scale, cp.color, t);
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

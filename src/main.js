import './style.css';
import { ROCKET, PLAYER, PARTS, MONSTERS, GEMS } from './data.js';
import { state, save, resetProgress, currentLevel } from './state.js';
import { dropCarriedArtifact, installCarriedArtifact } from './artifacts.js';
import { createOcean } from './ocean.js';
import { createHud } from './hud.js';
import { createRocket } from './rocket.js';
import * as audio from './audio.js';
import { createStory } from './story.js';
import { createTutorial } from './tutorial.js';
import { createCoach } from './coach.js';

const $ = s => document.querySelector(s);
const canvas = $('#world'), ctx = canvas.getContext('2d');
const toggle = $('#view-toggle'), interactBtn = $('#interact'), attackBtn = $('#attack');
const keys = new Set();
let pointerAim = null;
const attackingPointers = new Set();
let blackoutPending = false;

function clearAttackInput() {
  attackingPointers.clear();
  keys.delete(' ');
  keys.delete('j');
}

const ocean = createOcean(handle);
const hud = createHud({ onMapToggle: open => { state.mapOpen = open; if (open) clearAttackInput(); audio.play('focus', { volume: .4 }); } });
const rocket = createRocket({ ocean, emit: handle });
const story = createStory();
const tutorial = createTutorial({
  onStart: () => { clearAttackInput(); keys.clear(); rocket.view.locked = true; },
  onEnd: () => { rocket.view.locked = false; },
  onStep: view => rocket.turnTo(view),
});
const coach = createCoach({ state, ocean, onClear: () => audio.play('confirm', { volume: .5 }) });
const maybeTour = () => {
  if (tutorial.seen() || state.view !== 'rocket' || rocket.debriefOpen) return;
  rocket.turnTo('dashboard'); setTimeout(() => state.view === 'rocket' && !story.open && tutorial.start(), 700);
};

// Game events -> sound and feedback.
function handle(type, data) {
  coach.event(type);
  switch (type) {
    case 'swing': audio.play('swing', { volume: .5 }); break;
    case 'hit': audio.play('hit', { volume: .6 }); break;
    case 'monster-attack': audio.creature(data, 'attack'); break;
    case 'monster-hurt': audio.creature(data, 'hurt'); break;
    case 'hurt': audio.play('hurt', { volume: .7, throttle: .25 }); document.body.classList.remove('hurt'); void document.body.offsetWidth; document.body.classList.add('hurt'); break;
    case 'defeat': audio.play('wounded', { volume: .5 }); break;
    case 'creature': audio.play(data, { volume: .45, throttle: 4 }); break;
    case 'sighted': audio.play('photo', { volume: .6 }); if (data === 'listener') audio.play('boss', { volume: .55 }); hud.flash(`<span class="snap">▣</span> ${MONSTERS[data].name}`); break;
    case 'gem': audio.play('confirm', { volume: .35, throttle: .1 }); break;
    case 'pickup': audio.play('pickup'); audio.radio('artifact', { throttle: 30, force: true }); hud.flash(`<span style="color:${PARTS.find(p => p.id === data).color}">◆</span> ${ROCKET_SVG}`); break;
    case 'denied': audio.play('denied', { volume: .4, throttle: .3 }); break;
    case 'o2': audio.play(`o2_${data}`, { volume: .8 }); setTimeout(() => audio.radio(`oxygen_${data}`, { force: true }), 700); break;
    case 'o2-empty': audio.play('alert', { volume: .6 }); hud.lost('O₂', 'Oxygen lost'); break;
    case 'refill': audio.play('airlock', { volume: .6 }); audio.refillHiss(data); break;
    case 'installed': audio.play('lock'); setTimeout(() => audio.play('repaired'), 450); hud.flash('✦'); break;
    case 'blackout': blackout(); break;
    case 'go-outside': setView('ocean'); break;
    case 'debrief-closed': audio.play('confirm', { volume: .4 }); break;
    case 'reset': resetProgress(); tutorial.reset(); coach.reset(); location.reload(); break;
  }
}

function setView(view) {
  if (view === state.view) return;
  clearAttackInput();
  state.view = view;
  const inside = view === 'rocket';
  $('#tip').classList.remove('show');
  document.body.dataset.view = view;
  syncToggle();
  if (inside) {
    // Bringing the level's part home clears the level: install it and show the debrief.
    const level = currentLevel();
    let cleared = null;
    if (installCarriedArtifact()) {
      cleared = level;
      handle('installed');
      ocean.loadLevel(currentLevel());   // the window now looks out on the next level
    }
    coach.event('home'); coach.pause();
    rocket.enter({ cleared }); audio.setLoop('rocket');
    maybeTour();
  } else {
    tutorial.end();
    if (ocean.level !== currentLevel()) ocean.loadLevel(currentLevel());
    rocket.leave(); audio.setLoop('ocean'); audio.play('splash', { volume: .5 });
    const p = state.player; p.x = ROCKET.x; p.y = ROCKET.y + ROCKET.hatch - 30; p.vx = p.vy = 0; p.heading = 180;
    setTimeout(() => state.view === 'ocean' && coach.resume(), 900);
  }
}

function syncToggle() {
  const inside = state.view === 'rocket';
  toggle.textContent = inside ? '↗' : '⌂';
  toggle.setAttribute('aria-label', inside ? 'Go outside' : 'Return to the submersible');
  toggle.title = toggle.getAttribute('aria-label');
}

// A blackout drops whatever part you carried where you fell; it waits there to be recovered.
function blackout() {
  if (blackoutPending) return;
  blackoutPending = true;
  clearAttackInput();
  keys.clear();
  const p = state.player;
  state.progress.blackouts += 1;
  if (!dropCarriedArtifact()) save();
  const suffocated = p.o2 <= 0;
  p.hp = 0; p.vx = p.vy = 0;
  audio.play('blackout');
  hud.lost(suffocated ? 'O₂' : '♥', suffocated ? 'Oxygen lost' : 'Vitals lost');
  document.body.classList.add('blackout');
  setTimeout(() => {
    p.hp = 35; document.body.classList.remove('blackout'); setView('rocket'); blackoutPending = false;
    hud.clearLost(); setTimeout(() => audio.radio('retry', { force: true }), 900);
  }, 2400);
}

// The submersible can be reached from anywhere in a level; it resets oxygen.
function tryEnter() {
  if (blackoutPending || tutorial.open) return;
  if (state.view !== 'ocean') { if (!rocket.debriefOpen) setView('ocean'); return; }
  setView('rocket');
}

function interact() {
  if (blackoutPending || tutorial.open) return;
  if (state.view === 'rocket') { if (rocket.debriefOpen) document.querySelector('#debrief-close').click(); else setView('ocean'); return; }
  const result = ocean.interact();
  if (result === 'enter') setView('rocket');
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (story.open) return story.key(e);
  if (tutorial.open) return tutorial.key(e);
  if (blackoutPending) return;
  audio.unlock();
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'j') {
    if (k === ' ') e.preventDefault();
    if (state.view !== 'ocean' || state.mapOpen) return;
    if (e.repeat) return;
    keys.add(k);
    ocean.attack();
    return;
  }
  keys.add(k);
  if (e.repeat) return;
  if (state.view === 'rocket' && !rocket.debriefOpen) {
    if (k === 'a' || k === 'arrowleft') return rocket.step(-1);
    if (k === 'd' || k === 'arrowright') return rocket.step(1);
  }
  if (k === 'm') { state.mapOpen = !state.mapOpen; if (state.mapOpen) clearAttackInput(); }
  else if (k === 'escape') state.mapOpen = false;
  else if (k === 'e' || k === 'enter') interact();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); clearAttackInput(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); clearAttackInput(); } });
addEventListener('pointerdown', e => { if (e.target.closest?.('#story, #tour')) return; if (e.pointerType === 'touch') pointerAim = null; audio.unlock(); });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => attackingPointers.delete(e.pointerId));
function aimAtPointer() {
  if (!pointerAim || state.view !== 'ocean') return;
  const cam = camera();
  ocean.aim((pointerAim.x - cam.w / 2) / cam.scale + cam.x, (pointerAim.y - cam.h / 2) / cam.scale + cam.y);
}
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  pointerAim = { x: e.clientX, y: e.clientY };
  aimAtPointer();
});
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || state.view !== 'ocean' || state.mapOpen) return;
  attackingPointers.add(e.pointerId);
  canvas.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'touch') pointerAim = { x: e.clientX, y: e.clientY };
  const cam = camera();
  ocean.attack((e.clientX - cam.w / 2) / cam.scale + cam.x, (e.clientY - cam.h / 2) / cam.scale + cam.y);
});
toggle.addEventListener('click', tryEnter);
interactBtn.addEventListener('click', interact);
attackBtn.addEventListener('pointerdown', e => {
  if (e.button !== 0 || state.view !== 'ocean' || state.mapOpen) return;
  attackingPointers.add(e.pointerId);
  attackBtn.setPointerCapture(e.pointerId);
  ocean.attack();
});
for (const control of [canvas, attackBtn]) control.addEventListener('lostpointercapture', e => attackingPointers.delete(e.pointerId));
// Retain keyboard activation of the button without doubling pointer attacks.
attackBtn.addEventListener('click', e => { if (e.detail === 0 && !state.mapOpen) ocean.attack(); });

// Hover tooltips for anything with data-tip.
const tip = $('#tip');
addEventListener('pointermove', e => {
  const el = e.target.closest?.('[data-tip]');
  tip.classList.toggle('show', !!el);
  if (!el) return;
  tip.textContent = el.dataset.tip;
  tip.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)}px, ${e.clientY + 16}px)`;
});

// ---------- soundscape: zone ambience, music, radio cues, swim strokes ----------
const zoneRadio = new Set(['shallows']);
let introPlayed = false, lastZone = null, lastRocketHealth = state.progress.rocketHealth;
function updateSoundscape(dt) {
  if (!audio.isUnlocked() || story.open) return;
  if (!introPlayed) { introPlayed = true; audio.radio('intro'); }
  const p = state.player, rh = state.progress.rocketHealth;
  if (rh < lastRocketHealth - 0.5) {
    lastRocketHealth = rh;
    audio.play(state.view === 'rocket' ? 'creak' : 'impact', { volume: .5, throttle: 6 });
    audio.radio('base_damage', { throttle: 120 });
    if (rh < ROCKET.maxIntegrity * .25) audio.play('alert', { volume: .45, throttle: 20 });
  } else if (rh > lastRocketHealth) lastRocketHealth = rh;
  if (state.view !== 'ocean' || p.hp <= 0) return;
  audio.swim(dt, Math.hypot(p.vx, p.vy));
  const zone = zoneAt(p.x, p.y).id;
  if (zone === lastZone) return;
  lastZone = zone;
  audio.setLoop(zone);
  audio.setMusic(zone === 'shallows' ? null : 'depths');
  if (!zoneRadio.has(zone)) { zoneRadio.add(zone); audio.radio(zone, { force: true }); }
}

// ---------- loop ----------
const camera = () => ({ x: state.player.x, y: state.player.y, w: innerWidth, h: innerHeight, scale: Math.min(1.1, Math.max(.7, Math.min(innerWidth, innerHeight) / 760)) });

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const input = { x: 0, y: 0 };
  if (state.view === 'ocean' && !state.mapOpen) {
    if (keys.has('w') || keys.has('arrowup')) input.y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) input.y += 1;
    if (keys.has('a') || keys.has('arrowleft')) input.x -= 1;
    if (keys.has('d') || keys.has('arrowright')) input.x += 1;
  }
  ocean.update(dt, input);
  if (state.view === 'ocean') coach.update(dt);
  aimAtPointer();
  if (state.view === 'ocean' && !state.mapOpen && (attackingPointers.size || keys.has(' ') || keys.has('j'))) ocean.attack();
  if (state.view === 'ocean') ocean.render(ctx, camera());
  else rocket.update(dt);
  hud.update(dt, rocket.view);
  interactBtn.classList.toggle('ready', state.view === 'ocean' && (ocean.nearPart() || ocean.nearHatch()));
  toggle.classList.toggle('ready', state.view === 'rocket' ? !rocket.debriefOpen : ocean.nearHatch() || !!state.progress.carriedPart || state.player.o2 < 25);
}

// The game opens aboard the submersible.
document.body.dataset.view = 'rocket';
syncToggle();
rocket.enter();
audio.setLoop('rocket');
story.start(maybeTour);
requestAnimationFrame(frame);

// Handy for debugging in the console.
window.stillblue = { state, ocean, PLAYER, GEMS };

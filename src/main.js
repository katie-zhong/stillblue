import './style.css';
import { ROCKET, PLAYER, PARTS, MONSTERS, GEMS } from './data.js';
import { state, save, resetProgress, currentLevel, levelPart } from './state.js';
import { createOcean } from './ocean.js';
import { createHud } from './hud.js';
import { createRocket } from './rocket.js';
import * as audio from './audio.js';

const $ = s => document.querySelector(s);
const canvas = $('#world'), ctx = canvas.getContext('2d');
const toggle = $('#view-toggle'), interactBtn = $('#interact'), attackBtn = $('#attack');
const story = $('#story'), storyTitle = $('#story-title'), storyCopy = $('#story-copy');
const storyContinue = $('#story-continue'), storySkip = $('#story-skip');
const storyBeats = [
  ['The water is listening.', 'An old signal pulled your ship off course. The ocean took the rest.'],
  ['Home is holding.', 'Your rocket is shelter, workshop, and the only way back into the sky. Something tapped against its hull in the dark.'],
  ['Bring the pieces home.', 'Luminous fragments lie scattered across the reef. Recover them, return to the beacon, and wake the ship systems one by one.'],
  ['Then came the reply.', 'The receiver caught a second signal. It carries your ship’s own identification—from somewhere below.']
];
let storyIndex = 0;
const showStoryBeat = index => {
  storyIndex = index;
  storyTitle.textContent = storyBeats[index][0];
  storyCopy.textContent = storyBeats[index][1];
  story.classList.toggle('story--last', index === storyBeats.length - 1);
  story.querySelectorAll('.story__progress i').forEach((dot, i) => dot.classList.toggle('active', i === index));
  story.classList.remove('story--changing');
  void story.offsetWidth;
  story.classList.add('story--changing');
  if (index === 1) audio.play('hullKnocks', { volume: .75 });
};
const closeStory = () => {
  audio.setLoop(state.view === 'rocket' ? 'rocket' : 'ocean');
  story.classList.add('story--leaving');
  try { sessionStorage.setItem('stillblue-intro-seen', '1'); } catch {}
  setTimeout(() => { story.hidden = true; }, 850);
};
const advanceStory = () => {
  audio.unlock();
  audio.setLoop('story');
  if (storyIndex < storyBeats.length - 1) showStoryBeat(storyIndex + 1);
  else closeStory();
};
storyContinue.addEventListener('click', advanceStory);
storySkip.addEventListener('click', () => { audio.unlock(); closeStory(); });
try {
  if (!sessionStorage.getItem('stillblue-intro-seen')) {
    story.hidden = false;
    showStoryBeat(0);
  }
} catch { story.hidden = false; showStoryBeat(0); }
const keys = new Set();
let pointerAim = null;
const attackingPointers = new Set();

function clearAttackInput() {
  attackingPointers.clear();
  keys.delete(' ');
  keys.delete('j');
}

const ocean = createOcean(handle);
const hud = createHud({ onMapToggle: open => { state.mapOpen = open; if (open) clearAttackInput(); audio.play('focus', { volume: .4 }); } });
const rocket = createRocket({ ocean, emit: handle });

// Game events -> sound and feedback.
function handle(type, data) {
  switch (type) {
    case 'swing': audio.play('swing', { volume: .5 }); break;
    case 'hit': audio.play('hit', { volume: .6 }); break;
    case 'hurt': audio.play('hurt', { volume: .7, throttle: .25 }); document.body.classList.remove('hurt'); void document.body.offsetWidth; document.body.classList.add('hurt'); break;
    case 'defeat': audio.play('wounded', { volume: .5 }); break;
    case 'creature': audio.play(data, { volume: .45, throttle: 4 }); break;
    case 'sighted': audio.play('photo', { volume: .6 }); hud.flash(`<span class="snap">▣</span> ${MONSTERS[data].name}`); break;
    case 'gem': audio.play('confirm', { volume: .35, throttle: .1 }); break;
    case 'pickup': audio.play('pickup'); hud.flash(`<span style="color:${PARTS.find(p => p.id === data).color}">◆</span> ⌂`); break;
    case 'denied': audio.play('denied', { volume: .4, throttle: .3 }); break;
    case 'o2': audio.play(`o2_${data}`, { volume: .8 }); break;
    case 'refill': audio.play('airlock', { volume: .6 }); audio.refillHiss(data); break;
    case 'installed': audio.play('lock'); setTimeout(() => audio.play('repaired'), 450); hud.flash('✦'); break;
    case 'blackout': blackout(); break;
    case 'go-outside': setView('ocean'); break;
    case 'debrief-closed': audio.play('confirm', { volume: .4 }); break;
    case 'reset': resetProgress(); location.reload(); break;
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
    const level = currentLevel(), part = levelPart();
    let cleared = null;
    if (part && state.player.carrying === part.id) {
      state.progress.installed.push(part.id);
      state.player.carrying = null; save();
      cleared = level;
      handle('installed');
      ocean.loadLevel(currentLevel());   // the window now looks out on the next level
    }
    rocket.enter({ cleared }); audio.setLoop('rocket');
  } else {
    if (ocean.level !== currentLevel()) ocean.loadLevel(currentLevel());
    rocket.leave(); audio.setLoop('ocean'); audio.play('splash', { volume: .5 });
    const p = state.player; p.x = ROCKET.x; p.y = ROCKET.y + ROCKET.hatch - 30; p.vx = p.vy = 0; p.heading = 180;
  }
}

function syncToggle() {
  const inside = state.view === 'rocket';
  toggle.textContent = inside ? '↗' : '⌂';
  toggle.setAttribute('aria-label', inside ? 'Go outside' : 'Return to the submersible');
  toggle.title = toggle.getAttribute('aria-label');
}

function blackout() {
  clearAttackInput();
  const p = state.player;
  state.progress.blackouts += 1; save();
  p.carrying = null; p.hp = 35;
  audio.play('blackout');
  document.body.classList.add('blackout');
  setTimeout(() => { document.body.classList.remove('blackout'); setView('rocket'); }, 900);
}

// The submersible can be reached from anywhere in a level; it resets oxygen.
function tryEnter() {
  if (state.view !== 'ocean') { if (!rocket.debriefOpen) setView('ocean'); return; }
  setView('rocket');
}

function interact() {
  if (state.view === 'rocket') { if (rocket.debriefOpen) document.querySelector('#debrief-close').click(); else setView('ocean'); return; }
  const result = ocean.interact();
  if (result === 'enter') setView('rocket');
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (!story.hidden) {
    if (e.key === 'Escape') storySkip.click();
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advanceStory(); }
    return;
  }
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
addEventListener('pointerdown', e => { if (e.target.closest?.('#story')) return; if (e.pointerType === 'touch') pointerAim = null; audio.unlock(); });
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
  aimAtPointer();
  if (state.view === 'ocean' && !state.mapOpen && (attackingPointers.size || keys.has(' ') || keys.has('j'))) ocean.attack();
  if (state.view === 'ocean') ocean.render(ctx, camera());
  else rocket.update(dt);
  hud.update(dt, rocket.view);
  interactBtn.classList.toggle('ready', state.view === 'ocean' && (ocean.nearPart() || ocean.nearHatch()));
  toggle.classList.toggle('ready', state.view === 'rocket' ? !rocket.debriefOpen : ocean.nearHatch() || !!state.player.carrying || state.player.o2 < 25);
}

// The game opens aboard the submersible.
document.body.dataset.view = 'rocket';
syncToggle();
rocket.enter();
audio.setLoop('rocket');
requestAnimationFrame(frame);

// Handy for debugging in the console.
window.stillblue = { state, ocean, PLAYER, GEMS };

// First-open intro: a few slow shots built from the Figma scene layers in artwork.js.
import { sceneSpecs } from './artwork.js';
import * as audio from './audio.js';

// focus: point in the 1280×720 scene the camera drifts toward; zoom: [start, end].
const SHOTS = [
  { image: '/art/stillblue-logo.png', line: '<span class="story__logo-name">Stillblue</span>' },
  { scene: 'shallows', focus: [640, 300], zoom: [1, 1.1], line: 'An old signal pulled your ship off course. You crashed into the sea.' },
  { scene: 'shallows', focus: [838, 347], zoom: [1.5, 1.75], line: 'Its parts are scattered across the seabed. Bring them back to the ship. <span class="glyphs"><i>◆</i> → <i>⌂</i></span>' },
  { scene: 'deep', focus: [747, 286], zoom: [1.3, 1.6], line: 'Go too deep and something finds you. At night, it knocks on the hull.', sound: 'hullKnocks' },
  { scene: 'wreckage', focus: [640, 300], zoom: [1.3, 1.55], line: 'Far below, a signal is calling out with your ship’s ID.' },
];

const pct = (v, of) => `${(v / of) * 100}%`;

function buildShot(shot) {
  const frame = document.createElement('div');
  frame.className = 'story__frame';
  if (shot.image) {
    const logo = document.createElement('img');
    logo.src = shot.image;
    logo.alt = '';
    logo.className = 'story__logo';
    frame.append(logo);
    return frame;
  }
  const scene = document.createElement('div');
  scene.className = 'story__scene';
  scene.style.background = sceneSpecs[shot.scene].fallback;
  scene.style.transformOrigin = `${pct(shot.focus[0], 1280)} ${pct(shot.focus[1], 720)}`;
  scene.style.setProperty('--z0', shot.zoom[0]);
  scene.style.setProperty('--z1', shot.zoom[1]);
  for (const [file, x, y, w, h, motion] of sceneSpecs[shot.scene].layers) {
    const img = document.createElement('img');
    img.src = `/art/levels/${file}`;
    img.alt = '';
    img.className = `layer ${motion}`;
    Object.assign(img.style, { left: pct(x, 1280), top: pct(y, 720), width: pct(w, 1280), height: pct(h, 720), animationDelay: `${-(x % 7)}s` });
    scene.append(img);
  }
  frame.append(scene);
  return frame;
}

export function createStory() {
  const root = document.querySelector('#story');
  const stage = root.querySelector('.story__stage');
  const line = root.querySelector('.story__line');
  const dots = root.querySelector('.dots');
  const next = root.querySelector('[data-act="next"]');
  dots.innerHTML = SHOTS.map(() => '<i></i>').join('');
  let index = -1, done = null;

  function show(i) {
    index = i;
    const shot = SHOTS[i];
    const frame = buildShot(shot);
    stage.append(frame);
    // Old shots fade out underneath the new one.
    for (const old of [...stage.children].slice(0, -1)) { old.classList.add('out'); setTimeout(() => old.remove(), 1400); }
    line.classList.remove('in'); void line.offsetWidth;
    line.innerHTML = shot.line;
    line.classList.add('in');
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    next.textContent = i === SHOTS.length - 1 ? '↘' : '›';
    if (shot.sound) audio.play(shot.sound, { volume: .75 });
  }

  function close() {
    if (root.hidden || root.classList.contains('leaving')) return;
    audio.setLoop(document.body.dataset.view === 'rocket' ? 'rocket' : 'ocean');
    root.classList.add('leaving');
    try { sessionStorage.setItem('stillblue-intro-seen', '1'); } catch {}
    setTimeout(() => { root.hidden = true; root.classList.remove('leaving'); stage.replaceChildren(); done?.(); }, 900);
  }

  function advance() {
    audio.unlock(); audio.setLoop('story');
    if (index < SHOTS.length - 1) show(index + 1); else close();
  }

  next.addEventListener('click', e => { e.stopPropagation(); advance(); });
  root.querySelector('[data-act="skip"]').addEventListener('click', e => { e.stopPropagation(); audio.unlock(); close(); });
  stage.addEventListener('click', advance);

  return {
    get open() { return !root.hidden; },
    start(onDone) {
      done = onDone;
      let seen = false;
      try { seen = !!sessionStorage.getItem('stillblue-intro-seen'); } catch {}
      if (seen) return onDone?.();
      root.hidden = false;
      show(0);
    },
    key(e) {
      if (e.key === 'Escape') close();
      else if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); advance(); }
    },
  };
}

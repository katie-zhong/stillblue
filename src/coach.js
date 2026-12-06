// Dive coach: an interactive first-dive tutorial. Each step clears when the player
// actually does it; › moves on early, » skips the rest. Progress survives trips inside.
const KEY = 'stillblue-coach';

const cap = (k, extra = '') => `<kbd data-k="${k}" ${extra}>${k === ' ' ? 'space' : k.toUpperCase()}</kbd>`;
const STEPS = [
  {
    id: 'swim', label: 'Swim',
    visual: `<div class="keys">${cap('w', 'class="up"')}${cap('a')}${cap('s')}${cap('d')}</div>`,
    goal: 600, // pixels swum
  },
  {
    id: 'strike', label: 'Aim and strike',
    visual: `<div class="mouse"><i></i></div><span class="or">/</span>${cap(' ')}`,
    goal: 3,   // swings
  },
  { id: 'air', label: 'Air runs out', visual: '<b class="glyph">O₂</b>', target: '#o2', goal: 5 /* seconds */ },
  { id: 'find', label: 'Find it', visual: '<b class="glyph diamond">◆</b>', target: '#compass', goal: 1 },
  { id: 'grab', label: 'Grab it', visual: `${cap('e')}<span class="or">/</span><b class="glyph">◎</b>`, target: '#interact', goal: 1 },
  { id: 'home', label: 'Bring it home', visual: '<b class="glyph">◆ → ⌂</b>', target: '#view-toggle', goal: 1 },
];

export function createCoach({ state, ocean, onClear, onDone } = {}) {
  const root = document.querySelector('#coach');
  const card = root.querySelector('.coach__card');
  const visual = root.querySelector('.coach__visual');
  const label = root.querySelector('.coach__label');
  const meter = root.querySelector('.coach__meter i');
  const ping = root.querySelector('.coach__ping');
  const dots = root.querySelector('.dots');
  dots.innerHTML = STEPS.map(() => '<i></i>').join('');

  let index = load(), progress = 0, last = null, clearing = false;

  function load() {
    try { const v = localStorage.getItem(KEY); return v === 'done' ? STEPS.length : Math.max(0, STEPS.findIndex(s => s.id === v)); } catch { return 0; }
  }
  function store(v) { try { localStorage.setItem(KEY, v); } catch {} }

  const done = () => index >= STEPS.length;
  const step = () => STEPS[index];

  function show() {
    if (done()) return;
    const s = step();
    progress = 0; clearing = false;
    visual.innerHTML = s.visual;
    label.textContent = s.label;
    meter.style.transform = 'scaleX(0)';
    card.classList.remove('cleared', 'in'); void card.offsetWidth; card.classList.add('in');
    [...dots.children].forEach((d, k) => { d.classList.toggle('on', k === index); d.classList.toggle('past', k < index); });
    ping.hidden = !s.target;
    store(s.id);
  }

  function advance() {
    index += 1;
    if (done()) { store('done'); hide(); onDone?.(); return; }
    show();
  }

  // A cleared step pops a check, then slides to the next one.
  function clear() {
    if (clearing) return;
    clearing = true;
    meter.style.transform = 'scaleX(1)';
    card.classList.add('cleared');
    onClear?.();
    setTimeout(advance, 750);
  }

  function add(amount) {
    if (clearing || done()) return;
    progress = Math.min(step().goal, progress + amount);
    meter.style.transform = `scaleX(${progress / step().goal})`;
    if (progress >= step().goal) clear();
  }

  function hide() { root.hidden = true; ping.hidden = true; }

  // Key caps light up while held.
  const ARROWS = { ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd' };
  const light = (e, on) => {
    if (root.hidden) return;
    const k = ARROWS[e.key] || e.key.toLowerCase();
    for (const el of visual.querySelectorAll('kbd')) if (el.dataset.k === k) el.classList.toggle('on', on);
  };
  addEventListener('keydown', e => light(e, true));
  addEventListener('keyup', e => light(e, false));

  root.querySelector('[data-act="next"]').addEventListener('click', () => { if (!clearing) clear(); });
  root.querySelector('[data-act="skip"]').addEventListener('click', () => { index = STEPS.length; store('done'); hide(); onDone?.(); });

  function placePing() {
    const s = step();
    if (!s?.target) return;
    const el = document.querySelector(s.target);
    if (!el || !el.offsetParent) { ping.hidden = true; return; }
    ping.hidden = false;
    const r = el.getBoundingClientRect(), pad = 8;
    Object.assign(ping.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
  }

  return {
    get active() { return !done(); },
    // Called when the player heads outside.
    resume() {
      if (done()) return;
      // Already carrying the part: skip straight to bringing it home.
      if (state.progress.carriedPart && index < 5) index = 5;
      root.hidden = false;
      last = null;
      show();
    },
    pause() { hide(); },
    event(type) {
      if (root.hidden || done()) return;
      const id = step().id;
      if (type === 'swing' && id === 'strike') add(1);
      if (type === 'pickup' && (id === 'find' || id === 'grab')) { index = 4; clear(); }
      if (type === 'home' && id === 'home') clear();
    },
    update(dt) {
      if (root.hidden || done()) return;
      const p = state.player, id = step().id;
      if (id === 'swim') {
        if (last) add(Math.hypot(p.x - last.x, p.y - last.y));
        last = { x: p.x, y: p.y };
      } else if (id === 'air') add(dt);
      else if (id === 'find' && ocean.nearPart()) clear();
      placePing();
    },
    reset() { try { localStorage.removeItem(KEY); } catch {} },
  };
}

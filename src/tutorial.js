// First-visit guide: spotlights the submersible dashboard, then the hatch, once.
const KEY = 'stillblue-tour-seen';

const STEPS = [
  { target: '#dash-level', icon: '●○○', text: 'Levels. Bring each part home to clear one.' },
  { target: '.screen__bars', icon: '◎', text: 'Air and health. Both refill in here.' },
  { target: '#dash-task', icon: '↑', text: 'This level’s part, and which way.' },
  { target: '#go-out', icon: '↗', text: 'Head out. Come back any time for air.', view: 'central' },
];

export function createTutorial({ onStart, onEnd, onStep } = {}) {
  const root = document.querySelector('#tour');
  const hole = root.querySelector('.tour__hole');
  const tip = root.querySelector('.tour__tip');
  const icon = root.querySelector('.tour__icon');
  const text = root.querySelector('.tour__text');
  const dots = root.querySelector('.dots');
  const next = root.querySelector('[data-act="next"]');
  dots.innerHTML = STEPS.map(() => '<i></i>').join('');
  let index = -1, raf = 0;

  const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };

  function place() {
    raf = requestAnimationFrame(place);
    const el = document.querySelector(STEPS[index].target);
    if (!el) return;
    const r = el.getBoundingClientRect(), pad = 12;
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 18;
    const below = r.bottom + pad + gap + th < innerHeight - 8;
    const x = Math.max(12, Math.min(innerWidth - tw - 12, r.left + r.width / 2 - tw / 2));
    const y = below ? r.bottom + pad + gap : r.top - pad - gap - th;
    tip.style.transform = `translate(${x}px, ${y}px)`;
    tip.classList.toggle('above', !below);
    tip.style.setProperty('--caret', `${Math.max(18, Math.min(tw - 18, r.left + r.width / 2 - x))}px`);
  }

  function show(i) {
    index = i;
    const step = STEPS[i];
    onStep?.(step.view || 'dashboard');
    icon.textContent = step.icon;
    text.textContent = step.text;
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    next.textContent = i === STEPS.length - 1 ? '✓' : '›';
    tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in');
  }

  function end() {
    if (root.hidden) return;
    cancelAnimationFrame(raf);
    root.hidden = true;
    try { localStorage.setItem(KEY, '1'); } catch {}
    onEnd?.();
  }

  const advance = () => (index < STEPS.length - 1 ? show(index + 1) : end());
  next.addEventListener('click', advance);
  root.querySelector('[data-act="skip"]').addEventListener('click', end);

  return {
    get open() { return !root.hidden; },
    seen,
    start() {
      if (!root.hidden) return;
      root.hidden = false;
      onStart?.();
      show(0);
      place();
    },
    end,
    key(e) {
      if (e.key === 'Escape') end();
      else if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); advance(); }
    },
    reset() { try { localStorage.removeItem(KEY); } catch {} },
  };
}

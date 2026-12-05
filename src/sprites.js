// Placeholder art. To use real visuals, add an image URL to SPRITE_URLS under the
// same key (e.g. put files in /public/sprites and use '/sprites/buttonback.png').
// A loaded image replaces the placeholder automatically; it is drawn centred and
// scaled to `size` (the entity's diameter in world units) and rotated by `angle`.
export const SPRITE_URLS = {
  player: null, rocket: null, rock: null, part: null,
  seaglass: null, pearl: null, emberstone: null,
  buttonback: null, shellskip: null, glasswalker: null, choir_eel: null, lantern_maw: null,
};

const images = {};
for (const [key, url] of Object.entries(SPRITE_URLS)) {
  if (!url) continue;
  const img = new Image(); img.src = url; images[key] = img;
}
const ready = key => images[key]?.complete && images[key].naturalWidth > 0;

// Returns true if real art was drawn, so callers can skip placeholder details.
export function drawImage(ctx, key, x, y, size, angle = 0) {
  if (!ready(key)) return false;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.drawImage(images[key], -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

// Portrait for UI (photo wall, cabinet). Fills a small canvas.
export function drawPortrait(canvas, key, color, shape = 'creature') {
  const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  c.clearRect(0, 0, w, h);
  if (ready(key)) { c.drawImage(images[key], 0, 0, w, h); return; }
  const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * .6);
  g.addColorStop(0, '#1d5f6a'); g.addColorStop(1, '#071b2b');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = color;
  if (shape === 'gem') {
    c.beginPath(); c.moveTo(w / 2, h * .18); c.lineTo(w * .78, h / 2); c.lineTo(w / 2, h * .82); c.lineTo(w * .22, h / 2); c.closePath(); c.fill();
    c.fillStyle = '#ffffff66'; c.beginPath(); c.moveTo(w / 2, h * .18); c.lineTo(w * .6, h / 2); c.lineTo(w / 2, h * .5); c.closePath(); c.fill();
    return;
  }
  c.beginPath(); c.ellipse(w / 2, h * .56, w * .3, h * .22, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#071b2b'; c.beginPath(); c.arc(w * .62, h * .5, w * .05, 0, Math.PI * 2); c.fill();
}

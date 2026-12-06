// Placeholder art. To use real visuals, add an image URL to SPRITE_URLS under the
// same key (e.g. put files in /public/sprites and use '/sprites/buttonback.png').
// A loaded image replaces the placeholder automatically; it is drawn centred and
// scaled to `size` (the entity's diameter in world units) and rotated by `angle`.
export const SPRITE_URLS = {
  player: null, rocket: null, rock: null, part: null,
  seaglass: null, pearl: null, emberstone: null,
};
// Divernaut (FINAL GRAPHICS / Main character): front view, normal and taking-damage poses.
for (const v of ['player', 'player_hurt']) SPRITE_URLS[v] = `${import.meta.env.BASE_URL}sprites/${v}.png`;
// Creature art from the FINAL GRAPHICS page: a normal and a taking-damage (`_hurt`) pose each.
const MONSTER_ART = ['buttonback', 'shellskip', 'glasswalker', 'choir_eel', 'lantern_maw', 'listener'];
for (const k of MONSTER_ART) for (const v of [k, `${k}_hurt`]) SPRITE_URLS[v] = `${import.meta.env.BASE_URL}sprites/monsters/${v}.png`;
for (const id of ['power_seed', 'scanning_lens', 'thermal_heart']) SPRITE_URLS[id] = `${import.meta.env.BASE_URL}sprites/artifacts/${id}.svg`;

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

// Upright sprite that keeps its aspect ratio: the longer side is `size`.
// Used for front-view creature art, which is mirrored instead of rotated.
export function drawSprite(ctx, key, x, y, size, { flip = false, alpha = 1 } = {}) {
  if (!ready(key)) return false;
  const img = images[key], k = size / Math.max(img.naturalWidth, img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); ctx.globalAlpha = alpha;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}

// Portrait for UI (photo wall, cabinet). Fills a small canvas.
export function drawPortrait(canvas, key, color, shape = 'creature', hidden = false) {
  const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  c.clearRect(0, 0, w, h);
  if (ready(key)) {
    const img = images[key], k = Math.min(w / img.naturalWidth, h / img.naturalHeight) * .9;
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    if (hidden) { c.filter = 'brightness(0)'; c.globalAlpha = .45; }    // unseen: silhouette only
    c.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    c.filter = 'none'; c.globalAlpha = 1;
    return;
  }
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

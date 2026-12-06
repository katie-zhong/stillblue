// Sprite art. Creatures use the normal / taking-damage sticker pairs from Figma
// (public/art/creatures). Keys without a URL fall back to placeholder shapes.
const creature = id => ({ normal: `/art/creatures/${id}-normal.svg`, hurt: `/art/creatures/${id}-hurt.svg` });
export const SPRITE_URLS = {
  player: null, rocket: '/art/rocket.svg', rock: null, part: null,
  seaglass: null, pearl: null, emberstone: null,
  buttonback: creature('buttonback'), shellskip: creature('shellskip'),
  glasswalker: creature('glasswalker'), choir_eel: creature('choir_eel'),
  lantern_maw: creature('lantern_maw'), listener: creature('listener'),
};

const images = {};
const loadImage = src => { const img = new Image(); img.src = src; return img; };
for (const [key, url] of Object.entries(SPRITE_URLS)) {
  if (!url) continue;
  images[key] = typeof url === 'string' ? { normal: loadImage(url) } : { normal: loadImage(url.normal), hurt: loadImage(url.hurt) };
}
const ready = img => img?.complete && img.naturalWidth > 0;

export const spriteUrl = (key, variant = 'normal') => {
  const url = SPRITE_URLS[key];
  return typeof url === 'string' ? url : url?.[variant] || null;
};

// Returns true if real art was drawn, so callers can skip placeholder details.
export function drawImage(ctx, key, x, y, size, angle = 0) {
  const img = images[key]?.normal;
  if (!ready(img)) return false;
  // `size` is the longer side; the image keeps its own proportions.
  const k = img.naturalWidth / img.naturalHeight, w = k < 1 ? size * k : size, h = k < 1 ? size : size / k;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}

// Upright creature sticker, mirrored to face its direction of travel.
export function drawSprite(ctx, key, x, y, size, { flip = false, hurt = false } = {}) {
  const set = images[key], img = hurt && ready(set?.hurt) ? set.hurt : set?.normal;
  if (!ready(img)) return false;
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

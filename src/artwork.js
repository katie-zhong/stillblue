// Level backgrounds: vector layers exported from the FINAL GRAPHICS page in Figma,
// without the painted rocket (the game draws its own). [file, x, y, w, h, motion]
export const sceneSpecs = {
  shallows: {
    fallback: '#0d4f5c',
    layers: [
      ['shallows-seabed.svg', 0, 0, 1280, 720, 'base'],
      ['shallows-reef.svg', 0, 0, 1280, 659, 'far'],
      ['shallows-coral.svg', 20, 23, 1157, 471, 'mid'],
      ['shallows-light.svg', 0, 0, 1280, 720, 'light'],
    ],
  },
  wreckage: {
    fallback: '#1f3b3a',
    layers: [
      ['wreck-seabed.svg', 0, 0, 1280, 720, 'base'],
      ['wreck-hull.svg', 99.7, 0, 662, 521, 'far'],
      ['wreck-ribs.svg', 164, 36.8, 386, 335, 'mid'],
      ['wreck-debris.svg', 114.5, 76.5, 956, 390, 'mid'],
      ['wreck-light.svg', 0, 0, 1280, 720, 'light'],
    ],
  },
  deep: {
    fallback: '#06172d',
    layers: [
      ['deep-terraces.svg', 0, 0, 1280, 720, 'base'],
      ['deep-chasm.svg', 381, 107.5, 646, 343, 'far'],
      ['deep-boss.svg', 574, 195.2, 346, 182, 'drift'],
      ['deep-growth.svg', 157, 208, 1065, 265, 'mid'],
      ['deep-jellyfish.svg', 122, 116.9, 1107, 275, 'bob'],
      ['deep-light.svg', 0, 0, 1280, 720, 'light'],
    ],
  },
};

const images = new Map();
for (const scene of Object.values(sceneSpecs)) for (const [file] of scene.layers) {
  if (images.has(file)) continue;
  const image = new Image();
  image.src = `/art/levels/${file}`;
  images.set(file, image);
}

let activeZone = null;
let previousZone = null;
let transitionStarted = 0;

// The scene is drawn larger than the screen and slides with the camera, so the
// seabed drifts by as the player swims. `pan` is the camera offset in -1..1.
function drawScene(ctx, scene, width, height, time, alpha, pan) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = scene.fallback;
  ctx.fillRect(0, 0, width, height);

  const zoom = 1.45 + Math.sin(time * .05) * .03;
  const scale = Math.max(width / 1280, height / 720) * zoom;
  const spareX = 1280 * scale - width, spareY = 720 * scale - height;
  ctx.translate(-spareX / 2 - pan.x * spareX / 2, -spareY / 2 - pan.y * spareY / 2);
  ctx.scale(scale, scale);

  for (const [file, x, y, w, h, motion] of scene.layers) {
    const image = images.get(file);
    if (!image?.complete || !image.naturalWidth) continue;
    let drawX = x, drawY = y;
    ctx.save();
    if (motion === 'drift') drawX += Math.sin(time * .12) * 26;
    else if (motion === 'bob') drawY += Math.sin(time * .8) * 4;
    else if (motion === 'light') ctx.globalAlpha *= .85 + Math.sin(time * .5) * .15;
    ctx.drawImage(image, drawX, drawY, w, h);
    ctx.restore();
  }
  ctx.restore();
}

export function drawArtwork(ctx, level, width, height, time, pan = { x: 0, y: 0 }) {
  const key = sceneSpecs[level] ? level : 'shallows';
  if (key !== activeZone) {
    previousZone = activeZone;
    activeZone = key;
    transitionStarted = time;
  }
  const progress = previousZone ? Math.min(1, Math.max(0, (time - transitionStarted) / 1.2)) : 1;
  if (previousZone && progress < 1) drawScene(ctx, sceneSpecs[previousZone], width, height, time, 1 - progress, pan);
  drawScene(ctx, sceneSpecs[activeZone], width, height, time, progress, pan);
  if (progress >= 1) previousZone = null;
}

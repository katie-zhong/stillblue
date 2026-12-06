// Locally downloaded vector layers from the Stillblue Mockups v4 Figma scenes.
export const sceneSpecs = {
  shallows: {
    fallback: '#062b3a',
    layers: [
      ['shallows-base.svg', 0, 0, 1280, 720, 'base'],
      ['shallows-far-reef.svg', 0, 225, 1280, 360, 'far'],
      ['shallows-midground.svg', 0, 203, 1280, 406, 'mid'],
      ['shallows-artifact.svg', 788, 291, 101, 112, 'glow'],
      ['shallows-coral-left.svg', 170, 370, 105, 131, 'sway-left'],
      ['shallows-coral-right.svg', 1050, 423, 69, 70, 'sway-right'],
      ['shallows-frond.svg', 121, 401, 57, 91, 'sway-left'],
      ['shallows-fish.svg', 704, 120, 16, 6, 'fish'],
      ['shallows-fish.svg', 678, 145, 16, 6, 'fish'],
      ['shallows-fish.svg', 738, 156, 16, 6, 'fish'],
    ],
  },
  wreckage: {
    fallback: '#102c32',
    layers: [
      ['wreck-water.svg', 0, 0, 1280, 720, 'base'],
      ['wreck-distance.svg', 0, 255, 1280, 279, 'far'],
      ['wreck-ribs.svg', 86, 94, 1194, 423, 'mid'],
      ['wreck-seabed.svg', 0, 447, 1280, 148, 'mid'],
      ['wreck-beacon.svg', 623, 368, 145, 158, 'glow'],
      ['wreck-foreground.svg', 0, 483, 1280, 237, 'front'],
    ],
  },
  deep: {
    fallback: '#06172d',
    layers: [
      ['deep-base.svg', 0, 0, 1280, 720, 'base'],
      ['deep-arch.svg', 0, 0, 1280, 584, 'far'],
      ['deep-ledges.svg', 0, 0, 1280, 556, 'mid'],
      ['deep-boss.svg', 575, 250, 218, 136, 'glow'],
      ['deep-ledge-coral.svg', 40, 548, 318, 55, 'front'],
      ['deep-coral-tall.svg', 74, 402, 85, 147, 'sway-left'],
      ['deep-coral-mid.svg', 145, 461, 72, 103, 'sway-right'],
      ['deep-coral-low.svg', 220, 490, 57, 71, 'sway-left'],
      ['deep-coral-mid.svg', 979, 480, 72, 103, 'sway-right'],
    ],
  },
};

const images = new Map();
for (const scene of Object.values(sceneSpecs)) for (const [file] of scene.layers) {
  if (images.has(file)) continue;
  const image = new Image();
  image.src = `/art/${file}`;
  images.set(file, image);
}

let activeZone = null;
let previousZone = null;
let transitionStarted = 0;

function drawScene(ctx, scene, width, height, time, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = scene.fallback;
  ctx.fillRect(0, 0, width, height);

  const zoom = 1.035 + ((time % 12) / 12) * 0.135;
  const scale = Math.max(width / 1280, height / 720) * zoom;
  const drift = (time % 12) / 12;
  ctx.translate((width - 1280 * scale) / 2 + drift * 28 * scale, (height - 720 * scale) / 2 - drift * 14 * scale);
  ctx.scale(scale, scale);

  for (const [file, x, y, w, h, motion] of scene.layers) {
    const image = images.get(file);
    if (!image?.complete || !image.naturalWidth) continue;
    let drawX = x;
    ctx.save();
    if (motion === 'sway-left' || motion === 'sway-right') {
      const phase = time * 2 * Math.PI / 12 + x * .01;
      ctx.translate(x + w / 2, y + h);
      ctx.rotate(Math.sin(phase) * .035);
      ctx.translate(-x - w / 2, -y - h);
    } else if (motion === 'fish') {
      drawX += Math.sin(time * .45 + y) * 5;
    }
    ctx.drawImage(image, drawX, y, w, h);
    ctx.restore();
  }
  ctx.restore();
}

export function drawArtwork(ctx, zone, width, height, time) {
  const zoneKey = sceneSpecs[zone] ? zone : 'shallows';
  if (zoneKey !== activeZone) {
    previousZone = activeZone;
    activeZone = zoneKey;
    transitionStarted = time;
  }
  const progress = previousZone ? Math.min(1, Math.max(0, (time - transitionStarted) / 1.2)) : 1;
  if (previousZone && progress < 1) drawScene(ctx, sceneSpecs[previousZone], width, height, time, 1 - progress);
  drawScene(ctx, sceneSpecs[activeZone], width, height, time, progress);
  if (progress >= 1) previousZone = null;
}

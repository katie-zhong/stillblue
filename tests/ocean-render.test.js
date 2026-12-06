import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const data = await import('../src/data.js');
const stateModule = await import('../src/state.js');
const artifacts = await import('../src/artifacts.js');

async function loadOcean(imagesAvailable) {
  class Image {
    set src(url) {
      this.url = url;
      this.complete = true;
      const exists = fs.existsSync(new URL(`../public${url}`, import.meta.url));
      this.naturalWidth = imagesAvailable && exists ? 64 : 0;
      this.naturalHeight = this.naturalWidth;
    }
  }
  const context = vm.createContext({ Image, Math, console });
  const read = name => fs.readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
  const source = name => new vm.SourceTextModule(read(name), {
    context,
    initializeImportMeta(meta) { meta.env = { BASE_URL: '/' }; },
  });
  const sprites = source('sprites.js');
  const artwork = source('artwork.js');
  const ocean = source('ocean.js');
  const synthetic = values => new vm.SyntheticModule(Object.keys(values), function () {
    for (const [name, value] of Object.entries(values)) this.setExport(name, value);
  }, { context });
  await ocean.link(specifier => ({
    './data.js': () => synthetic(data),
    './state.js': () => synthetic(stateModule),
    './artifacts.js': () => synthetic(artifacts),
    './sprites.js': () => sprites,
    './artwork.js': () => artwork,
  })[specifier]());
  await ocean.evaluate();
  return ocean.namespace.createOcean(() => {});
}

function canvas() {
  const calls = { images: [], fills: [] };
  const ctx = new Proxy({
    drawImage(image) { calls.images.push(image.url); },
    fill() { calls.fills.push(this.fillStyle); },
    createRadialGradient() { return { addColorStop() {} }; },
  }, { get(target, key) { return key in target ? target[key] : () => {}; } });
  return { ctx, calls };
}

for (const imagesAvailable of [true, false]) {
  test(`visible monster and player render with ${imagesAvailable ? 'loaded art' : 'missing art'}`, async () => {
    const ocean = await loadOcean(imagesAvailable);
    const player = stateModule.state.player;
    for (const monster of ocean.monsters) monster.mode = 'gone';
    const monster = ocean.monsters[0];
    Object.assign(monster, { mode: 'wander', x: player.x + 80, y: player.y });
    const { ctx, calls } = canvas();
    ocean.render(ctx, { x: player.x, y: player.y, w: 800, h: 600, scale: 1 });
    if (imagesAvailable) assert.ok(calls.images.includes(`/art/creatures/${monster.type}-normal.svg`));
    else assert.ok(calls.fills.includes(monster.def.color), 'monster fallback should be drawn');
    if (imagesAvailable) assert.ok(calls.images.includes('/sprites/player.png'), 'player art should be drawn');
    else assert.ok(calls.fills.includes('#e8f4ec'), 'player placeholder should be drawn');
  });
}

test('each artifact uses its own artwork on the seabed and when carried', async () => {
  const ocean = await loadOcean(true);
  const player = stateModule.state.player;
  stateModule.state.view = 'ocean';
  stateModule.state.progress.droppedParts = {};
  for (const monster of ocean.monsters) monster.mode = 'gone';
  for (const [index, part] of data.PARTS.entries()) {
    stateModule.state.progress.installed = data.PARTS.slice(0, index).map(p => p.id);
    stateModule.state.progress.carriedPart = null;
    Object.assign(player, { x: part.x, y: part.y, hp: data.PLAYER.maxHp });
    const cam = { x: player.x, y: player.y, w: 800, h: 600, scale: 1 };
    let { ctx, calls } = canvas();
    ocean.render(ctx, cam);
    assert.ok(calls.images.includes(`/sprites/artifacts/${part.id}.svg`), `${part.id} should appear on the seabed`);
    assert.equal(ocean.interact(), 'pickup');
    assert.equal(stateModule.state.progress.carriedPart, part.id);
    ({ ctx, calls } = canvas());
    ocean.render(ctx, cam);
    assert.ok(calls.images.includes(`/sprites/artifacts/${part.id}.svg`), `${part.id} should appear while carried`);
  }
});

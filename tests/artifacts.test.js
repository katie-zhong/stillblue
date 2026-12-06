import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};
const { PARTS } = await import('../src/data.js');
const stateModule = await import('../src/state.js');
const { state, resetProgress } = stateModule;
const artifacts = await import('../src/artifacts.js');
const { pickupArtifact, dropCarriedArtifact, installCarriedArtifact, artifactPosition } = artifacts;
let reloadId = 0;
const reload = () => import(`../src/state.js?artifact-test=${++reloadId}`);

function fresh() {
  resetProgress();
  state.view = 'ocean';
  state.player.hp = 100;
}

test('pickup, drop at death position, reload, recover and install once', async () => {
  fresh();
  const first = PARTS[0];
  Object.assign(state.player, { x: first.x + 100, y: first.y });
  assert.equal(pickupArtifact(), null);
  Object.assign(state.player, { x: first.x, y: first.y });
  assert.equal(pickupArtifact().id, first.id);
  assert.equal(pickupArtifact(), null);
  assert.equal((await reload()).state.progress.carriedPart, first.id);

  Object.assign(state.player, { x: first.x + 190, y: first.y + 80 });
  assert.equal(dropCarriedArtifact(), first.id);
  assert.equal(dropCarriedArtifact(), null);
  const dropped = { x: state.player.x, y: state.player.y };
  assert.deepEqual(artifactPosition(first), dropped);
  assert.deepEqual((await reload()).state.progress.droppedParts[first.id], dropped);
  Object.assign(state.player, { x: first.x, y: first.y });
  assert.equal(pickupArtifact(), null, 'the original location should be empty');
  Object.assign(state.player, dropped);
  assert.equal(pickupArtifact().id, first.id);
  assert.equal(installCarriedArtifact(), null, 'installation requires the rocket');
  state.view = 'rocket';
  assert.equal(installCarriedArtifact(), first.id);
  assert.equal(installCarriedArtifact(), null);
  assert.deepEqual(state.progress.installed, [first.id]);
  assert.deepEqual((await reload()).state.progress.installed, [first.id]);
});

test('all three parts can be recovered and installed in order', () => {
  fresh();
  for (const part of PARTS) {
    state.view = 'ocean';
    Object.assign(state.player, { x: part.x, y: part.y });
    assert.equal(pickupArtifact().id, part.id);
    state.view = 'rocket';
    assert.equal(installCarriedArtifact(), part.id);
  }
  assert.deepEqual(state.progress.installed, PARTS.map(part => part.id));
  state.view = 'ocean';
  assert.equal(pickupArtifact(), null);
});

test('older and invalid artifact save fields restore safely', async () => {
  storage.set('stillblue-2d-v2', JSON.stringify({ installed: [PARTS[0].id] }));
  let progress = (await reload()).state.progress;
  assert.equal(progress.carriedPart, null);
  assert.deepEqual(progress.droppedParts, {});
  storage.set('stillblue-2d-v2', JSON.stringify({
    installed: [PARTS[0].id, PARTS[0].id, 'unknown'],
    carriedPart: PARTS[2].id,
    droppedParts: { [PARTS[1].id]: { x: -1, y: 50 } },
  }));
  progress = (await reload()).state.progress;
  assert.deepEqual(progress.installed, [PARTS[0].id]);
  assert.equal(progress.carriedPart, null);
  assert.deepEqual(progress.droppedParts, {});
});

test('map and compass point to the dropped position', async () => {
  fresh();
  Object.assign(state.player, { x: PARTS[0].x, y: PARTS[0].y });
  pickupArtifact();
  Object.assign(state.player, { x: 2400, y: 2110 });
  dropCarriedArtifact();
  Object.assign(state.player, { x: 2000, y: 2110, heading: 90 });

  const markers = [], arcs = [], elements = new Map();
  function makeElement(name) {
    const canvas = new Proxy({
      fillText(text, x) { if (name === '#compass' && text === '◆') markers.push(x); },
      arc(x, y, radius) { if (name === '#minimap' && radius === 3 && this.fillStyle === PARTS[0].color) arcs.push([x, y]); },
    }, { get(target, key) { return key in target ? target[key] : () => {}; } });
    return { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {}, getContext: () => canvas };
  }
  const document = { querySelector: name => { if (!elements.has(name)) elements.set(name, makeElement(name)); return elements.get(name); }, querySelectorAll: () => [] };
  const context = vm.createContext({ document, devicePixelRatio: 1, innerWidth: 800, innerHeight: 600, Math });
  const hudModule = new vm.SourceTextModule(fs.readFileSync(new URL('../src/hud.js', import.meta.url), 'utf8'), { context });
  const modules = { './data.js': await import('../src/data.js'), './state.js': stateModule, './artifacts.js': artifacts,
    './icons.js': await import('../src/icons.js'), './sprites.js': { drawSprite: () => false } };
  await hudModule.link(specifier => {
    const values = modules[specifier];
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context });
  });
  await hudModule.evaluate();
  hudModule.namespace.createHud({ onMapToggle() {} }).update(.05, { yaw: 0 });
  assert.deepEqual(markers, [160]);
  assert.equal(arcs.length, 1);
  assert.ok(Math.abs(arcs[0][0] - (75 + 400 / 12)) < 1e-9);
  assert.equal(arcs[0][1], 75);
});

test('blackout drops the carried part only once before returning to the rocket', async () => {
  fresh();
  const first = PARTS[0];
  Object.assign(state.player, { x: first.x, y: first.y });
  pickupArtifact();
  Object.assign(state.player, { x: first.x + 150, y: first.y + 40 });

  const events = {}, elements = new Map(), timers = [];
  const element = () => ({ addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} },
    style: {}, innerHTML: '', setAttribute() {}, getAttribute: () => '', getContext: () => ({ setTransform() {} }) });
  const get = selector => { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); };
  const document = { querySelector: get, addEventListener() {}, body: { dataset: {}, classList: { add() {}, remove() {} } } };
  let emit;
  const ocean = { update() {}, render() {}, nearPart: () => false, nearHatch: () => false };
  const modules = {
    './data.js': await import('../src/data.js'), './state.js': stateModule, './artifacts.js': artifacts,
    './ocean.js': { createOcean: handler => { emit = handler; return ocean; } },
    './hud.js': { createHud: () => ({ update() {}, flash() {}, lost() {}, clearLost() {} }) },
    './icons.js': await import('../src/icons.js'),
    './rocket.js': { createRocket: () => ({ view: {}, enter() {}, leave() {}, update() {}, install() {} }) },
    './story.js': { createStory: () => ({ open: false, start() {} }) },
    './tutorial.js': { createTutorial: () => ({ open: false, seen: () => true, end() {} }) },
    './coach.js': { createCoach: () => ({ event() {}, update() {}, resume() {}, pause() {}, reset() {} }) },
    './audio.js': { play() {}, setLoop() {}, unlock() {} },
  };
  const context = vm.createContext({ document, window: {}, performance: { now: () => 0 }, innerWidth: 800,
    innerHeight: 600, devicePixelRatio: 1, requestAnimationFrame() {}, setTimeout: callback => timers.push(callback),
    addEventListener: (name, fn) => { (events[name] ??= []).push(fn); } });
  const code = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').replace("import './style.css';", '');
  const main = new vm.SourceTextModule(code, { context });
  await main.link(specifier => {
    const values = modules[specifier];
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context });
  });
  await main.evaluate();
  const deathLocation = { x: state.player.x, y: state.player.y };
  emit('blackout');
  emit('blackout');
  assert.equal(state.progress.blackouts, 1);
  assert.deepEqual(state.progress.droppedParts[first.id], deathLocation);
  assert.equal(state.progress.carriedPart, null);
  assert.equal(state.player.hp, 0);
  assert.equal((await reload()).state.progress.droppedParts[first.id].x, deathLocation.x);
  timers[0]();
  assert.equal(state.view, 'rocket');
  assert.equal(state.player.hp, 35);
});

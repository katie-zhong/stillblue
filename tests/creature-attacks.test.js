import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const data = await import('../src/data.js');
const stateModule = await import('../src/state.js');
const artifacts = await import('../src/artifacts.js');

async function encounter(type) {
  const context = vm.createContext({ Math, console });
  const oceanModule = new vm.SourceTextModule(fs.readFileSync(new URL('../src/ocean.js', import.meta.url), 'utf8'), { context });
  const modules = {
    './data.js': data,
    './state.js': stateModule,
    './artifacts.js': artifacts,
    './sprites.js': { drawImage() {}, drawSprite() {} },
    './artwork.js': { drawArtwork() {} },
  };
  await oceanModule.link(specifier => {
    const values = modules[specifier];
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context });
  });
  await oceanModule.evaluate();
  const events = [];
  const ocean = oceanModule.namespace.createOcean((name, value) => events.push([name, value]));
  ocean.loadLevel(data.LEVELS.find(level => level.monsters.includes(type)));   // creatures live in their own level
  ocean.rocks.length = 0;
  for (const monster of ocean.monsters) { monster.mode = 'gone'; monster.t = 1000; }
  const player = stateModule.state.player;
  Object.assign(player, { x: 1000, y: 1000, vx: 0, vy: 0, hp: data.PLAYER.maxHp, o2: data.PLAYER.maxO2 });
  stateModule.state.view = 'ocean';
  const monster = ocean.monsters.find(m => m.type === type);
  return { ocean, player, monster, events };
}

test('a landing hazard damages the player and can cause a blackout', async () => {
  const { ocean, player, monster, events } = await encounter('buttonback');
  player.hp = data.MONSTERS.buttonback.dmg[0];
  Object.assign(monster, { mode: 'act', t: .01, act: .6, x: player.x, y: player.y,
    fromX: player.x, fromY: player.y, aimX: player.x, aimY: player.y });
  ocean.update(.02, { x: 0, y: 0 });
  assert.equal(player.hp, 0);
  assert.equal(events.filter(([name]) => name === 'blackout').length, 1);
});

test('a glasswalker projectile deals its configured damage', async () => {
  const { ocean, player, monster } = await encounter('glasswalker');
  Object.assign(monster, { mode: 'windup', t: .01, wind: .5, move: 'shards', aim: 0,
    x: player.x - 120, y: player.y });
  for (let i = 0; i < 12 && player.hp === data.PLAYER.maxHp; i++) ocean.update(.05, { x: 0, y: 0 });
  const damage = data.PLAYER.maxHp - player.hp;
  assert.ok(damage >= monster.def.projectileDmg[0] && damage <= monster.def.projectileDmg[1], `damage was ${damage}`);
});

test('active projectiles cannot hurt the player inside the rocket', async () => {
  const { ocean, player, monster } = await encounter('glasswalker');
  Object.assign(monster, { mode: 'windup', t: .01, wind: .5, move: 'shards', aim: 0,
    x: player.x - 120, y: player.y });
  ocean.update(.05, { x: 0, y: 0 });
  stateModule.state.view = 'rocket';
  for (let i = 0; i < 12; i++) ocean.update(.05, { x: 0, y: 0 });
  assert.equal(player.hp, data.PLAYER.maxHp);
});

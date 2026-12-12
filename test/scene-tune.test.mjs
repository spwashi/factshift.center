import assert from 'node:assert/strict';
import test from 'node:test';
import { sceneLight, tuneFrom } from '../src/ts/simulation/scene-tune.ts';
import { operatorForce } from '../src/ts/simulation/operator-physics.ts';

test('field with an empty line is the physics as written', () => {
  const tune = tuneFrom('', 'field');
  assert.equal(tune.settle, 1);
  assert.equal(tune.lift, 1);
  assert.equal(tune.wonder, 1);
});

test('a pie board line and a scene word lean the same forces', () => {
  const hall = tuneFrom('^board{ =song_space[hall] =feel[jazz] }', 'field');
  assert.ok(hall.wonder > 1);
  assert.ok(hall.settle < 1);
  const hush = tuneFrom('=steps[felt]', 'hush');
  assert.ok(hush.settle > tuneFrom('', 'field').settle);
  const carnival = tuneFrom('honk =wap[cream]', 'carnival');
  assert.ok(carnival.lift > 1);
  assert.ok(carnival.push > 1);
});

test('an unknown scene word falls back to field', () => {
  assert.equal(tuneFrom('', 'nope').settle, 1);
});

test('carnival lifts an ascension mark harder than field', () => {
  const field = { name: '^up', x: 0, y: 0, vx: 0, vy: 0 };
  const carnival = { name: '^up', x: 0, y: 0, vx: 0, vy: 0 };
  operatorForce([field], 1, { x: 0, y: 0 }, tuneFrom('', 'field'));
  operatorForce([carnival], 1, { x: 0, y: 0 }, tuneFrom('=wap[bell]', 'carnival'));
  assert.ok(carnival.vy < field.vy);
});

test('a scene is a tune and a light: hush dims, cools and stills; carnival brightens and burns; field is its own light', () => {
  assert.deepEqual(sceneLight('field'), { tint: 'own', vivid: 1 });
  assert.deepEqual(sceneLight('nope'), sceneLight('field'));
  assert.equal(sceneLight('parlour').tint, 'warm', 'close and warm, as it says');
  assert.ok(sceneLight('hush').tint === 'cool' && sceneLight('hush').vivid < 1);
  assert.ok(sceneLight('carnival').vivid > 1);
  assert.ok(tuneFrom('', 'hush').heat < tuneFrom('', 'field').heat);
  assert.ok(tuneFrom('', 'carnival').heat > tuneFrom('', 'field').heat);
});

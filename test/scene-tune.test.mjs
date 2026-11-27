import assert from 'node:assert/strict';
import test from 'node:test';
import { tuneFrom } from '../src/ts/simulation/scene-tune.ts';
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

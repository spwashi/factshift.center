import assert from 'node:assert/strict';
import test from 'node:test';
import { react, reactionSaid, readReactant } from '../src/ts/simulation/reactions.ts';

test('an open bound carries +1, a close -1, and a loose edge mark is an open hand', () => {
  assert.equal(readReactant('spwashi[').charge, 1);
  assert.equal(readReactant('29]').charge, -1);
  assert.deepEqual(readReactant('^').hands, { left: true, right: true });
  assert.deepEqual(readReactant('.count').hands, { left: true, right: false });
  assert.deepEqual(readReactant('a').hands, { left: false, right: false });
  assert.equal(readReactant('   '), null);
});

test('opposite charges cancel into one stable expression', () => {
  const reaction = react('spwashi[', '29]');
  assert.equal(reaction.product, 'spwashi[29]');
  assert.equal(reaction.stability, 'read');
  assert.deepEqual(reaction.notes, ['charges cancel']);
  assert.equal(reaction.kept.after.charge, 0);
});

test('either order is tried, and the better reading wins', () => {
  const reaction = react('29]', 'spwashi[');
  assert.equal(reaction.product, 'spwashi[29]');
  assert.equal(reaction.order, 'ba');
});

test('a doubled act stays two acts', () => {
  const reaction = react('^', '^x');
  assert.equal(reaction.product, '^^x');
  assert.equal(reaction.kept.before.marks, reaction.kept.after.marks);
  assert.ok(reaction.notes.includes('two acts kept'));
});

test('two roots read together are a resonance, and a dot that was an act now joins', () => {
  const reaction = react('spwashi[29]', '.count');
  assert.equal(reaction.product, 'spwashi[29].count');
  assert.equal(reaction.stability, 'ambiguous');
  assert.ok(reaction.notes.includes('. now joins'));
  assert.match(reactionSaid('spwashi[29]', '.count', reaction), /resonance/);
});

test('a word and a dotted word fuse: the one place the count is not kept', () => {
  const reaction = react('a', '.b');
  assert.equal(reaction.product, 'a.b');
  assert.equal(reaction.kept.before.words, 2);
  assert.equal(reaction.kept.after.words, 1);
  assert.ok(reaction.notes.includes('fused into one word'));
});

test('a join reaches across a space', () => {
  assert.equal(react('x ->', 'y').product, 'x -> y');
});

test('nothing forms without a hand, after a particle, or where the product would not read', () => {
  assert.deepEqual(react('a', 'y'), { product: null, why: 'no-hand' });
  assert.equal(react('#>here', 'a').product, null);
  assert.equal(react('spwashi[', '29').product, null);
  assert.equal(reactionSaid('a', 'y', react('a', 'y')), 'a + y · no free hand meets');
});

test('a key\'s colon is an open hand: it takes its value, written with a space', () => {
  assert.deepEqual(readReactant('role:').hands, { left: false, right: true });
  const reaction = react('role:', 'developer');
  assert.equal(reaction.product, 'role: developer');
  assert.equal(reaction.stability, 'read');
  assert.ok(reaction.notes.includes('key filled'));
});

test('a key and a closing value fill a mode, with the space and with charges cancelled', () => {
  const reaction = react('spwashi[29, role:', 'developer]');
  assert.equal(reaction.product, 'spwashi[29, role: developer]');
  assert.equal(reaction.stability, 'read');
  assert.deepEqual(reaction.notes, ['charges cancel', 'key filled']);
  assert.equal(react('developer]', 'spwashi[29, role:').product, 'spwashi[29, role: developer]');
});

test('a key filled inside a bound still open stays an ion, waiting for its close', () => {
  const reaction = react('spwashi[29, role:', 'developer');
  assert.equal(reaction.product, 'spwashi[29, role: developer');
  assert.equal(reaction.stability, 'ion');
  assert.equal(reaction.waits, ']');
  assert.equal(reactionSaid('spwashi[29, role:', 'developer', reaction), 'spwashi[29, role: + developer → spwashi[29, role: developer · key filled · still open: ]');
  // An ion's close then completes it, as any charges cancel.
  assert.equal(react('spwashi[29, role: developer', ']').product, 'spwashi[29, role: developer]');
});

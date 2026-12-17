import test from 'node:test';
import assert from 'node:assert/strict';
import { WONDER_MARKS, wonderAt } from '../src/js/modes/spw/wonder.ts';
import { describeLink } from '../src/js/simulation/edges/relations.ts';

test('^, . and ? are the marks a tap wonders into', () => {
  assert.deepEqual([...WONDER_MARKS].sort(), ['.', '?', '^']);
});

test('a postfix ? says its name is the subject it observes, and what it holds', () => {
  assert.equal(wonderAt('spwashi[29]?', '?', 'wonder'), '? after spwashi: wonder, read as probe. spwashi is the subject it observes, holding [29].');
});

test('a prefix mark says its name is the label it acts on', () => {
  assert.equal(wonderAt('^spwashi', '^', 'ascension'), '^ before spwashi: ascension, read as integrate. spwashi is the label it acts on.');
  assert.equal(wonderAt('.count', '.', 'ground'), '. before count: ground, read as property. count is the label it acts on.');
  assert.equal(wonderAt('?remember(dawn){rain}', '?', 'wonder'), '? before remember: wonder, read as probe. remember is the label it acts on, holding (dawn){rain}.');
});

test('a mark nearer the name is read from itself inward', () => {
  assert.equal(wonderAt('~!x', '!', 'action'), '! before x: action, read as hydrate. x is the label it acts on.');
  assert.equal(wonderAt('x~!', '!', 'action'), '! after x: action, read as hydrate. x is the subject it observes.', 'another mark is not what it holds');
});

test('an expression the reader does not read as the mark\'s form says nothing', () => {
  assert.equal(wonderAt('spwashi[29].count', '.'), '');
  assert.equal(wonderAt('', '?'), '');
});

test('an access link says the step is read inside the one before, and a.b in a body may be a<&>', () => {
  const link = (within) => ({ source: { name: 'spwashi' }, target: { name: 'count' }, kind: 'anatomy + accesses', ...(within ? { within } : {}) });
  assert.match(describeLink(link('access')), /count is read inside spwashi/);
  assert.match(describeLink(link('body')), /spwashi<&>/);
  assert.match(describeLink({ source: { name: 'x' }, target: { name: 'y' }, kind: 'anatomy + relays', arrow: '->' }), /^x -> y/);
});

test('a prefix mark under a postfix one is still read', () => {
  assert.match(wonderAt('?x^', '?', 'wonder'), /^\? before x: wonder, read as probe\./);
  assert.match(wonderAt('^spwashi[29]?', '^', 'integrate'), /^\^ before spwashi: integrate/);
  assert.match(wonderAt('?x^', '^', 'integrate'), /^\^ after /);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { describeSelection, selectionMark } from '../src/js/modes/mapfilter/selection-words.ts';

const all = { kind: 'all' };
const held = { kind: 'held' };
const ask = (a) => ({ kind: 'ask', ask: a });

test('a filter says itself back in words', () => {
  assert.equal(describeSelection(all), 'every node');
  assert.equal(describeSelection(held), 'the nodes selected');
  assert.equal(describeSelection(ask({ body: '' })), 'lines with a body');
  assert.equal(describeSelection(ask({ word: 'cut', body: 'rough' })), 'lines with a word starting “cut” and a body holding “rough”');
  assert.equal(describeSelection({ kind: 'not', of: held }), 'all but the nodes selected');
  assert.equal(describeSelection({ kind: 'and', of: [ask({ body: '' }), { kind: 'not', of: held }] }), 'lines with a body, that are also all but the nodes selected');
  assert.equal(describeSelection({ kind: 'or', of: [ask({ mode: 'draft' }), ask({ scene: 'deadline' })] }), 'lines with a mode starting “draft”, or lines with a scene starting “deadline”');
  assert.equal(describeSelection({ kind: 'diff', left: all, right: held }), 'every node, without the nodes selected');
  assert.equal(selectionMark(0), 'selection[]');
  assert.equal(selectionMark(3), 'selection[3]');
});

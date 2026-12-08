import test from 'node:test';
import assert from 'node:assert/strict';
import { withActs, withVerb } from '../src/js/ui/phrase.mjs';

test('a noun takes its verbs in one brace', () => {
  assert.equal(withVerb('charge', '-100'), 'charge{-100}');
  assert.equal(withActs('size', []), 'size');
  assert.equal(withActs('^story', ['boon']), '^story{boon}');
});

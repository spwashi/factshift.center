import test from 'node:test';
import assert from 'node:assert/strict';
import { pullOf } from '../src/js/simulation/edges/relations.ts';

const bond = name => pullOf({ source: 'a', target: 'b', kind: 'anatomy + bond', bond: name });

test('each joining mark draws its own stroke: a@b and a&b no longer alike', () => {
  const looks = ['potential', 'ascension', 'perspective', 'subject'].map(name => {
    const pull = bond(name);
    return `${pull.dash}|${pull.width}`;
  });
  assert.equal(new Set(looks).size, 4);
  assert.equal(bond('subject').dash, '');
  assert.ok(bond('perspective').width < bond('subject').width, 'a sight line is thinner than a pair');
  assert.equal(bond('perspective').distance, bond('subject').distance, 'the pull is the same; only the stroke differs');
});

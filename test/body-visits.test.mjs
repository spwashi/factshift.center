import test from 'node:test';
import assert from 'node:assert/strict';
import { BodyVisits, enclosingBody } from '../src/js/modes/spw/tree-place.ts';

test('back follows visits across siblings and redraws, then branches on a new visit', () => {
  const visits = new BodyVisits();
  const bodies = new Set(['root', 'seed', 'water']);
  const visit = id => visits.observe('garden', id, bodies);
  visit('root');
  visit('seed');
  visit('water');
  visit('water');
  assert.equal(visits.step(-1), 'seed');
  visit('seed');
  assert.equal(visits.step(1), 'water');
  visit('water');
  visits.step(-1);
  visit('seed');
  visit('root');
  assert.equal(visits.peek(1), undefined);
  assert.equal(visits.step(-1), 'seed');
  assert.equal(visits.step(-1), 'root');
  assert.equal(visits.step(-1), '');
  assert.equal(visits.step(-1), undefined);
});

test('folds prune inaccessible paths and line changes forget prior visits', () => {
  const v = new BodyVisits();
  const all = new Set(['root','inner']);
  for (const id of ['root','inner','root']) v.observe('garden', id, all);
  v.observe('garden', 'root', new Set(['root']));
  assert.equal(v.peek(-1), '');
  v.observe('other', '', all);
  assert.equal(v.peek(-1), undefined);
  assert.equal(v.peek(1), undefined);
});

test('the parent is the nearest enclosing body through compound paths', () => {
  const root = { id: 'anatomy:definition', fold: {} };
  const child = { id: 'anatomy:part0:a:definition', fold: {} };
  const sibling = { id: 'anatomy:part0:b:definition', fold: {} };
  const byId = new Map([root, child, sibling].map(r => [r.id, r]));
  assert.equal(enclosingBody(child, byId), root);
  assert.equal(enclosingBody({ id: 'anatomy:part0:b:part1:definition' }, byId), sibling);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { reachOf, ruleFor, ruleOf, sayTerm, selectorOf, whoReads, withoutTerm } from '../src/ts/simulation/reach.ts';
import { MARK_NAMES, isRuleLine, readShader, shadeOf } from '../src/ts/simulation/physics-shader.ts';
import { CLOTHS } from '../src/ts/simulation/view/cloth.ts';

const node = (id, name, role, rest = {}) => ({ id, name, ...(role ? { kind: `anatomy + ${role}` } : {}), ...rest });
const line = [node('g', 'garden', 'word'), node('s', 'soil', 'part'), node('r', '~rain', 'part'), node('p', '(spring)', 'scene'), node('j', '~jade', 'part')];
const steps = (id, nodes = line) => reachOf(nodes.find(each => each.id === id), nodes).map(({ selector, ids }) => `${selector || 'all'} ${ids.length}`);

test('a word reaches outward by what a rule can say: itself, its mark, its part in the line, everything', () => {
  assert.deepEqual(steps('r'), ['"rain" 1', '~ 2', 'part 3', 'all 5']);
  assert.deepEqual(steps('s'), ['"soil" 1', 'part 3', 'all 5']);
});

test('a step that would reach no one new is not offered', () => {
  assert.deepEqual(steps('g'), ['"garden" 1', 'all 5'], 'the only word of its kind');
  assert.deepEqual(steps('p'), ['"spring" 1', 'all 5']);
  assert.deepEqual(steps('s', [line[1]]), ['"soil" 1'], 'alone on the table');
});

test('every step reads the word it starts from, and a word no rule can name starts further out', () => {
  const odd = [node('q', 'a ] b', 'part'), node('x', 'soil', 'part'), node('l', 'loose')];
  assert.deepEqual(steps('q', odd), ['part 2', 'all 3']);
  assert.deepEqual(steps('l', odd), ['"loose" 1', 'all 3'], 'a word on the table has no part in a line');
  const strange = [node('k', 'soil', 'unheard of'), node('x', 'rain', 'part')];
  assert.deepEqual(steps('k', strange), ['"soil" 1', 'all 2'], 'a role no rule knows is not one that reads everyone');
});

test('a term is said once: out of the nearer steps, and last, where it wins', () => {
  const rules = ['^node["rain"]{ =cloth[tile], =light[warm] }', '^node[part]{ =cloth[pearl] }'];
  const wider = sayTerm(rules, 'cloth', ['"rain"', '~'], ruleOf('~', '=cloth[violet]'));
  assert.deepEqual(wider, ['^node["rain"]{ =light[warm] }', '^node[part]{ =cloth[pearl] }', '^node[~]{ =cloth[violet] }']);
  assert.equal(shadeOf(readShader('', wider.join('\n')), line[2]).cloth, 'violet');
  assert.equal(shadeOf(readShader('', wider.join('\n')), line[1]).cloth, 'pearl', 'who was not asked keeps theirs');
  assert.deepEqual(sayTerm(rules, 'cloth', ['part'], null), [rules[0]], 'taken off, and the rule that said only that goes with it');
  assert.ok(wider.every(isRuleLine));
});

test('what is left of a rule is still one', () => {
  assert.equal(withoutTerm('^node["soil"]{ =cloth[roots], =light[warm] }', 'cloth'), '^node["soil"]{ =light[warm] }');
  assert.equal(withoutTerm('^node[~]{ %vivid[0.5] =cloth[roots] =light[warm] }', 'cloth'), '^node[~]{ %vivid[0.5] =light[warm] }');
  assert.equal(withoutTerm('^node{=cloth[own]}', 'cloth'), '');
  assert.equal(selectorOf('^node{ =cloth[own] }'), '');
  assert.equal(selectorOf('^node[ part ]{ =cloth[own] }'), 'part');
});

test('who a rule reads is said in the fewest words', () => {
  assert.deepEqual(['', 'part', '~', '"rain"'].map(whoReads), ['all', 'part', '~', '']);
});

test('the rule a word wears is the last that says so', () => {
  const rules = ['^node[part]{ =cloth[pearl] }', '^node[~]{ =cloth[violet] }', '^node[~]{ =light[warm] }'];
  assert.equal(ruleFor(rules, 'cloth', line[2]), rules[1]);
  assert.equal(ruleFor(rules, 'cloth', line[1]), rules[0]);
  assert.equal(ruleFor(rules, 'cloth', line[0]), null);
});

test('swatches gives every mark a cloth of its own', () => {
  const { rules, problems } = readShader('swatches', readFileSync(new URL('../.spw/shaders/swatches.spw', import.meta.url), 'utf8'));
  assert.deepEqual(problems, []);
  const single = Object.values(MARK_NAMES).filter(mark => mark.length === 1);
  assert.deepEqual(rules.flatMap(rule => rule.marks).sort(), single.sort());
  assert.deepEqual(rules.map(rule => rule.values.cloth).sort(), [...CLOTHS].sort());
});

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { bareName, CHANNELS, carryFrames, composeShaders, isEmptyRule, isRuleLine, leadingMarkOf, leadOf, MARK_NAMES, readShader, SHADER_VOCAB, stepTerm, turnName, ruleMatches, shadeNodes, shadeOf, vividOf } from '../src/ts/simulation/physics-shader.ts';
import { markColorIndex } from '../src/ts/simulation/expression-palette.ts';
import { operatorForce } from '../src/ts/simulation/operator-physics.ts';

const dir = new URL('../.spw/shaders/', import.meta.url);
const shaders = readdirSync(dir).filter(file => file.endsWith('.spw') && file !== 'index.spw')
  .map(file => readShader(file.replace(/\.spw$/, ''), readFileSync(new URL(file, dir), 'utf8')));
const box = { x: 0, y: 0, w: 1000, h: 600 };
const line = () => [
  { kind: 'anatomy + word', name: 'ana@', r: 30, charge: -260, colorindex: 4, fx: 500, fy: 300 },
  { kind: 'anatomy + part', name: 'focus', r: 20, charge: -90, colorindex: 6, x: 400, y: 380, anchor: { x: 400, y: 380, strength: 0.1 } },
  { kind: 'anatomy + part', name: '?why', r: 20, charge: -90, colorindex: 9, x: 600, y: 380, anchor: { x: 600, y: 380, strength: 0.1 } },
  { id: 'anatomy:concept', kind: 'anatomy + concept', name: '<remote_work>', r: 26, charge: -160, colorindex: 8, x: 500, y: 450, anchor: { x: 500, y: 450, strength: 0.1 } },
];

test('every shader in .spw/shaders reads whole, says what it is for, and has rules', () => {
  assert.ok(shaders.length >= 3);
  for (const shader of shaders) {
    assert.deepEqual(shader.problems, [], shader.name);
    assert.ok(shader.says, shader.name);
    assert.ok(shader.rules.length, shader.name);
  }
});

test('marks and their names come from the reader, a particle before its act', () => {
  assert.equal(MARK_NAMES.wonder, '?');
  assert.equal(MARK_NAMES.anchor, '#>');
  assert.equal(leadingMarkOf('#>porch'), '#>');
  assert.equal(leadingMarkOf('#tag'), '#');
  assert.equal(leadingMarkOf('plain'), '');
});

test('without a palette a shader leaves colour alone', () => {
  const [word] = line();
  shadeNodes([word], readShader('t', '^node{ =color[wonder] }'), box);
  assert.equal(word.colorindex, 4);
});

test('a selector names a role, a leading mark, or both', () => {
  const shader = readShader('t', '^node[part ?]{ %room[2] }\n^node[lens]{ %scale[2] }\n^node{ %mass[1] }');
  const [both, lens, every] = shader.rules;
  assert.ok(ruleMatches(both, { kind: 'anatomy + part', name: '?why' }));
  assert.ok(!ruleMatches(both, { kind: 'anatomy + part', name: 'focus' }));
  assert.ok(!ruleMatches(both, { kind: 'anatomy + word', name: '?why' }));
  assert.ok(ruleMatches(lens, { kind: 'anatomy + mode', name: 'unsure' }));
  assert.ok(ruleMatches(every, { kind: 'anatomy + scene', name: '(home)' }));
});

test('a later rule wins a value an earlier one set, and keeps the rest', () => {
  const shader = readShader('t', '^node{ %scale[2] =color[wonder] }\n^node[word]{ %scale[0.5] }');
  assert.deepEqual(shadeOf(shader, { kind: 'anatomy + word', name: 'x' }), { scale: 0.5, color: 'wonder' });
  assert.deepEqual(shadeOf(shader, { kind: 'anatomy + part', name: 'x' }), { scale: 2, color: 'wonder' });
});

test('what a shader cannot use is reported with its line, and a number past its range is clamped', () => {
  const shader = readShader('t', '#:shader\n^canvas{ =scene[hall] }\n^node[elbow]{ %scale[9] =color[blue] }');
  const problems = shader.problems.map(p => `${p.line}:${p.problem}:${p.word}`);
  assert.ok(problems.includes('2:not_a_rule:canvas'));
  assert.ok(problems.includes('3:unknown_selector:elbow'));
  assert.ok(problems.includes('3:clamped:scale'));
  assert.ok(problems.includes('3:not_a_choice:color'));
  assert.equal(shader.rules[0].values.scale, 4);
});

test('the same line reads differently under each shader, and not at all under none', () => {
  const plain = line();
  assert.equal(shadeNodes(plain, null, box).changed, 0);
  assert.deepEqual(plain, line());
  const read = Object.fromEntries(shaders.map(shader => {
    const nodes = line();
    shadeNodes(nodes, shader, box, markColorIndex);
    return [shader.name, nodes];
  }));
  const seats = name => read[name].map(node => [Math.round(node.fx ?? node.anchor.x), Math.round(node.fy ?? node.anchor.y), Math.round(node.r)].join(','));
  assert.notDeepEqual(seats('crux'), seats('keystone'));
  assert.notDeepEqual(seats('keystone'), seats('ledger'));
});

test('crux raises the reader, grounds what is read, and gives a question room', () => {
  const crux = shaders.find(shader => shader.name === 'crux');
  const [word, part, question, concept] = line();
  shadeNodes([word, part, question, concept], crux, box, markColorIndex);
  assert.ok(word.fy < 300, 'the word leans up, pinned where it leans');
  assert.equal(word.colorindex, markColorIndex('!'));
  assert.ok(concept.anchor.y > 450 && concept.anchor.strength > 0.1 && concept.mass > 1);
  assert.equal(question.colorindex, markColorIndex('?'));
  assert.ok(question.charge < part.charge, 'the question pushes harder than a plain part');
});

test('ledger lays the slots out in reading order, left to right', () => {
  const ledger = shaders.find(shader => shader.name === 'ledger');
  const [word, , , concept] = line();
  shadeNodes([word, concept], ledger, box);
  assert.ok(word.fx < 500 && concept.anchor.x > 500);
});

test('a reading starts from the size before any shader, so shaders never compound and none undoes one', () => {
  const twice = readShader('t', '^node[part]{ %scale[2] }');
  const half = readShader('t', '^node[part]{ %scale[0.5] }');
  const [, part] = line();
  shadeNodes([part], twice, box);
  shadeNodes([part], twice, box);
  assert.equal(part.r, 40, 'read again under the same rule');
  shadeNodes([part], half, box);
  assert.equal(part.r, 10, 'another rule starts from 20, not 40');
  shadeNodes([part], null, box);
  assert.equal(part.r, 20);
  assert.equal(part.shaded, undefined);
  part.r = 30;
  shadeNodes([part], twice, box);
  assert.equal(part.r, 60, 'a size a hand gave is scaled, as the layout\'s was');
});

test('a place a hand gave holds, a free node has no seat to lean, and an anchored one keeps where it is', () => {
  const left = readShader('t', '^node{ =toward[left] %pull[1] }');
  const [word, part] = line();
  const free = { kind: 'anatomy + part', name: 'drift', x: 700, y: 200, r: 10 };
  word.placed = true;
  shadeNodes([word, part, free], left, box);
  assert.deepEqual([word.fx, word.fy], [500, 300]);
  assert.deepEqual([free.x, free.y], [700, 200]);
  assert.deepEqual([part.x, part.anchor.x], [400, 120]);
});

test('a frame named for a node goes where the shader moved its seat; other frames stay', () => {
  const crux = shaders.find(shader => shader.name === 'crux');
  const nodes = line();
  const { moved } = shadeNodes(nodes, crux, box, markColorIndex);
  const regions = [{ id: 'anatomy:concept-region', x: 400, y: 400 }, { id: 'anatomy:definition', x: 300, y: 340 }];
  assert.equal(carryFrames(regions, moved), 1);
  const { dy } = moved.get('anatomy:concept');
  assert.ok(dy > 0);
  assert.deepEqual(regions.map(r => [r.x, r.y]), [[400, 400 + dy], [300, 340]]);
});

test('a prompt line is a rule when a shader knows one of its terms; a misspelt term is reported, not held', () => {
  assert.ok(isRuleLine('^node[concept]{ %scale[1.2] =color[wonder] }'));
  assert.ok(isRuleLine('^node{}'), 'no rules');
  assert.ok(isRuleLine('^node["quiet"]{ %scale[2] =colour[wonder] }'));
  assert.ok(!isRuleLine('^node{ a, b }'), 'a line of Spw that says node');
  assert.ok(!isRuleLine('^canvas{ =scene[hall] }'));
  assert.ok(!isRuleLine('node[concept]{ %scale[2] }'));
  const typo = readShader('rules', '^node["quiet"]{ %scale[2] =colour[wonder] }');
  assert.deepEqual(typo.problems.map(p => [p.problem, p.word]), [['unknown_word', 'colour']]);
  assert.deepEqual(typo.rules[0].values, { scale: 2 });
});

test('a word in quotes picks a node by its own word, under its marks and its slot\'s pair', () => {
  assert.equal(bareName('?quiet'), 'quiet');
  assert.equal(bareName('(home)'), 'home');
  assert.equal(bareName('<remote_work>'), 'remote_work');
  assert.equal(bareName('#>porch'), 'porch');
  const [rule] = readShader('t', '^node["quiet"]{ %scale[2] }').rules;
  assert.deepEqual(rule.names, ['quiet']);
  assert.ok(ruleMatches(rule, { kind: 'anatomy + part', name: '?quiet' }));
  assert.ok(ruleMatches(rule, { kind: 'anatomy + scene', name: '(quiet)' }));
  assert.ok(!ruleMatches(rule, { kind: 'anatomy + part', name: 'quieter' }));
  const [both] = readShader('t', '^node[scene "home"]{ %scale[2] }').rules;
  assert.ok(ruleMatches(both, { kind: 'anatomy + scene', name: '(home)' }));
  assert.ok(!ruleMatches(both, { kind: 'anatomy + part', name: 'home' }));
});

test('a run\'s rules read after the file the address names, so a rule wins what the file set', () => {
  const crux = shaders.find(shader => shader.name === 'crux');
  const rules = readShader('rules', '^node[concept]{ =color[wonder] }');
  const both = composeShaders(crux, null, rules);
  assert.equal(both.name, 'crux + rules');
  assert.equal(shadeOf(both, { kind: 'anatomy + concept', name: '<x>' }).color, 'wonder');
  assert.equal(shadeOf(both, { kind: 'anatomy + concept', name: '<x>' }).value, 2.5, 'the file\'s value still holds');
  assert.equal(composeShaders(null, readShader('rules', '')), null);
  assert.equal(composeShaders(crux), crux);
});

test('every term a rule can write belongs to one channel: shows, weighs, acts or sits', () => {
  const placed = Object.values(CHANNELS).flat();
  assert.deepEqual([...placed].sort(), Object.keys(SHADER_VOCAB).sort());
  assert.equal(new Set(placed).size, placed.length);
});

test('salience is how much a node shows: its size and its title together, undone with the rest', () => {
  const [, part] = line();
  shadeNodes([part], readShader('t', '^node[part]{ %salience[2], %scale[1.5] }'), box);
  assert.equal(part.r, 60, 'salience and scale are one size factor');
  assert.equal(part.salience, 2);
  shadeNodes([part], null, box);
  assert.equal(part.r, 20);
  assert.equal(part.salience, undefined);
});

test('value is how much a node weighs: its mass and its seat\'s hold at once', () => {
  const [, part] = line();
  shadeNodes([part], readShader('t', '^node[part]{ %value[3] }'), box);
  assert.equal(part.mass, 3);
  assert.equal(Math.round(part.anchor.strength * 100) / 100, 0.3);
  const [, other] = line();
  shadeNodes([other], readShader('t', '^node[part]{ %mass[2], %value[1.5] }'), box);
  assert.equal(other.mass, 3, 'mass alone, then weighed');
});

test('an operator\'s name selects as its mark does', () => {
  const [rule] = readShader('t', '^node[wonder part]{ %act[2] }').rules;
  assert.deepEqual([rule.roles, rule.marks], [['part'], ['?']]);
  assert.ok(ruleMatches(rule, { kind: 'anatomy + part', name: '?quiet' }));
  assert.ok(!ruleMatches(rule, { kind: 'anatomy + part', name: '!quiet' }));
  const [lens] = readShader('t', '^node[lens]{ %act[2] }').rules;
  assert.deepEqual(lens.roles, ['mode'], 'a role reads before an operator of the same name');
});

test('%act turns how hard a node\'s own operators act on it; 0 is still, unset is the field', () => {
  const lift = act => {
    const node = { name: '^up', x: 0, y: 0, vx: 0, vy: 0, ...(act === undefined ? {} : { act }) };
    operatorForce([node], 1, { x: 0, y: 0 });
    return node.vy;
  };
  assert.ok(lift(undefined) < 0);
  assert.equal(lift(2), lift(undefined) * 2);
  assert.equal(lift(0), 0);
  const [, question] = [0, { kind: 'anatomy + part', name: '?q', r: 10 }];
  shadeNodes([question], readShader('t', '^node[wonder]{ %act[1.8] }'), box);
  assert.equal(question.act, 1.8);
  shadeNodes([question], null, box);
  assert.equal(question.act, undefined);
});

test('a term steps a notch: within its range for a number, round its choices for a choice', () => {
  assert.equal(stepTerm('%salience[1]', 1), '%salience[1.15]');
  assert.equal(stepTerm('%salience[1.15]', -1), '%salience[1]');
  assert.equal(stepTerm('%salience[4]', 1), '%salience[4]', 'at the top of its range');
  assert.equal(stepTerm('%pull[0.35]', 1), '%pull[0.4]', 'a range of 0 to 1 steps by a twentieth');
  assert.equal(stepTerm('%act[0]', 1), '%act[0.1]', 'near zero it steps by a tenth');
  assert.equal(stepTerm('=toward[right]', 1), '=toward[center]', 'past the last choice is the first');
  assert.equal(stepTerm('=toward[center]', -1), '=toward[right]');
  assert.equal(stepTerm('%elbow[1]', 1), null);
  assert.equal(stepTerm('scale', 1), null);
});

test('a rule\'s terms may stand apart by commas, so each is a node when the rule is held', () => {
  assert.ok(isRuleLine('^node[concept]{ %salience[1.4], =color[action] }'));
  const [rule] = readShader('t', '^node[concept]{ %salience[1.4], =color[action] }').rules;
  assert.deepEqual(rule.values, { salience: 1.4, color: 'action' });
  assert.ok(isEmptyRule('^node{ }') && isEmptyRule('^node[part]{}') && !isEmptyRule('^node{ %act[1] }'));
});

test('a mode says what it is for in its first sentence, and the canvas turns through as written then each shader', () => {
  for (const shader of shaders) {
    const lead = leadOf(shader.says);
    assert.ok(lead.length > 0 && lead.length <= 40 && /[.!?]$/.test(lead), `${shader.name}: "${lead}" is one short sentence`);
  }
  assert.equal(leadOf('Where readings part. Who reads shows most.'), 'Where readings part.');
  assert.equal(leadOf('no stop at all'), 'no stop at all');
  assert.equal(leadOf('3.5 is not a stop. This is.'), '3.5 is not a stop.', 'a decimal point is not the end of a sentence');
  const names = ['crux', 'keystone', 'ledger'];
  assert.equal(turnName(names, '', 1), 'crux');
  assert.equal(turnName(names, 'crux', 1), 'keystone');
  assert.equal(turnName(names, 'ledger', 1), '', 'after the last shader, the physics as written');
  assert.equal(turnName(names, '', -1), 'ledger');
  assert.equal(turnName(names, 'gone', 1), 'crux', 'a name no file has turns as if from as written');
});

test('light is colour as a painter uses it: how vivid, warm or cool; what a reading does not say is its own', () => {
  const [, part] = line();
  shadeNodes([part], readShader('t', '^node[part]{ %vivid[0.5], =light[cool] }'), box);
  assert.deepEqual([part.vivid, part.light], [0.5, 'cool']);
  shadeNodes([part], readShader('t', '^node[part]{ =light[own], %vivid[1] }'), box);
  assert.deepEqual([part.vivid, part.light], [undefined, undefined], 'its own light and vividness are nothing to write');
  shadeNodes([part], readShader('t', '^node[part]{ =light[warm] }'), box);
  assert.equal(part.light, 'warm');
  shadeNodes([part], null, box);
  assert.equal(part.light, undefined, 'taken back with the reading');
});

test('every heat has a light: a hot node is drawn more vivid unless %vivid says, and more for a reader who asked for less motion', () => {
  assert.equal(vividOf({}), undefined);
  assert.equal(vividOf({ heat: 2 }), 1.3);
  assert.equal(vividOf({ heat: 2 }, true), 1.6);
  assert.equal(vividOf({ heat: 2, vivid: 0.5 }), 0.5, '%vivid wins over what heat lends');
  assert.equal(vividOf({ heat: 3 }, true), 1.9);
  const [, part] = line();
  shadeNodes([part], readShader('t', '^node[part]{ %heat[1] }'), box);
  assert.deepEqual([part.heat, part.vivid], [1, 1.15]);
  shadeNodes([part], readShader('t', '^node[part]{ %heat[1] }'), box, () => null, true);
  assert.equal(part.vivid, 1.3);
  const [word] = line();
  shadeNodes([word], readShader('t', '^node[word]{ %heat[1] }'), box);
  assert.equal(word.vivid, 1.3, 'a pinned seat cannot tremble, so its heat is light alone');
  shadeNodes([part], null, box);
  assert.deepEqual([part.heat, part.vivid], [undefined, undefined]);
});

test('a hot node keeps moving while the field is warm, its operators or none; a cool field or a reader asking for less motion stills it', () => {
  const pushOf = (nodes, alpha, still = false) => {
    const moving = nodes.map(node => ({ name: 'plain', x: 0, y: 0, vx: 0, vy: 0, ...node }));
    operatorForce(moving, alpha, { x: 0, y: 0 }, undefined, still);
    return moving.map(node => Math.hypot(node.vx, node.vy));
  };
  const [cold, warm, hot, still] = pushOf([{}, { heat: 1 }, { heat: 2 }, { heat: 1, act: 0 }], 1);
  assert.equal(cold, 0, 'a cold node with no marks is not moved');
  assert.ok(warm > 0);
  assert.equal(Math.round(hot * 1000), Math.round(warm * 2000), 'twice the heat, twice the move');
  assert.ok(still > 0, '%act[0] stills its operators, not its heat');
  assert.deepEqual(pushOf([{ heat: 1 }], 0), [0], 'a cooled field stills it');
  assert.deepEqual(pushOf([{ heat: 1 }], 1, true), [0], 'less motion asked for: heat moves nothing');
  assert.deepEqual(pushOf([{ heat: 1, fx: 0, fy: 0 }], 1), [0], 'a pinned node stays');
});

test('the modes read one line for different uses: a feeling warms its lens, a lesson lights its question, a performance burns its move, a picture rests', () => {
  const by = name => shaders.find(shader => shader.name === name);
  const lens = () => ({ kind: 'anatomy + mode', name: 'tired', r: 20, x: 500, y: 200, anchor: { x: 500, y: 200, strength: 0.1 } });
  const ember = [lens(), ...line()];
  shadeNodes(ember, by('ember'), box, markColorIndex);
  assert.equal(ember[0].light, 'warm');
  assert.ok(ember[0].heat > 0 && ember[0].salience > 1.5, 'the feeling shows most, and is alive');
  assert.equal(ember[4].light, 'cool', 'what it is about waits at a cool distance');
  const lesson = line();
  shadeNodes(lesson, by('lesson'), box, markColorIndex);
  assert.ok(lesson[2].light === 'warm' && lesson[2].heat > 0 && lesson[2].vivid > 1, 'the question, lit and restless');
  const move = { kind: 'anatomy + part', name: '!ship', r: 20, x: 450, y: 380, anchor: { x: 450, y: 380, strength: 0.1 } };
  const spot = [...line(), move];
  shadeNodes(spot, by('spotlight'), box, markColorIndex);
  assert.ok(move.heat > 1 && move.light === 'warm' && move.vivid > 1);
  assert.ok(spot[1].vivid < 1 && spot[1].light === 'cool', 'the rest waits, dim and cool');
  const tableau = line();
  shadeNodes(tableau, by('tableau'), box, markColorIndex);
  assert.ok(tableau.every(node => node.act === 0 && node.heat === undefined && node.vivid > 1), 'operators rest, nothing burns, full colour');
});

test('a dot that only carries a [mode] is the mode, so a lens reads the same with particles or without; a framed word stays a word', () => {
  const [lens] = readShader('t', '^node[mode]{ %salience[1.5] }').rules;
  const [word] = readShader('t', '^node[word]{ %salience[1.2] }').rules;
  const dot = { kind: 'anatomy + word', name: '·', frame: 'tired' };
  assert.ok(ruleMatches(lens, { kind: 'anatomy + mode', name: 'tired' }), 'the particle reading draws it apart');
  assert.ok(ruleMatches(lens, dot) && !ruleMatches(word, dot), 'me@[tired]{…}: the dot is the lens, not a word');
  const framed = { kind: 'anatomy + word', name: 'attention', frame: 'clarity' };
  assert.ok(ruleMatches(word, framed) && !ruleMatches(lens, framed), 'attention[clarity]{…}: the word stays what is read');
});

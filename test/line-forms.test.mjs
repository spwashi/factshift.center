import test from 'node:test';
import assert from 'node:assert/strict';
import { captionOf, formOf, isAccessPath, isBlockForm, isContour, splitArrows, splitTop } from '../src/js/modes/spw/line-forms.ts';

test('plain words read as prose, punctuation and all', () => {
  assert.equal(formOf('hello there').kind, 'prose');
  assert.equal(formOf('hello there.').kind, 'prose');
  assert.equal(formOf('soil, water, and time.').kind, 'prose');
});

test('a bracket with nothing in it is a list, empty so far', () => {
  for (const [line, marks, register] of [['[ ]', '', ''], ['#[ ]', '#', ''], ['$%[]', '$%', ''], ['#[ ][reg=list]', '#', 'reg=list']]) {
    assert.deepEqual(formOf(line), { kind: 'set', marks, items: [], register }, line);
  }
  assert.equal(formOf('#[episode]').kind, 'line', 'one word in it is a mark with a mode');
});

test('a mark that starts a word makes an operation, not a sentence', () => {
  assert.notEqual(formOf('!save the garden').kind, 'prose');
  assert.notEqual(formOf('look at ?harvest').kind, 'prose');
});

test('the words after an operation are its contour', () => {
  assert.ok(isContour('the garden'));
  assert.ok(isContour("the bed's edge, mostly."));
  assert.ok(!isContour('{more}'));
  assert.ok(!isContour('~drift'));
});

test('top-level ~> paths admit container-bearing steps while keeping inner ~> in the line', () => {
  assert.deepEqual(formOf('[ket] ~> [bra]'), {
    kind: 'path',
    items: ['[ket]', '[bra]'],
    join: '~>',
  });
  assert.deepEqual(formOf('{prepare} ~> {evolve[t]} ~> {measure}'), {
    kind: 'path',
    items: ['{prepare}', '{evolve[t]}', '{measure}'],
    join: '~>',
  });
  assert.equal(captionOf('', formOf('[ket] ~> [bra]')), '[ket] ~> [bra]');
  assert.equal(formOf('catalyze{ a ~> b }').kind, 'line');
});

test('the head of an arrow inside a body closes nothing', () => {
  for (const line of ['cut{rough ~> fine ~> locked}(deadline)<reel>', 'cut[x]{a ~> b ~> c}<out>', 'steps{a -> b -> c}<out>', 'a{x => y ~> z}']) {
    assert.equal(formOf(line).kind, 'line', line);
  }
  assert.deepEqual(formOf('a{b ~> c ~> d} ~> e').items, ['a{b ~> c ~> d}', 'e']);
  assert.deepEqual(splitTop('a{x ~> y ~> z}, b'), ['a{x ~> y ~> z}', 'b']);
  assert.deepEqual(splitTop('a <-> b, c'), ['a <-> b', 'c'], 'a two-way arrow opens with < and closes with >');
  assert.deepEqual(splitTop('<person~>home, b'), ['<person~>home', 'b'], 'a mark before the > leaves it closing its <');
  assert.deepEqual(splitArrows('a{x -> y -> z} -> b'), ['a{x -> y -> z}', 'b']);
});

test('tight container crawls split on top-level dots without touching qualified names or charges', () => {
  const crawl = formOf('{prepare}.{evolve[t]}.{measure}');
  assert.deepEqual(crawl, {
    kind: 'path',
    items: ['{prepare}', '{evolve[t]}', '{measure}'],
    join: '.',
  });
  assert.equal(captionOf('', crawl), '{prepare}.{evolve[t]}.{measure}');
  assert.deepEqual(formOf('(manifold){ ~chart_u; ~chart_v }.<atlas>'), {
    kind: 'path',
    items: ['(manifold){ ~chart_u; ~chart_v }', '<atlas>'],
    join: '.',
  });
  assert.equal(formOf('spw.quest{guide}').kind, 'line');
  assert.equal(formOf('boon.bone {flux, circulation}<conservation>').kind, 'line');
  assert.notEqual(formOf('He left (early). She stayed (late)').kind, 'path');
});

test('outer ~ compounds keep precedence over ~> paths and . crawls on their sides', () => {
  assert.equal(formOf('{prepare} ~> {measure} ~ <outcome>').kind, 'line');
  assert.equal(formOf('a ~ [ket] ~> [bra]').kind, 'line');
});

test('isBlockForm recognizes scene-led expressions alongside other containers', () => {
  assert.equal(isBlockForm('(chart)patch'), true);
  assert.equal(isBlockForm('(rehearsal)'), true);
  assert.equal(isBlockForm('{prepare}.{measure}'), true);
  assert.equal(isBlockForm('plain'), false);
});

test('left to right after a container is nested access, each step inside the one before', () => {
  assert.deepEqual(formOf('spwashi[29].count'), { kind: 'path', items: ['spwashi[29]', 'count'], join: '.' });
  assert.ok(isAccessPath(formOf('spwashi[29].count')));
  assert.ok(isAccessPath(formOf('home{a}.b.c?')));
  assert.ok(!isAccessPath(formOf('{prepare}.{measure}')), 'stages that are each a container stay a crawl');
  assert.equal(formOf('spw.quest{guide}').kind, 'line', 'a dotted name before its container is one word');
  assert.equal(formOf('home{a}.b c').kind, 'line', 'a step is one name, not a phrase');
  assert.equal(captionOf('', formOf('spwashi[29].count')), 'spwashi[29].count');
});

test('-> is a flow between what it connects, and binds loosest', () => {
  assert.deepEqual(formOf('x -> y'), { kind: 'path', items: ['x', 'y'], join: '->' });
  assert.deepEqual(formOf('=seed{rain} -> ~ -> !'), { kind: 'path', items: ['=seed{rain}', '~', '!'], join: '->' });
  assert.equal(captionOf('', formOf('x->y')), 'x -> y');
  assert.equal(formOf('a ~ b -> c').kind, 'line', 'a side that is a join keeps the line a line');
  assert.equal(formOf('a <-> b').kind, 'line');
  assert.equal(formOf('x<a -> b>').kind, 'line', 'an arrow inside a pair is the pair\'s');
  assert.equal(formOf('-> y').kind, 'line', 'an arrow needs something on each side');
  assert.deepEqual(splitArrows('a{b ~> c} -> d'), ['a{b ~> c}', 'd']);
});

test('workbench numeric forms get a scalar seat, including ranges and ratios', () => {
  for (const value of ['20..40USD', '3/4', '20 ± 3', '75%', '-12USD']) {
    assert.equal(formOf(value).kind, 'scalar', value);
  }
  assert.notEqual(formOf('2026-12-18').kind, 'scalar');
});

test('a list in brackets with no mark before it is a set, and two lists joined are not one', () => {
  assert.deepEqual(formOf('[teal, jade, plum]'), { kind: 'set', marks: '', items: ['teal', 'jade', 'plum'], register: '' });
  assert.deepEqual(formOf('[plan.sibling, [two, three], a{b, c}]').items, ['plan.sibling', '[two, three]', 'a{b, c}']);
  assert.equal(captionOf('', formOf('[teal, jade]')), '[teal, jade]');
  assert.deepEqual(formOf('used_by: [garden, kitchen]').value, '[garden, kitchen]');
  for (const line of ['[care]', '[care]{soil, rain}', '[a][b]', '[a, b]{c}']) assert.equal(formOf(line).kind, 'line', line);
  assert.deepEqual(formOf('[a, b] ~> [c, d]').items, ['[a, b]', '[c, d]']);
});

test('2026.12.27 readLineGroups keeps paired concentric shells and three-group chamber crawls whole', async () => {
  const { parse, readLineGroups, readPairedShells, reverseShells } = await import('../src/js/vendor/spw-reader/reader.min.js');
  const paired = '<({[a]})>,{[(<&>)]}';
  assert.deepEqual(formOf(paired), { kind: 'path', items: ['<({[a]})>', '{[(<&>)]}'], join: ',' });
  assert.equal(captionOf('', formOf(paired)), paired);
  const seq = parse(paired, { eventPolicy: 'none' }).ast.expression;
  assert.equal(readPairedShells(seq).peers.length, 2);
  const rev = reverseShells(paired, seq, 0);
  assert.equal(rev.after, '[{(<a>)}],{[(<&>)]}');

  const crawl = '{ #>seal ~ ^tray }.{ ~loom ~> .field & ^vessel }.{ @reticle & *rack & !cabinet }<field>';
  const crawlForm = formOf(crawl);
  assert.equal(crawlForm.kind, 'path');
  assert.equal(crawlForm.join, '.');
  assert.deepEqual(crawlForm.items, ['{ #>seal ~ ^tray }', '{ ~loom ~> .field & ^vessel }', '{ @reticle & *rack & !cabinet }<field>']);
  const groups = readLineGroups(crawl);
  assert.equal(groups.groups.length, 3);
  assert.equal(groups.rest, '');
});

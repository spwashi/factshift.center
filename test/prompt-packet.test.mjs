import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { parse } from '../src/js/vendor/spw-reader/reader.min.js';
import {
  buildPromptPacket,
  cockpitExpression,
  composeAnatomyExpressions,
  formatAnatomyGlossary,
  getAnatomyComponent,
  INTERFACE_ANATOMY,
  pivotAnatomyExpression,
} from '../src/ts/spw/prompt-packet.ts';

test('all nine metaphysical operads parse cleanly with zero spw-reader issues', () => {
  assert.equal(INTERFACE_ANATOMY.length, 9);
  for (const item of INTERFACE_ANATOMY) {
    assert.ok(item.metaphysicalName.startsWith('The '));
    assert.ok(item.pivotModes.length >= 3, `${item.id} needs >= 3 pivot modes`);
    assert.ok(item.pivotLenses.length >= 3, `${item.id} needs >= 3 pivot lenses`);
    const parsed = parse(item.expression);
    assert.equal(parsed.success, true, `${item.id} failed parse: ${item.expression}`);
    assert.equal(parsed.issues?.length ?? 0, 0, `${item.id} had parse issues`);
    assert.equal(getAnatomyComponent(item.id)?.metaphysicalName, item.metaphysicalName);
  }
  const cockpitParsed = parse(cockpitExpression('parlour'));
  assert.equal(cockpitParsed.success, true);
  assert.equal(cockpitParsed.issues?.length ?? 0, 0);
  assert.equal(getAnatomyComponent('cockpit'), undefined);
});

test('pivoted and composed operad payloads parse cleanly across all four algebraic joins', () => {
  const vessel = getAnatomyComponent('folded-vessels');
  const loom = getAnatomyComponent('syntax-loom');
  assert.ok(vessel && loom);

  const pivoted = pivotAnatomyExpression(vessel, {
    mode: 'folded',
    lens: 'still',
    payloadTerms: ['resin', 'cicada'],
  });
  assert.match(pivoted, /^\^vessel\[folded\]\{.*\*payload\{ resin, cicada \}\s*\}<still>$/);
  assert.equal(parse(pivoted).success, true);

  for (const join of ['~>', '&', '~', 'crawl']) {
    const composed = composeAnatomyExpressions(loom.expression, pivoted, join);
    const result = parse(composed);
    assert.equal(result.success, true, `join ${join} failed parse: ${composed}`);
    assert.equal(result.issues?.length ?? 0, 0);
  }
});

test('.spw/surfaces/anatomy.spw parses cleanly with zero recovery issues', () => {
  const source = readFileSync(new URL('../.spw/surfaces/anatomy.spw', import.meta.url), 'utf8');
  const result = parse(source);
  assert.equal(result.success, true);
  assert.equal(result.issues?.length ?? 0, 0);
});

test('midjourney target composes a visual seed prompt that honors scene mood and still mode', () => {
  const packet = buildPromptPacket(
    {
      line: 'spwashi@home{ software, art ~> print }<tradition>',
      nodes: ['spwashi', 'home', 'software', 'art', 'print'],
      selectedNodes: ['art'],
      openVessels: 2,
      foldedVessels: 1,
      scene: 'parlour',
      labelsHidden: true,
    },
    { target: 'midjourney', focus: 'cockpit', aspectRatio: '16:9', imageWeight: 1.8 },
  );

  assert.equal(packet.target, 'midjourney');
  assert.match(packet.prompt, /2 open recessed vessels and 1 folded card vessel/);
  assert.match(packet.prompt, /parlour/);
  assert.match(packet.prompt, /focal emphasis on art/);
  assert.match(packet.prompt, /no legible lettering/i);
  assert.match(packet.prompt, /--ar 16:9 --iw 1\.8$/);
});

test('gpt-concept target pivots mode/lens and composes a partner operad cleanly', () => {
  const packet = buildPromptPacket(
    {
      line: '?[wonder]{ resin, cicada }',
      nodes: ['wonder', 'resin', 'cicada'],
      openVessels: 1,
      foldedVessels: 0,
      scene: 'hall',
    },
    {
      target: 'gpt-concept',
      focus: 'folded-vessels',
      mode: 'folded',
      lens: 'still',
      partner: 'drafting-field',
      join: 'crawl',
    },
  );

  assert.equal(packet.label, '*concept_art · ^vessel {}.{ } .field');
  assert.match(packet.spwExpression, /^\{\s*\^vessel\[folded\].*\}\.\{\s*\.field\[gravitational\]/);
  assert.equal(parse(packet.spwExpression).success, true);
  assert.match(packet.prompt, /Scholarly Spw design basis:/);
  assert.match(packet.prompt, /open ~ folded/);
  assert.match(packet.prompt, /hall/);
});

test('spw-prompt target emits a scholarly parse-verified Spw block with typed measures and pivots', () => {
  const packet = buildPromptPacket(
    {
      line: '^world{ history; cast }',
      nodes: ['world', 'history', 'cast'],
      selectedNodes: ['cast'],
      openVessels: 1,
      foldedVessels: 2,
      scene: 'carnival',
      palette: 'operator',
      labelsHidden: false,
    },
    { target: 'spw-prompt', focus: 'syntax-loom', mode: 'compare', lens: 'grammar' },
  );

  assert.match(packet.prompt, /^\^prompt\[syntax-loom\]\{/);
  assert.match(packet.prompt, /expression = ~loom\[compare\]/);
  assert.match(packet.prompt, /%nodes \{ kind = "objective"; value = 3; unit = "nodes" \}/);
  assert.match(packet.prompt, /~pivots\{ modes: #\[weave, compare, outline\]/);
  assert.equal(parse(packet.prompt).success, true, `emitted .spw prompt failed parse:\n${packet.prompt}`);
});

test('formatAnatomyGlossary emits all nine live operad expressions cleanly', () => {
  const glossary = formatAnatomyGlossary();
  assert.equal(glossary.split('\n').length, 9);
  assert.match(glossary, /#>seal\[sovereign\]/);
  assert.match(glossary, /!cabinet\[indexed\]/);
});

test('portrait render follows the material choices on the stage', () => {
  const { prompt } = buildPromptPacket(
    { line: 'loom', nodes: ['loom'], table: 'focus', under: { slips: 'glass', edges: 'brass', frame: 'mat' } },
    { target: 'midjourney', focus: 'drafting-field', aspectRatio: '9:16' },
  );
  assert.match(prompt, /teal glass beads.*brass wires.*fitted mat/);
  assert.match(prompt, /--ar 9:16/);
  assert.doesNotMatch(prompt, /thin film/);
});

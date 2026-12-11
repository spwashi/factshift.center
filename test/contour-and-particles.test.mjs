import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  isOperationalParticle,
  nodePhysicalRole,
  orientOperationalParticles,
} from '../src/ts/simulation/particle-orientation.ts';
import {
  createContourMemory,
  expandContourNode,
  inferContour,
} from '../src/ts/memory/contour-memory.ts';
import { parse, SPW_PARSER_BUILD } from '../src/js/vendor/spw-reader/reader.min.js';
import readerRelease from '../src/js/vendor/spw-reader/release.json' with { type: 'json' };

const CONTOUR_SURFACE = [
  '#>contour_field',
  '^concept[summary]{',
  '  ~#claim: "one node unfolds into parts"',
  '  evidence: ~"#signals"',
  '  target: @inference',
  '}',
  'signals{ drift: 0.2 }',
  '?inference[open]{ cue: @signals }',
].join('\n');

test('the vendored reader matches its release and preserves contour tokens', () => {
  const reader = readFileSync(new URL('../src/js/vendor/spw-reader/reader.min.js', import.meta.url));
  assert.equal(SPW_PARSER_BUILD.commit, readerRelease.workbench_revision.slice(0, 12));
  assert.equal(SPW_PARSER_BUILD.release, readerRelease.release);
  assert.equal(reader.length, readerRelease.bytes);
  assert.equal(createHash('sha256').update(reader).digest('hex'), readerRelease.sha256);

  const glued = parse('#>contour_field->inference', { eventPolicy: 'none' });
  assert.equal(glued.success, true);
  assert.deepEqual(
    glued.tokens.filter(t => t.type !== 'WHITESPACE' && t.type !== 'EOF').map(t => [t.type, t.value]),
    [['PARTICLE', '#>contour_field'], ['CONNECTOR', '->'], ['IDENTIFIER', 'inference']],
  );

  for (const word of ['true-story', 'false-positive']) {
    const res = parse(`${word}[draft]{note}`, { eventPolicy: 'none' });
    assert.equal(res.success, true, word);
    assert.equal(res.tokens[0].type, 'IDENTIFIER', word);
    assert.equal(res.tokens[0].value, word);
  }

  const bare = parse('~#', { eventPolicy: 'none' });
  assert.equal(bare.tokens[0].type, 'ANNOTATION');
});

test('operational particles classify distinctly from labeled nodes', () => {
  assert.equal(nodePhysicalRole({ name: '#>contour_field' }), 'anchor-particle');
  assert.equal(nodePhysicalRole({ name: '#!focus' }), 'focus-particle');
  assert.equal(nodePhysicalRole({ name: '#:lens' }), 'lens-particle');
  assert.equal(nodePhysicalRole({ name: '~#claim' }), 'stance-particle');
  assert.equal(nodePhysicalRole({ name: '^', mark: '^' }), 'act-particle');
  assert.equal(nodePhysicalRole({ name: 'concept', mark: '^' }), 'labeled');
  assert.equal(isOperationalParticle({ name: '~#claim' }), true);
  assert.equal(isOperationalParticle({ name: 'signals' }), false);
});

test('operational particles orient with asymmetric physical relationships against labeled nodes', () => {
  // #> anchor grounds linked labeled node below it; #: lens frames laterally left; ~# stance orbits beside without moving host.
  const anchor = { id: 'a', name: '#>field', x: 0, y: 0, vx: 0, vy: 0 };
  const noun = { id: 'n', name: 'concept', x: 0, y: 0, vx: 0, vy: 0 };
  const lens = { id: 'l', name: '#:lens', x: 0, y: 0, vx: 0, vy: 0 };
  const stance = { id: 's', name: '~#claim', x: 0, y: 0, vx: 0, vy: 0 };
  const links = [
    { source: 'a', target: 'n' },
    { source: 'l', target: 'n' },
    { source: 's', target: 'n' },
  ];
  orientOperationalParticles([anchor, noun, lens, stance], links, 1, { x: 0, y: 0 });
  assert.ok(noun.vy > 0, 'labeled node settles below its #> anchor');
  assert.ok(lens.vx < 0, '#: lens frames laterally to the left of its labeled node');
  assert.ok(stance.vx > 0 && stance.vy < 0, '~# stance orbits as a close gloss satellite beside its noun');

  // Bare act particle bridges between two labeled endpoints.
  const left = { id: 'p1', name: 'premise', x: -100, y: 0, vx: 0, vy: 0 };
  const right = { id: 'p2', name: 'result', x: 100, y: 0, vx: 0, vy: 0 };
  const bridge = { id: 'op', name: '~>', mark: '~', x: 0, y: 80, vx: 0, vy: 0 };
  orientOperationalParticles([left, right, bridge], [{ source: 'p1', target: 'op' }, { source: 'op', target: 'p2' }], 1, { x: 0, y: 0 });
  assert.ok(bridge.vy < 0, 'bare act particle is drawn toward the midpoint between its labeled endpoints');
});

test('contour inference reads references, notes, anchors, and children with minimal parses', () => {
  const info = inferContour(CONTOUR_SURFACE, 'concept');
  assert.ok(info);
  assert.equal(info.scene?.anchor, 'contour_field');
  assert.ok(info.edges.some(e => e.kind === 'anchored_by' && e.from === '#>contour_field'));
  assert.ok(info.edges.some(e => e.kind === 'annotated_by' && e.label === '~#claim'));
  assert.ok(info.edges.some(e => e.kind === 'refers' && e.to === 'signals'));
  assert.ok(info.edges.some(e => e.kind === 'refers' && e.to === 'inference'));
  assert.match(info.summary, /parts/);
});

test('contour memory turns one node into many along slots and reduces back to a lossless summary card', () => {
  const memory = createContourMemory();

  // Expand concept into its ~# stance note and [summary] frame particles.
  const modeExp = memory.expand(CONTOUR_SURFACE, 'concept', 'mode', { x: 10, y: 20 });
  assert.ok(modeExp);
  assert.equal(modeExp.spawnedNodes.length, 2);
  assert.ok(modeExp.spawnedNodes.some(n => n.name === '~#claim'));
  assert.ok(modeExp.spawnedNodes.some(n => n.name === '#:summary'));
  assert.deepEqual(parse(modeExp.record.card).errors, []);
  assert.equal(memory.depthOf('concept'), 1);

  // Expand concept along its written references (concept .>).
  const refExp = memory.expand(CONTOUR_SURFACE, 'concept', 'concept', { x: 10, y: 20 });
  assert.ok(refExp);
  assert.equal(refExp.spawnedNodes.length, 2);
  assert.equal(memory.depthOf('concept'), 2);
  assert.equal(memory.isStale(CONTOUR_SURFACE, refExp.record.id), false);

  // Editing the concept body marks the kept expansion stale via its body hash.
  const edited = CONTOUR_SURFACE.replace('one node unfolds into parts', 'edited claim');
  assert.equal(memory.isStale(edited, refExp.record.id), true);

  // Reduce back to a single fluent summary node.
  const reduced = memory.reduce(CONTOUR_SURFACE, refExp.record.id, { x: 10, y: 20 });
  assert.ok(reduced);
  assert.equal(reduced.removedNodeIds.length, 2);
  assert.deepEqual(parse(reduced.card).errors, []);
  assert.equal(memory.depthOf('concept'), 1);

  // Direct pure helper expands opened parts (`key{`) cleanly too.
  const opened = expandContourNode(CONTOUR_SURFACE, 'concept', 'opened');
  assert.ok(opened && opened.spawnedNodes.length === 3);

  // Contour memory caches the surface PartTable across repeated operations on the same source.
  const cachedMemory = createContourMemory();
  const first = cachedMemory.expand(CONTOUR_SURFACE, 'concept', 'mode', { x: 0, y: 0 });
  const second = cachedMemory.expand(CONTOUR_SURFACE, 'concept', 'concept', { x: 0, y: 0 });
  assert.ok(first && second);
  assert.equal(second.parses, 0, 'reusing cached PartTable avoids re-parsing the same part');
  assert.deepEqual(cachedMemory.stale(CONTOUR_SURFACE), []);
  assert.equal(cachedMemory.stale(edited).length, 2);
  assert.ok(first.compiled.length >= 1, 'expandContour returns compiled parts for runtime part-memory');
  assert.ok(reduced.compiled.length >= 1, 'reduceContour returns compiled parts for runtime part-memory');

  // Zero-parse hashOf via cached partTableOf checks staleness without paying a parse.
  const freshMemory = createContourMemory();
  const table = freshMemory.partTableOf(CONTOUR_SURFACE);
  const hash = table.hashOf('concept');
  assert.equal(typeof hash, 'string');
  assert.equal(table.parses, 0, 'PartTable.hashOf incurs zero parses');
  assert.equal(table.hashOf('missing'), null);
});

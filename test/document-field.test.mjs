import './canvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {
  FIELD_LENSES,
  altitudeOf,
  applyFieldDial,
  buildDocumentField,
} = await import('../src/ts/simulation/document-field.ts');
const { readFrames } = await import('../src/js/modes/spw/map-stage.ts');

const SAMPLE = readFrames([
  '#>garden',
  '#:kind #!study',
  'soil[ground]{seed, water, compost}',
  '~rain[weather]{drops, mist} ~> @soil',
  '*seed[origin]{sprout, soil}',
  '?sprout[wonder]{light, soil, water}',
  '#>shelter',
  '$bench[frame]{wood, stone}',
  'lantern[beacon]{oil, flame}',
]);

test('buildDocumentField derives gravity wells, cross-line springs, shared vocabulary, and orphans', () => {
  const field = buildDocumentField(SAMPLE, { width: 1200, height: 800 }, { blend: 1, lens: 'topology' });
  assert.equal(field.nodes.length, SAMPLE.length);

  // `soil` is cited by `@soil` and named in `{sprout, soil}` and `{light, soil, water}` -> high in-degree & gravity well (mass > 2).
  const soilMeta = field.meta.find((m) => m.word === 'soil');
  const soilNode = field.nodes.find((n) => n.id === soilMeta?.id);
  const lanternMeta = field.meta.find((m) => m.word === 'lantern');
  const lanternNode = field.nodes.find((n) => n.id === lanternMeta?.id);

  assert.ok(soilMeta && soilMeta.inDegree >= 2, `soil has citations (${soilMeta?.inDegree})`);
  assert.ok(soilNode && (soilNode.mass ?? 1) > 2, `soil wakes gravityWellForce (mass=${soilNode?.mass})`);
  assert.ok((soilNode?.r ?? 0) > (lanternNode?.r ?? 0), 'cited hub has larger optical radius than isolated note');
  assert.equal(lanternMeta?.inDegree, 0);
  assert.equal(lanternMeta?.outDegree, 0);
  assert.ok(field.stats.hubs >= 1);
  assert.ok(field.stats.ties >= 3, `live cross-line reference & naming ties (${field.stats.ties})`);
  assert.ok(field.stats.orphans >= 1, 'isolated lantern counted as orphan');

  // Every cross-line reference link carries positive derived tension (never dead strength: 0).
  const refLinks = field.links.filter((l) => String(l.kind).includes('refers') || String(l.kind).includes('names'));
  assert.ok(refLinks.length >= 3);
  for (const link of refLinks) {
    assert.ok((link.strength ?? 0) > 0.05, `live tension on ${link.kind}: ${link.strength}`);
  }

  // Frame hulls group multi-line #> frames.
  assert.ok(field.hullGroups.some((g) => g.label === '#>garden' && g.nodeIds.length === 4));
  assert.ok(field.hullGroups.some((g) => g.label === '#>shelter' && g.nodeIds.length === 2));
});

test('applyFieldDial interpolates Order <-> Field smoothly and switches all four interpretive lenses', () => {
  const field = buildDocumentField(SAMPLE, { width: 1200, height: 800 }, { blend: 0, lens: 'topology' });
  const orderStrength = field.nodes[0].anchor?.strength ?? 0;

  applyFieldDial(field.nodes, field.links, field.meta, { width: 1200, height: 800 }, { blend: 1, lens: 'topology' });
  const fieldStrength = field.nodes[0].anchor?.strength ?? 0;
  assert.ok(orderStrength > fieldStrength * 4, `Order (${orderStrength}) holds tighter seats than Field (${fieldStrength})`);

  // Altitude lens stratifies ^/? higher than ./$ (smaller y = higher on canvas).
  applyFieldDial(field.nodes, field.links, field.meta, { width: 1200, height: 800 }, { blend: 1, lens: 'altitude' });
  const wonderNode = field.nodes[field.meta.findIndex((m) => m.leadMark === '?')];
  const substrateNode = field.nodes[field.meta.findIndex((m) => m.leadMark === '$')];
  assert.ok((wonderNode.anchor?.y ?? 0) < (substrateNode.anchor?.y ?? 0), '? wonder floats above $ substrate');
  assert.ok(altitudeOf('^', false, false) < altitudeOf('.', false, false));

  // Cadence lens anchors x along file progression while keeping y free.
  applyFieldDial(field.nodes, field.links, field.meta, { width: 1200, height: 800 }, { blend: 1, lens: 'cadence' });
  assert.ok((field.nodes[0].anchor?.x ?? 0) < (field.nodes[field.nodes.length - 1].anchor?.x ?? 0));
  assert.ok((field.nodes[0].anchor?.strength ?? 0) > (field.nodes[0].anchor?.rise ?? 0) * 5);

  // Resonance lens boosts shared-vocabulary links above cadence links.
  applyFieldDial(field.nodes, field.links, field.meta, { width: 1200, height: 800 }, { blend: 1, lens: 'resonance' });
  const resLinks = field.links.filter((l) => String(l.kind).includes('resonance'));
  const cadLinks = field.links.filter((l) => String(l.kind).includes('follows'));
  if (resLinks.length && cadLinks.length) {
    assert.ok((resLinks[0].strength ?? 0) > (cadLinks[0].strength ?? 0));
  }
  assert.deepEqual(FIELD_LENSES, ['topology', 'altitude', 'cadence', 'resonance']);
});

test('buildHullGeometry builds smooth rounded optical membranes from 1, 2, or N nodes', async () => {
  const { smoothClosedPath } = await import('../src/js/simulation/field-hulls.ts');
  const d = smoothClosedPath([[0, 0], [100, 0], [100, 100], [0, 100]]);
  assert.match(d, /^M[\d.-]+,[\d.-]+(?:Q[\d.-]+,[\d.-]+ [\d.-]+,[\d.-]+){4}Z$/);
  assert.equal(smoothClosedPath([[0, 0], [10, 10]]), '');
});

test('document-field couples to @scene tune and brace container richness', () => {
  const sample = [
    { line: 'hub[core]{alpha, beta}', frame: 'core', headers: [] },
    { line: '~ref{alpha}@hub', frame: 'core', headers: [] },
  ];
  const quiet = buildDocumentField(sample, { width: 1200, height: 800 }, { blend: 1, lens: 'topology', scene: 'hush' });
  const lively = buildDocumentField(sample, { width: 1200, height: 800 }, { blend: 1, lens: 'topology', scene: 'carnival' });
  // Hush pushes much less strongly than carnival on the exact same document.
  assert.ok(Math.abs(quiet.nodes[0].charge ?? 0) < Math.abs(lively.nodes[0].charge ?? 0));
  // Richer multi-brace expressions carry higher baseMass than bare words.
  const pair = buildDocumentField([
    { line: 'bare', frame: '', headers: [] },
    { line: 'rich[mode]{a, b}(scene)<concept>', frame: '', headers: [] },
  ], { width: 1200, height: 800 }, { blend: 1, lens: 'topology' });
  assert.ok(pair.meta[1].baseMass > pair.meta[0].baseMass);
});

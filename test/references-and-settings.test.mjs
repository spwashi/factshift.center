import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractReferences,
  linkNodeReferences,
  REFERENCE_PULL,
  resolveReferenceNode,
} from '../src/ts/simulation/references.ts';
import { pullOf } from '../src/js/simulation/edges/relations.ts';
import {
  DEFAULT_CANVAS_SETTINGS,
  formatCanvasSettingsDoc,
  formatCanvasSettingsLine,
  formatSettingsPatch,
  formatSettingsProblems,
  isSettingsSource,
  mergeCanvasSettings,
  parseSettingsDocument,
} from '../src/ts/memory/settings-doc.ts';

test('extractReferences captures @perspective, ~"#anchor", ~#anchor, ~"path", and slot selectors while ignoring prose quotes', () => {
  const refs = extractReferences('cue: @signals, link: ~"#entry", note: ~#claim, file: ~"./seed.spw", proj: concept.>, text: "email@example.com"');
  assert.deepEqual(
    refs.map(ref => [ref.kind, ref.target, ref.slot ?? null]),
    [
      ['anchor', 'entry', null],
      ['path', './seed.spw', null],
      ['anchor', 'claim', null],
      ['perspective', 'signals', null],
      ['selector', 'concept', 'concept'],
    ],
  );
});

test('linkNodeReferences ties references to structural owners and deduplicates existing links', () => {
  const nodes = [
    { id: 'a:word', name: '^signals', kind: 'anatomy + word' },
    { id: 'a:part0', name: 'signals', kind: 'anatomy + part' },
    { id: 'b:part0', name: 'target: @signals', kind: 'anatomy + part' },
    { id: 'b:part1', name: 'see: ~"#signals"', kind: 'anatomy + part' },
    { id: 'b:part2', name: 'ext: ~"./other.spw"', kind: 'anatomy + part' },
  ];
  const links = linkNodeReferences(nodes);
  assert.equal(links.length, 2);
  assert.equal(links[0].source, 'b:part0');
  assert.equal(links[0].target, 'a:word', 'prefers word owner over part');
  assert.equal(links[0].colorindex, 7);
  assert.equal(links[0].refText, '@signals');
  assert.equal(links[1].source, 'b:part1');
  assert.equal(links[1].target, 'a:word');
  assert.equal(links[1].colorindex, 12);

  // Deduplicates when link already exists.
  const deduped = linkNodeReferences(nodes, links);
  assert.equal(deduped.length, 0);

  const hit = resolveReferenceNode({ kind: 'perspective', raw: '@signals', target: 'signals' }, nodes, 'b:part0');
  assert.equal(hit?.id, 'a:word');
});

test('a written reference reads as the reading asks: drawn shows it, near pulls, hidden draws none', () => {
  const nodes = [
    { id: 'a:word', name: 'signals', kind: 'anatomy + word' },
    { id: 'a:part0', name: 'cue: @signals', kind: 'anatomy + part' },
  ];
  const [drawn] = linkNodeReferences(nodes);
  const [near] = linkNodeReferences(nodes, [], 'anatomy', 8, 'near');
  assert.equal(drawn.strength, REFERENCE_PULL.drawn);
  assert.equal(pullOf(drawn).strength, 0, 'drawn: a line, not a force');
  assert.ok(pullOf(near).strength > 0 && pullOf(near).distance > 0, 'near: a pull, to a tie\'s length');
  assert.equal(pullOf(near).dash, pullOf(drawn).dash, 'drawn the same either way');
  assert.deepEqual(linkNodeReferences(nodes, [], 'anatomy', 8, 'hidden'), []);
  assert.equal(pullOf({ source: 'a', target: 'b', kind: 'anatomy + refers', strength: 0 }).strength, 0, 'a map tie keeps its cells in place');
});

test('depth and references read from a settings line and round-trip', () => {
  const { patch, problems } = parseSettingsDocument('^reading{ =depth[two] =references[near] }');
  assert.equal(problems.length, 0);
  assert.equal(patch.depth, 'two');
  assert.equal(patch.references, 'near');
  assert.equal(parseSettingsDocument('^reading{ =depth[deep] }').problems[0].problem, 'not_a_choice');
  assert.equal(formatSettingsPatch({ depth: 'one', references: 'hidden' }), 'depth one · references hidden');
});

test('isSettingsSource recognizes ^canvas and #:settings documents without hijacking ordinary expressions', () => {
  assert.equal(isSettingsSource('^canvas{ =scene[parlour] =palette[resonance] }'), true);
  assert.equal(isSettingsSource('^palette{ =contrast[high] }'), true);
  assert.equal(isSettingsSource('#:settings\n^canvas{ =scene[hall] }'), true);
  assert.equal(isSettingsSource('stage{ =layout[stack] }'), true);

  // Ordinary canvas lines stay ordinary lines.
  assert.equal(isSettingsSource('garden{ seed, water }'), false);
  assert.equal(isSettingsSource('stage{ actor, lamp }'), false);
  assert.equal(isSettingsSource('?inference[open]{ cue: @signals }'), false);
});

test('parseSettingsDocument resolves word stops, numeric overrides in written order, and device-conditional blocks', () => {
  const doc = [
    '#:settings',
    '// Shared defaults',
    '^canvas{ =scene[parlour] =spacing[wide] %charge[-75] =flow[thick] }',
    '^palette{ =palette[resonance] =layout[row] =contrast[high] }',
    '^memory{ %maxCells[96] %maxCost[1024] }',
    '^canvas[phone]{ =layout[stack] =spacing[close] }',
    '^canvas[desktop]{ =layout[row] }',
    '^canvas[coarse]{ =contrast[high] }',
  ].join('\n');

  const onPhone = parseSettingsDocument(doc, { device: 'phone', coarse: true });
  assert.equal(onPhone.problems.length, 0);
  assert.equal(onPhone.patch.scene, 'parlour');
  assert.equal(onPhone.patch.charge, -15, 'phone block overrides base charge');
  assert.equal(onPhone.patch.layout, 'stack', 'phone block overrides layout');
  assert.equal(onPhone.patch.palette, 'resonance');
  assert.equal(onPhone.patch.contrast, 'high');
  assert.equal(onPhone.patch.maxCells, 96);
  assert.equal(onPhone.patch.maxCost, 1024);
  assert.deepEqual(onPhone.skippedBlocks, ['^canvas[desktop]']);

  const onDesktop = parseSettingsDocument(doc, { device: 'desktop', coarse: false });
  assert.equal(onDesktop.patch.charge, -75, 'numeric %charge after =spacing[wide] wins');
  assert.equal(onDesktop.patch.layout, 'row');
  assert.deepEqual(onDesktop.skippedBlocks, ['^canvas[phone]', '^canvas[coarse]']);
});

test('parseSettingsDocument surfaces unknown words, invalid choices, and clamped numbers without silent drops', () => {
  const result = parseSettingsDocument(
    '^canvas{ =scene[moon] %charge[-9999] =mystery[yes] }',
    { device: 'desktop' },
  );
  assert.equal(result.patch.scene, undefined);
  assert.equal(result.patch.charge, -600, 'clamped to range floor');
  const kinds = result.problems.map(issue => issue.problem);
  assert.ok(kinds.includes('not_a_choice'));
  assert.ok(kinds.includes('clamped'));
  assert.ok(kinds.includes('unknown_word'));
  const text = formatSettingsProblems(result.problems);
  assert.match(text, /scene: invalid "moon"/);
  assert.match(text, /charge clamped/);
  assert.match(text, /unknown mystery/);
});

test('axis inertia uses the document base when a device override no longer matches', () => {
  const base = '^canvas{ =inertia[rows] }';
  const override = '^canvas[phone]{ =inertia[role] }';
  const document = `#:settings\n${base}\n${override}`;
  assert.equal(parseSettingsDocument(document, { device: 'phone' }).patch.inertia, 'role');
  assert.equal(parseSettingsDocument(document, { device: 'desktop' }).patch.inertia, 'rows');
  assert.equal(parseSettingsDocument(override, { device: 'desktop' }).patch.inertia, 'off');
  assert.equal(parseSettingsDocument('^canvas{ =nested[softer] }').patch.inertia, undefined);
  assert.equal(parseSettingsDocument('^canvas{ =inertia[diagonal] }').problems[0].problem, 'not_a_choice');
  assert.equal(formatSettingsPatch({ inertia: 'columns' }), 'inertia columns');
});

test('settings lines and multi-section .spw documents round-trip cleanly via writeSettingsLine', () => {
  const custom = mergeCanvasSettings(
    { ...DEFAULT_CANVAS_SETTINGS },
    {
      scene: 'hall',
      charge: -100,
      drag: 0.35,
      centering: 0.2,
      linkPull: 2,
      inertia: 'columns',
      labels: false,
      particles: true,
      nested: 'softer',
      depth: 'two',
      references: 'near',
      layout: 'compact',
      palette: 'resonance',
      contrast: 'high',
      table: 'husk',
      frame: 'mat',
      patchwork: 'print',
      lines: 'raked',
      type: 'book',
      slips: 'paper',
      marks: 'words',
      maxCells: 128,
      maxCost: 1536,
    },
  );
  const line = formatCanvasSettingsLine(custom);
  const reparsedLine = parseSettingsDocument(line, { device: 'desktop' });
  assert.equal(reparsedLine.problems.length, 0);
  assert.deepEqual(mergeCanvasSettings({ ...DEFAULT_CANVAS_SETTINGS }, reparsedLine.patch), custom);

  const doc = formatCanvasSettingsDoc(custom);
  assert.ok(doc.startsWith('#:settings\n'));
  const reparsedDoc = parseSettingsDocument(doc, { device: 'desktop' });
  assert.equal(reparsedDoc.problems.length, 0);
  assert.deepEqual(mergeCanvasSettings({ ...DEFAULT_CANVAS_SETTINGS }, reparsedDoc.patch), custom);

  const receipt = formatSettingsPatch({ scene: 'hall', charge: -100, palette: 'resonance' });
  assert.equal(receipt, 'scene hall · spacing wide · palette resonance');
});

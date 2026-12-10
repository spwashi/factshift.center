import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEdgeScrub, scrubIndexForDelta } from '../src/js/ui/edge-scrub.ts';

// The tool ids the app produces (DEFAULT_MODE_ORDER in src/js/spwashi/interface.ts).
const baseModes = ['reflex', 'color', 'map', 'filter', 'node', 'query', 'debug', 'story', 'spw'];

// Cards as tool-steps.ts railCards reads them: names, controls in reading order, and where the hand is.
const nodeCards = [
  { name: 'make', controls: ['add', 'names'] },
  { name: 'select', controls: ['all', 'none', 'invert'], current: true, currentControl: 1 },
  { name: 'arrange', controls: ['circle', 'grid'] },
];

test('edge-scrub maps [...] menu to families on left and family verbs on right', () => {
  const snap = {
    activeMenu: 'hotkey',
    openMode: '',
    modeOrder: baseModes,
    hotkeyRows: [
      { family: 'selection', label: 'selection', spw: '@selection', active: true },
      { family: 'transport', label: 'transport', spw: '~transport' },
    ],
    activeHotkeyFamily: 'selection',
    activeHotkeyMembers: [
      { family: 'selection', key: 'all', label: 'Select all', spw: '@sel[all]', active: true },
      { family: 'selection', key: 'clear', label: 'Clear', spw: '@sel[none]' },
      { family: 'selection', key: 'invert', label: 'Invert', spw: '@sel[!]' },
    ],
  };

  const left = resolveEdgeScrub(snap, 'left');
  assert.equal(left.plane, 'where · menu:[…] · families');
  assert.equal(left.stops.length, 2);
  assert.equal(left.stops[0].action.kind, 'select-hotkey-row');

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, 'how · [selection] · verbs');
  assert.equal(right.stops.length, 3);
  assert.equal(right.stops[2].action.kind, 'select-hotkey-verb');
});

test('edge-scrub maps the open color tool to modes on left and swatches on right', () => {
  const snap = {
    activeMenu: 'mode',
    openMode: 'color',
    toolOpen: true,
    modeOrder: baseModes,
    activeSwatch: 3,
    swatches: [
      { color: 0, count: 2 },
      { color: 3, count: 5, active: true },
      { color: 7, count: 0 },
    ],
  };

  const left = resolveEdgeScrub(snap, 'left');
  assert.equal(left.plane, 'where · @modes · tools');
  assert.equal(left.anchorIndex, 1);

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, 'how · @color · swatches');
  assert.equal(right.anchorIndex, 1);
  assert.equal(right.stops[1].action.kind, 'select-swatch');

  // With the column put away and the color tool still open, the swatches stay on the right.
  const panelOnly = resolveEdgeScrub({ ...snap, activeMenu: 'none' }, 'right');
  assert.equal(panelOnly.plane, 'how · @color · swatches');
});

test('inside a tool with cards, the left walks its cards and the right the hand card\'s controls', () => {
  const snap = { activeMenu: 'none', openMode: 'node', toolOpen: true, modeOrder: baseModes, toolCards: nodeCards };

  const left = resolveEdgeScrub(snap, 'left');
  assert.equal(left.plane, 'where · @node · cards');
  assert.equal(left.anchorIndex, 1);
  // A stop is its mark and name; the plane says whose, and nothing repeats it.
  assert.deepEqual(left.stops.map((stop) => stop.spw), ['#make', '#select', '#arrange']);
  assert.ok(left.stops.every((stop) => stop.label === ''));
  assert.deepEqual(left.stops[2].action, { kind: 'step-card', mode: 'node', index: 2 });

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, 'how · @node.select · controls');
  assert.equal(right.anchorIndex, 1);
  assert.deepEqual(right.stops.map((stop) => stop.spw), ['!all', '!none', '!invert']);
  assert.deepEqual(right.stops[0].action, { kind: 'press-control', mode: 'node', card: 1, index: 0 });

  // A tool of one card: the left stands among the tools, the right walks the tool's controls.
  const oneCard = { activeMenu: 'none', openMode: 'query', toolOpen: true, modeOrder: baseModes, toolCards: [{ name: 'query', controls: ['go'] }] };
  assert.equal(resolveEdgeScrub(oneCard, 'left').plane, 'where · @modes · tools');
  assert.equal(resolveEdgeScrub(oneCard, 'right').stops[0].spw, '!go');
});

test('with nothing stepped, a rail starts above its first stop, so a scrub down reaches it', () => {
  const fresh = { activeMenu: 'none', openMode: 'node', toolOpen: true, modeOrder: baseModes, toolCards: nodeCards.map(({ current, currentControl, ...card }) => card) };
  const left = resolveEdgeScrub(fresh, 'left');
  assert.equal(left.anchorIndex, -1);
  assert.equal(scrubIndexForDelta(left.anchorIndex, left.stops.length, 32, 32), 0);
  const right = resolveEdgeScrub(fresh, 'right');
  assert.equal(right.anchorIndex, -1);
  assert.equal(right.stops[scrubIndexForDelta(right.anchorIndex, right.stops.length, 32, 32)].spw, '!add');
});

test('armed inertia gives the right edge one scoped setting without changing the left rail', () => {
  const snap = { activeMenu: 'none', openMode: 'node', toolOpen: true, modeOrder: baseModes, toolCards: nodeCards };
  const armed = { ...snap, inertiaScrub: 'role' };
  const right = resolveEdgeScrub(armed, 'right');
  assert.equal(right.plane, 'how · axis inertia · held lines');
  assert.equal(right.anchorIndex, 1);
  assert.deepEqual(right.stops.map(stop => stop.spw), ['=inertia[off]', '=inertia[role]', '=inertia[rows]', '=inertia[columns]']);
  assert.deepEqual(right.stops[2].action, { kind: 'set-inertia', value: 'rows' });
  assert.equal(scrubIndexForDelta(right.anchorIndex, right.stops.length, 0), -1);
  assert.deepEqual(resolveEdgeScrub(armed, 'left'), resolveEdgeScrub(snap, 'left'));
  for (const state of [{ ...armed, toolOpen: false }, { ...armed, activeMenu: 'hotkey' }, { ...armed, openMode: 'spw' }]) {
    assert.ok(resolveEdgeScrub(state, 'right').stops.every(stop => stop.action.kind !== 'set-inertia'));
  }
});

test('a map or a filter walks the lines it reaches on the left', () => {
  const snap = {
    activeMenu: 'none',
    openMode: 'map',
    toolOpen: true,
    modeOrder: baseModes,
    toolCards: [{ name: 'map', controls: ['word', '[]', '{}', 'cast', 'run'] }],
    places: [
      { id: 'n1', line: 'seed{water}' },
      { id: 'n2', line: 'garden[weekly]{beds}', selected: true },
    ],
  };
  const left = resolveEdgeScrub(snap, 'left');
  assert.equal(left.plane, 'where · @map · graph nodes');
  assert.equal(left.anchorIndex, 1);
  assert.equal(left.stops[1].spw, 'garden[weekly]{beds}');
  assert.deepEqual(left.stops[0].action, { kind: 'focus-place', id: 'n1' });
  assert.equal(resolveEdgeScrub(snap, 'right').plane, 'how · @map · controls');
});

test('a long card keeps a window of twelve around the hand', () => {
  const controls = Array.from({ length: 20 }, (_, index) => `c${index}`);
  const right = resolveEdgeScrub({
    activeMenu: 'none', openMode: 'spw', toolOpen: true, modeOrder: baseModes,
    toolCards: [{ name: 'spw', controls, currentControl: 15 }],
  }, 'right');
  assert.equal(right.stops.length, 12);
  assert.equal(right.stops[right.anchorIndex].spw, '!c15');
});

test('each rail walks one kind of thing', () => {
  const snapshots = [
    { activeMenu: 'none', openMode: 'node', toolOpen: true, modeOrder: baseModes, toolCards: nodeCards },
    { activeMenu: 'none', openMode: 'map', toolOpen: true, modeOrder: baseModes, places: [{ id: 'a', line: 'a' }, { id: 'b', line: 'b' }] },
    {
      activeMenu: 'none', openMode: '', modeOrder: baseModes,
      bodyRegions: [{ id: 'anatomy:1', label: 'garden' }, { id: 'anatomy:2', label: 'beds' }],
      docThread: [{ index: 0, label: 'seed{water}' }, { index: 1, label: 'seed{sun}', active: true }],
    },
  ];
  for (const snapshot of snapshots) {
    for (const side of ['left', 'right']) {
      const kinds = new Set(resolveEdgeScrub(snapshot, side).stops.map((stop) => stop.action.kind).filter((kind) => kind !== 'refresh'));
      assert.ok(kinds.size <= 1, `${side} of ${snapshot.openMode || 'the document'} mixes ${[...kinds].join(', ')}`);
    }
  }
});

test('edge-scrub honors recent swatch and recent hotkey activations when menus closed', () => {
  const afterSwatch = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    activeSwatch: 4,
    swatches: [
      { color: 2, count: 1 },
      { color: 4, count: 3, active: true },
    ],
    recentActivations: [
      { kind: 'swatch', id: 'swatch-4', family: 'dataindex', label: 'color 4', spw: '@color[4]', at: 2 },
      { kind: 'mode', id: 'dataindex', family: 'dataindex', label: '@dataindex', spw: '^mode @dataindex', at: 1 },
    ],
  }, 'right');
  assert.equal(afterSwatch.plane, 'how · @color · recent swatch');

  // What was done last is how you act, so the trail rides the right edge; with no place to go, the left offers refresh.
  const trailSnapshot = {
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    recentActivations: [
      { kind: 'hotkey', id: 'forces:freeze', family: 'forces', label: 'Freeze', spw: '!freeze', at: 10 },
    ],
  };
  const rightTrail = resolveEdgeScrub(trailSnapshot, 'right');
  assert.equal(rightTrail.plane, 'how · ^recent · activations');
  assert.equal(rightTrail.stops[0].action.kind, 'activate-entry');
  const leftEmpty = resolveEdgeScrub(trailSnapshot, 'left');
  assert.equal(leftEmpty.plane, 'where · canvas · refresh');
  assert.equal(leftEmpty.stops[0].action.kind, 'refresh');

  const afterHotkey = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    lastFamily: 'forces',
    lastFamilyMembers: [
      { family: 'forces', key: 'freeze', label: 'Freeze', spw: '!freeze', active: true },
      { family: 'forces', key: 'thaw', label: 'Thaw', spw: '!thaw' },
    ],
    recentActivations: [
      { kind: 'hotkey', id: 'forces:freeze', family: 'forces', label: 'Freeze', spw: '!freeze', at: 10 },
    ],
  }, 'right');
  assert.equal(afterHotkey.plane, 'how · [forces] · siblings');
  assert.equal(afterHotkey.stops.length, 2);
});

test('the edge scrub keeps line scopes; the .spw tree stays in its explicit drawer', () => {
  const doc = {
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    bodyRegions: [{ id: 'anatomy:1', label: 'garden' }],
    docThread: [{ index: 0, label: 'seed{water}', active: true }],
  };
  // One line held with bodies: its layers move the camera and never swap the line for a file.
  assert.equal(resolveEdgeScrub(doc, 'left').plane, 'where · {layer} · layers');
  const bare = resolveEdgeScrub({ ...doc, bodyRegions: [], docThread: [] }, 'left');
  assert.equal(bare.plane, 'where · canvas · refresh');
  assert.equal(bare.stops[0].action.kind, 'refresh');

  // A thread of lines keeps its own cursor. While it is the where,
  // the framed line's parts take the right, so neither scrub hides the other.
  const threaded = { ...doc, docThread: [{ index: 0, label: 'seed{water}', active: true }, { index: 1, label: 'seed{sun}' }] };
  assert.equal(resolveEdgeScrub(threaded, 'left').plane, 'where · thread · lines');

  // Active stage multi-selection outranks a background document thread (matching frame-context.ts).
  const selectedOverThread = {
    ...threaded,
    selectedCount: 2,
    selectedLabels: ['alpha', 'beta'],
  };
  assert.equal(resolveEdgeScrub(selectedOverThread, 'left').plane, 'where · @sel[2] · focus');
  const framed = { ...threaded, bodyRegions: [{ id: 'anatomy:1', label: 'garden', active: true }, { id: 'anatomy:2', label: 'beds' }] };
  assert.equal(resolveEdgeScrub(framed, 'left').plane, 'where · thread · lines');
  const parts = resolveEdgeScrub(framed, 'right');
  assert.equal(parts.plane, 'how · {body} · parts');
  assert.equal(parts.anchorIndex, 0);
  assert.deepEqual(parts.stops.map((stop) => stop.spw), ['{garden}', '{beds}']);
  assert.equal(parts.stops[0].action.kind, 'jump-body');

  // The Spw tool's places are the document's.
  assert.equal(resolveEdgeScrub({ ...threaded, openMode: 'spw', toolOpen: true }, 'left').plane, 'where · thread · lines');

  // A long file: the rail holds the lines around the one held, not the first twelve,
  // and each stop keeps the line's own number, so the rail and the corner box agree.
  const long = { ...doc, docThread: Array.from({ length: 40 }, (_, index) => ({ index, label: `line${index}{}`, active: index === 30 })) };
  const rail = resolveEdgeScrub(long, 'left');
  assert.equal(rail.stops.length, 12);
  assert.ok(rail.stops.some((stop) => stop.badge === '#31' && stop.current), 'line 31 is on the rail');
  assert.equal(rail.stops[rail.anchorIndex].action.index, 30);
  assert.deepEqual(rail.stops.map((stop) => stop.action.index), Array.from({ length: 12 }, (_, at) => 24 + at));
});

test('a document map keeps each occurrence of one expression, and a stop frames that cell', () => {
  const doc = {
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    docThread: [
      { index: 0, label: '~contact' },
      { index: 1, label: '~contact', active: true },
      { index: 2, label: '~contact' },
    ],
    bodyRegions: [
      { id: 'anatomy:1', label: 'contact' },
      { id: 'anatomy:2', label: 'contact' },
    ],
    documentMap: [
      { index: 0, line: '~contact', frame: 'departure' },
      { index: 1, line: '~contact', frame: 'arrival', active: true },
      { index: 2, line: '~contact', frame: 'recollection' },
    ],
  };
  const left = resolveEdgeScrub(doc, 'left');
  assert.equal(left.plane, 'where · document map · cells');
  assert.equal(left.badge, 'document map');
  assert.deepEqual(left.stops.map((stop) => stop.action), [
    { kind: 'frame-cell', index: 0 },
    { kind: 'frame-cell', index: 1 },
    { kind: 'frame-cell', index: 2 },
  ]);
  assert.equal(left.anchorIndex, 1);
  assert.equal(left.stops[0].spw, '#>departure · ~contact');
  assert.equal(left.stops[1].spw, '#>arrival · ~contact');
  assert.equal(left.stops[2].spw, '#>recollection · ~contact');
  assert.notEqual(left.stops[0].spw, left.stops[1].spw);
  // The file's parts do not take the right edge while the map is the subject.
  const right = resolveEdgeScrub(doc, 'right');
  assert.notEqual(right.plane, 'how · {body} · parts');
  // Without the map, the same thread is still the thread.
  const { documentMap, ...thread } = doc;
  assert.equal(resolveEdgeScrub(thread, 'left').plane, 'where · thread · lines');
});

test('scrubIndexForDelta cancels inside deadzone and clamps steps symmetrically', () => {
  assert.equal(scrubIndexForDelta(2, 5, 5, 32), -1);
  assert.equal(scrubIndexForDelta(2, 5, -5, 32), -1);
  assert.equal(scrubIndexForDelta(1, 5, 32, 32), 2);
  assert.equal(scrubIndexForDelta(1, 5, 68, 32), 3);
  assert.equal(scrubIndexForDelta(1, 5, -36, 32), 0);
  assert.equal(scrubIndexForDelta(1, 5, -300, 32), 0);
  assert.equal(scrubIndexForDelta(1, 5, 300, 32), 4);
});

test('the left edge is always where and the right always how, whatever is open', () => {
  const snapshots = [
    { activeMenu: 'none', openMode: '', modeOrder: baseModes },
    { activeMenu: 'none', openMode: '', modeOrder: baseModes, selectedCount: 2, selectedLabels: ['a', 'b'], canConceptBack: true },
    { activeMenu: 'mode', openMode: 'spw', toolOpen: true, modeOrder: baseModes, toolCards: [{ name: 'spw', controls: ['line', 'run'] }] },
    { activeMenu: 'none', openMode: 'node', toolOpen: true, modeOrder: baseModes, toolCards: nodeCards },
    { activeMenu: 'none', openMode: 'map', toolOpen: true, modeOrder: baseModes, places: [{ id: 'a', line: 'a' }] },
    { activeMenu: 'hotkey', openMode: '', modeOrder: baseModes, hotkeyRows: [{ family: 'forces', label: 'forces' }], activeHotkeyMembers: [] },
  ];
  for (const snapshot of snapshots) {
    assert.match(resolveEdgeScrub(snapshot, 'left').plane, /^where · /);
    assert.match(resolveEdgeScrub(snapshot, 'right').plane, /^how · /);
  }
  // A selection is a place; the concept history is a place; neither rides the right.
  const sel = resolveEdgeScrub(snapshots[1], 'left');
  assert.equal(sel.plane, 'where · @sel[2] · focus');
  assert.ok(!resolveEdgeScrub(snapshots[1], 'right').stops.some((stop) => stop.action.kind === 'cycle-selection' || stop.action.kind === 'concept-step'));
});

// One line held, nothing open: the two edges read across layers. The left
// walks out to the stage and in body by body; the right reads the layer in hand.
const layered = (framed = '') => ({
  activeMenu: 'none',
  openMode: '',
  modeOrder: baseModes,
  docThread: [{ index: 0, label: 'garden[care]{seed, water[deep]{roots}, sun}', active: true }],
  bodyRegions: [
    { id: 'anatomy:part1:definition', label: 'water', depth: 1, stratum: 1, active: framed === 'water' },
    { id: 'anatomy:definition', label: 'garden', depth: 0, stratum: 2, active: framed === 'garden' },
    { id: 'anatomy:part0:definition', label: '?soil', depth: 1, stratum: 1, question: true, active: framed === '?soil' },
  ],
});

test('with one line held, the left edge walks its layers: the stage first, then bodies from the outside in', () => {
  const plan = resolveEdgeScrub(layered(), 'left');
  assert.equal(plan.plane, 'where · {layer} · layers');
  assert.deepEqual(plan.stops.map((stop) => stop.spw), ['.stage', '{garden}', '·{water}', '·{?soil}']);
  assert.equal(plan.stops[plan.anchorIndex].id, 'layer:stage', 'nothing framed: the hand starts at the stage');
  assert.deepEqual(plan.stops[0].action, { kind: 'frame-stage' });
  assert.deepEqual(plan.stops[1].action, { kind: 'jump-body', regionId: 'anatomy:definition' });
  const inWater = resolveEdgeScrub(layered('water'), 'left');
  assert.equal(inWater.stops[inWater.anchorIndex].spw, '·{water}', 'a framed body is where the hand starts');
});

test('the right edge reads the layer in hand: as written, by its parts, as particles, and a question stays open', () => {
  const outer = resolveEdgeScrub(layered(), 'right');
  assert.equal(outer.plane, 'how · {garden} · strata', 'nothing framed: the line\'s own body');
  assert.deepEqual(outer.stops.map((stop) => stop.label), ['as written', 'by its parts', 'as particles']);
  assert.equal(outer.stops[outer.anchorIndex].label, 'as particles');
  assert.deepEqual(outer.stops[0].action, { kind: 'set-stratum', regionId: 'anatomy:definition', stratum: 0 });
  const question = resolveEdgeScrub(layered('?soil'), 'right');
  assert.deepEqual(question.stops.map((stop) => stop.label), ['by its parts', 'as particles'], 'no "as written" for a question');
});

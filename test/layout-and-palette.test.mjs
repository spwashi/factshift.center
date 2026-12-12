import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDevice,
  expressionRows,
  deviceMatchesSelector,
  mapGridForViewport,
  stageBottomGuard,
  stageBoxForLine,
} from '../src/ts/simulation/layout-profile.ts';
import {
  bodyRegionColors,
  bondColorIndex,
  chargeColorIndex,
  leadingMarkOf,
  markColorIndex,
  markToneType,
  partColorIndex,
  SIGIL_COLORINDEX,
  valueColorIndex,
  wordColorIndex,
} from '../src/ts/simulation/expression-palette.ts';
import { OPERATORS } from '../src/js/modes/spw/operators.ts';

test('classifyDevice separates portrait phone, compact, short landscape, desktop, and wide', () => {
  assert.equal(classifyDevice(390, 844), 'phone');
  assert.equal(classifyDevice(768, 1024), 'compact');
  assert.equal(classifyDevice(844, 390), 'landscape-short');
  assert.equal(classifyDevice(1200, 800), 'desktop');
  assert.equal(classifyDevice(1600, 960), 'wide');
});

test('deviceMatchesSelector handles concrete bands, mobile/touch aliases, and pointer coarseness', () => {
  assert.equal(deviceMatchesSelector('phone', 'phone', true), true);
  assert.equal(deviceMatchesSelector('mobile', 'compact', false), true);
  assert.equal(deviceMatchesSelector('mobile', 'desktop', false), false);
  assert.equal(deviceMatchesSelector('touch', 'desktop', true), true);
  assert.equal(deviceMatchesSelector('fine', 'desktop', false), true);
  assert.equal(deviceMatchesSelector('short', 'landscape-short', false), true);
});

test('stageBoxForLine stacks compound expressions on phone portrait and widens them on wide desktop', () => {
  const phone = stageBoxForLine(
    { width: 390, height: 844, coarse: true, safeTop: 12, safeBottom: 20 },
    { isCompound: true, compoundSides: 2 },
  );
  assert.equal(phone.device, 'phone');
  assert.equal(phone.stackCompound, true);
  assert.ok(phone.partR >= 14, 'coarse touch targets keep readable part radius');
  assert.ok(phone.bottomGuard >= stageBottomGuard(390, 844, 20));
  assert.ok(phone.definitionW > 0.9, 'phone body widens to fit wrapped parts');

  const wide = stageBoxForLine(
    { width: 1600, height: 960, coarse: false },
    { isCompound: true, compoundSides: 3 },
  );
  assert.equal(wide.device, 'wide');
  assert.equal(wide.stackCompound, false);
  assert.ok(wide.box.w > 700, 'wide compound chains open out beyond 620px');

  const simple = stageBoxForLine(
    { width: 1600, height: 960, coarse: false },
    { partCount: 0 },
  );
  assert.ok(simple.box.w < wide.box.w, 'single-word expressions keep an intimate column');

  const forcedRow = stageBoxForLine(
    { width: 390, height: 844, layoutMode: 'row' },
    { isCompound: true, compoundSides: 2 },
  );
  assert.equal(forcedRow.stackCompound, false);

  const forcedStack = stageBoxForLine(
    { width: 1440, height: 900, layoutMode: 'stack' },
    { isCompound: true, compoundSides: 2 },
  );
  assert.equal(forcedStack.stackCompound, true);

  const room = stageBoxForLine({ width: 1280, height: 800 }, { partCount: 2 });
  const wideScale = stageBoxForLine({ width: 1280, height: 800, scale: 'wide' }, { partCount: 2 });
  const close = stageBoxForLine({ width: 1280, height: 800, scale: 'close' }, { partCount: 2 });
  assert.ok(wideScale.wordR > room.wordR);
  assert.ok(close.wordR < room.wordR);
  assert.ok(wideScale.bandGap > room.bandGap);
  assert.ok(close.ringMinR < room.ringMinR);
});

test('mapGridForViewport prevents crushed multi-column grids on narrow portrait phones', () => {
  const phoneSmall = mapGridForViewport(4, { width: 390, height: 844 }, 'whole');
  assert.equal(phoneSmall.cols, 1);
  assert.equal(phoneSmall.rows, 4);
  assert.equal(phoneSmall.depth, 1);

  const phoneMany = mapGridForViewport(8, { width: 390, height: 844 }, 'whole');
  assert.equal(phoneMany.cols, 2);
  assert.ok(phoneMany.marginBottom >= 76);

  const desktop = mapGridForViewport(6, { width: 1280, height: 800 }, 'whole');
  assert.ok(desktop.cols >= 3);
});

test('SIGIL_COLORINDEX matches every canonical entry in OPERATORS', () => {
  for (const op of OPERATORS) {
    assert.equal(SIGIL_COLORINDEX[op.sigil], op.colorindex, `sigil ${op.sigil} matches OPERATORS`);
    assert.equal(markColorIndex(op.sigil), op.colorindex);
    assert.ok(markToneType(op.sigil).length > 0, `sigil ${op.sigil} has a prompt tone class`);
  }
});

test('expression palette differentiates operators, particles, valences, bonds, and palette modes', () => {
  assert.equal(leadingMarkOf('#>entry'), '#>');
  assert.equal(leadingMarkOf('#:lens'), '#:');
  assert.equal(leadingMarkOf('#!go'), '#!');
  assert.equal(leadingMarkOf('~#claim'), '~#');
  assert.equal(markColorIndex('#>'), 8);
  assert.equal(markColorIndex('#:'), 9);
  assert.equal(markColorIndex('#!'), 3);
  assert.equal(markColorIndex('~#'), 12);

  assert.equal(wordColorIndex('?question', '', 'operator'), 9);
  assert.equal(wordColorIndex('!commit', '', 'operator'), 3);
  assert.equal(wordColorIndex('~draft', '', 'operator'), 12);
  assert.equal(wordColorIndex('plain', 'boon', 'operator'), 3);
  assert.equal(wordColorIndex('?question', '', 'role'), 4);

  const resA = wordColorIndex('garden', '', 'resonance', 'garden{seed, water}');
  const resB = wordColorIndex('garden', '', 'resonance', 'garden{seed, water}');
  assert.equal(resA, resB, 'resonance hashing is deterministic');
  assert.ok(resA >= 0 && resA <= 12);

  assert.equal(bondColorIndex('potential', 'operator'), 12);
  assert.equal(bondColorIndex('perspective', 'operator'), 7);
  assert.equal(bondColorIndex('potential', 'role'), 5);

  assert.equal(chargeColorIndex('boon', 'operator'), 3);
  assert.equal(chargeColorIndex('bane', 'operator'), 1);
  assert.equal(chargeColorIndex('boon', 'role'), 11);

  assert.equal(partColorIndex('@signals', undefined, 'operator'), 7);
  assert.equal(partColorIndex('~"#anchor"', 'reference', 'operator'), 12);
  assert.equal(partColorIndex('=scene[hall]', undefined, 'operator'), 2);
  assert.equal(partColorIndex('plain', undefined, 'operator'), 6);
  assert.equal(valueColorIndex('42', 'scalar', 'operator'), 10);

  assert.equal(bodyRegionColors('garden', 'operator'), null);
  assert.ok(bodyRegionColors('^garden', 'operator')?.stroke.includes('--node-color-6'));
  assert.equal(bodyRegionColors('^garden', 'role'), null);
});

test('a tall expression makes room for its row without enlarging the next one', () => {
  assert.deepEqual(expressionRows([80, 400, 120, 50, 80], 3, 200, 30), {
    rows: [{ y: 30, height: 464 }, { y: 494, height: 200 }],
    height: 664,
  });
});

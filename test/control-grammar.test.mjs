import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTROL_DESCRIPTORS,
  FEEL_POSTURES,
  formatSpwLabel,
  LOOK_POSTURES,
} from '../src/ts/ui/control-grammar.ts';
import {
  BRACE_PAIR_PROFILES,
  braceProfileOf,
  FIELD_LENS_PROFILES,
  LOCAL_LAW_PROFILES,
} from '../src/ts/simulation/brace-physics-profile.ts';
import { pairForce } from '../src/ts/simulation/particles.ts';
import { stageBoxForLine } from '../src/ts/simulation/layout-profile.ts';

test('formatSpwLabel formats operator prefixes and container pair labels cleanly', () => {
  assert.equal(formatSpwLabel('=', 'frame'), '=frame');
  assert.equal(formatSpwLabel('%', 'spacing'), '%spacing');
  assert.equal(formatSpwLabel('@', 'scene'), '@scene');
  assert.equal(formatSpwLabel('~', 'pinch'), '~pinch');
  assert.equal(formatSpwLabel('{}', 'braces'), '{} braces');
});

test('CONTROL_DESCRIPTORS covers appearance, brace, layout, physics, and document axes', () => {
  const domains = new Set(Object.values(CONTROL_DESCRIPTORS).map(d => d.domain));
  for (const domain of ['appearance', 'brace', 'layout', 'physics', 'document']) {
    assert.ok(domains.has(domain), `expected domain ${domain}`);
  }
  assert.equal(LOOK_POSTURES.map(p => p.id).join(','), 'bench,veil,typeset');
  assert.equal(FEEL_POSTURES.map(p => p.id).join(','), 'field,hush,crisp,lively');
});

test('BRACE_PAIR_PROFILES orders dipole stiffness from rigid collar to open concept rim', () => {
  assert.ok(BRACE_PAIR_PROFILES['['].stiffness > BRACE_PAIR_PROFILES['{'].stiffness);
  assert.ok(BRACE_PAIR_PROFILES['{'].stiffness > BRACE_PAIR_PROFILES['('].stiffness);
  assert.ok(BRACE_PAIR_PROFILES['('].stiffness > BRACE_PAIR_PROFILES['<'].stiffness);
  assert.equal(braceProfileOf('[mode]').role, 'mode');
  assert.equal(braceProfileOf('<concept>').role, 'concept');
  assert.equal(braceProfileOf('').role, 'body');
  assert.equal(LOCAL_LAW_PROFILES.length, 12);
  assert.equal(Object.keys(FIELD_LENS_PROFILES).length, 4);
});

test('pairForce applies stronger dipole pull to [ ] mode collars than < > concept rims', () => {
  const makePair = (openGlyph, closeGlyph) => {
    const opener = { id: 'o', name: openGlyph, x: 0, y: 0, vx: 0, vy: 0, particle: { q: 1, pair: 'c', depth: 0 } };
    const closer = { id: 'c', name: closeGlyph, x: 100, y: 0, vx: 0, vy: 0, particle: { q: -1, pair: 'o', depth: 0 } };
    const byId = new Map([['o', opener], ['c', closer]]);
    pairForce([opener, closer], byId, 0.5, () => 1);
    return opener.vx;
  };
  const collarPull = makePair('[', ']');
  const wellPull = makePair('{', '}');
  const rimPull = makePair('<', '>');
  assert.ok(collarPull > wellPull && wellPull > rimPull, `expected ${collarPull} > ${wellPull} > ${rimPull}`);
});

test('stageBoxForLine scales nested container width and body share harmoniously with =scale', () => {
  const close = stageBoxForLine({ width: 1200, height: 800, scale: 'close' }, { hasNested: true, partCount: 4 });
  const room = stageBoxForLine({ width: 1200, height: 800, scale: 'room' }, { hasNested: true, partCount: 4 });
  const wide = stageBoxForLine({ width: 1200, height: 800, scale: 'wide' }, { hasNested: true, partCount: 4 });
  assert.ok(close.nestedMaxW < room.nestedMaxW && room.nestedMaxW < wide.nestedMaxW);
  assert.ok(close.definitionW < room.definitionW && room.definitionW < wide.definitionW);
});

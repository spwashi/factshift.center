import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPromptPacket,
  formatAnatomyGlossary,
  getAnatomyComponent,
  INTERFACE_ANATOMY,
} from '../src/ts/spw/prompt-packet.ts';

test('interface anatomy defines all nine metaphysical components with selectors and material cues', () => {
  assert.equal(INTERFACE_ANATOMY.length, 9);
  for (const item of INTERFACE_ANATOMY) {
    assert.ok(item.metaphysicalName.startsWith('The '));
    assert.ok(item.selector.length > 0);
    assert.ok(item.materialCue.length > 10);
    assert.ok(item.conceptArtSubject.length > 10);
    assert.equal(getAnatomyComponent(item.id)?.metaphysicalName, item.metaphysicalName);
  }
  assert.equal(getAnatomyComponent('cockpit'), undefined);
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

test('gpt-concept target focuses a single metaphysical component when requested', () => {
  const packet = buildPromptPacket(
    {
      line: '?[wonder]{ resin, cicada }',
      nodes: ['wonder', 'resin', 'cicada'],
      openVessels: 1,
      foldedVessels: 0,
      scene: 'hall',
    },
    { target: 'gpt-concept', focus: 'folded-vessels' },
  );

  assert.equal(packet.label, '*concept_art · {vessel}');
  assert.match(packet.prompt, /The Folded Vessels/);
  assert.match(packet.prompt, /\{vessel\}/);
  assert.match(packet.prompt, /recessed slate architectural wells/i);
  assert.match(packet.prompt, /hall/);
});

test('gpt-concept cockpit brief lists every metaphysical component in one harmonized sheet', () => {
  const packet = buildPromptPacket(
    { line: '', title: '<concept>', nodes: [], scene: 'hush' },
    { target: 'gpt-concept', focus: 'cockpit' },
  );

  assert.equal(packet.focus, 'cockpit');
  for (const item of INTERFACE_ANATOMY) {
    assert.ok(packet.prompt.includes(item.metaphysicalName), `missing ${item.metaphysicalName}`);
  }
  assert.match(packet.prompt, /hush/);
});

test('spw-prompt target encodes live canvas state into a structured Spw block', () => {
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
    { target: 'spw-prompt', focus: 'syntax-loom' },
  );

  assert.match(packet.prompt, /^\^prompt\[syntax-loom\]\{/);
  assert.match(packet.prompt, /=scene\[carnival\]/);
  assert.match(packet.prompt, /=labels\[shown\]/);
  assert.match(packet.prompt, /=vessels\{ open: 1; folded: 2 \}/);
  assert.match(packet.prompt, /@focus\{ "cast" \}/);
  assert.match(packet.prompt, /The Syntax Loom/);
});

test('formatAnatomyGlossary prints all nine components cleanly', () => {
  const glossary = formatAnatomyGlossary();
  assert.equal(glossary.split('\n').length, 9);
  assert.match(glossary, /#>seal The Naming Seal/);
  assert.match(glossary, /!cabinet The Verb Cabinet/);
});

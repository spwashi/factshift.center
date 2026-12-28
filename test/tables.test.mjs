import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PHOTO_TABLES, TABLES, TABLE_WORDS, canvasMaterial } from '../src/ts/simulation/view/tables.ts';
import { buildPromptPacket } from '../src/ts/spw/prompt-packet.ts';
import { parse } from '../src/js/vendor/spw-reader/reader.min.js';

const scss = readFileSync(new URL('../src/stylesheets/aspects/tables.scss', import.meta.url), 'utf8');

test('bench leads as pure CSS optical stage and every photographic table has its assets', () => {
  assert.equal(TABLES[0], 'bench', 'the first is the neutral optical bench, wearing no attribute');
  for (const table of TABLES) {
    const { says, ground, tones } = TABLE_WORDS[table];
    assert.ok(says && ground && /^#\w{6} to #\w{6}$/.test(tones), table);
  }
  for (const table of PHOTO_TABLES) {
    assert.match(scss, new RegExp(`${table}: \\d`), `${table} has a place in the strip of swatches`);
    assert.match(scss, new RegExp(`body\\[data-table="${table}"\\] \\{\\n  --table: #`));
    const file = table === 'plaster' ? 'plaster.webp' : `table-${table}.webp`;
    assert.ok(scss.includes(`images/${file}`) && existsSync(new URL(`../src/images/${file}`, import.meta.url)), file);
  }
  const sidecar = readFileSync(new URL('../src/images/tables.spw', import.meta.url), 'utf8');
  assert.equal(parse(sidecar).issues?.length ?? 0, 0, 'the note on where they come from reads');
  for (const table of PHOTO_TABLES) assert.ok(sidecar.includes(`.${table}{`), `${table} says where it comes from`);
});

test('every photographic table brings its own mat and bench uses the pure oxblood bezel', () => {
  const edge = readFileSync(new URL('../src/stylesheets/interaction/canvas-edge.scss', import.meta.url), 'utf8');
  const sidecar = readFileSync(new URL('../src/images/tables.spw', import.meta.url), 'utf8');
  assert.match(edge, /#canvas-mat \{[\s\S]*#4a151b/);
  for (const table of PHOTO_TABLES) {
    const file = `mat-${table}.webp`;
    assert.ok(edge.includes(`images/${file}`) && sidecar.includes(`"${file}"`) && existsSync(new URL(`../src/images/${file}`, import.meta.url)), file);
    assert.ok(edge.includes(`body[data-table="${table}"] #canvas-mat {`), table);
  }
});

test('an image prompt describes the optical bench by default or the chosen table', () => {
  const snapshot = { line: 'garden{soil, rain}', nodes: ['garden', 'soil', 'rain'], openVessels: 1, scene: 'field' };
  for (const target of ['midjourney', 'gpt-concept']) {
    const plain = buildPromptPacket(snapshot, { target, focus: 'cockpit' }).prompt;
    const husk = buildPromptPacket({ ...snapshot, table: 'husk' }, { target, focus: 'cockpit' }).prompt;
    assert.ok(plain.includes(canvasMaterial('bench')) && !plain.includes('husk'));
    assert.ok(husk.includes(canvasMaterial('husk')) && !husk.includes('optical bench'), 'and no other');
    const field = buildPromptPacket({ ...snapshot, table: 'husk' }, { target, focus: 'drafting-field' }).prompt;
    assert.ok(!field.includes('optical bench'), field);
  }
});

test('an image prompt says what is between the table and the line', () => {
  const said = under => buildPromptPacket({ line: 'garden{soil}', nodes: ['garden', 'soil'], openVessels: 1, scene: 'field', table: 'shell', under }, { target: 'midjourney', focus: 'cockpit' }).prompt;
  assert.equal(said({ patchwork: 'none', lines: 'smooth' }), said(undefined));
  assert.match(said({ lines: 'raked' }), /raked in fine even lines/);
  assert.match(said({ patchwork: 'print', lines: 'raked' }), /quilt in small muted prints.*quilting lines/);
  assert.doesNotMatch(said({ patchwork: 'print', lines: 'raked' }), /gravel/);
});

test('a picture is named from the root, so a build carries it', () => {
  // A path relative to a partial is left as written: right on the dev server, missing once built.
  const at = new URL('../src/', import.meta.url);
  for (const file of globSync('stylesheets/**/*.{scss,css}', { cwd: fileURLToPath(at) })) {
    for (const [, url] of readFileSync(new URL(file, at), 'utf8').matchAll(/url\(\s*["']?([^"')]+)/g)) {
      if (/^(?:#|data:|https?:)/.test(url)) continue;
      assert.ok(url.startsWith('/') && (existsSync(new URL(`.${url}`, at)) || existsSync(new URL(`../public${url}`, at))), `${file}: ${url}`);
    }
  }
});

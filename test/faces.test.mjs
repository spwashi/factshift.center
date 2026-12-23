import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { CHAR, GROWN, charsOf, setFace } from '../src/ts/simulation/view/faces.ts';
import { runsOf, widestRow } from '../src/ts/simulation/view/slip.ts';

afterEach(() => setFace('mono'));
const near = (a, b, off, says) => assert.ok(Math.abs(a - b) <= off, `${says}: ${a} for ${b}`);

/** How wide a font file draws each character, in ems. */
function widthsIn(file) {
  const font = readFileSync(new URL(`../src/fonts/${file}.woff2`, import.meta.url));
  let at = 48;
  const byte = () => font[at++];
  const number = () => {
    let value = 0, next;
    do value = value * 128 + ((next = byte()) & 127); while (next & 128);
    return value;
  };
  // The tables a width is read from, by their place in the format's own list of names.
  const known = { 0: 'cmap', 1: 'head', 2: 'hhea', 3: 'hmtx' };
  const tables = {};
  let from = 0;
  for (let left = font.readUInt16BE(12); left; left -= 1) {
    const flags = byte();
    if ((flags & 63) === 63) at += 4;
    const size = number();
    // Glyphs and their places are kept as they are when the top two bits say so; every other table when they say nothing.
    const isGlyphs = (flags & 63) === 10 || (flags & 63) === 11;
    const kept = isGlyphs ? flags >> 6 === 3 : flags >> 6 === 0;
    const stored = kept ? size : number();
    tables[known[flags & 63]] = [from, stored];
    from += stored;
  }
  const all = brotliDecompressSync(font.subarray(at, at + font.readUInt32BE(20)));
  const table = name => all.subarray(tables[name][0], tables[name][0] + tables[name][1]);
  const [cmap, head, hhea, hmtx] = ['cmap', 'head', 'hhea', 'hmtx'].map(table);
  const glyphs = new Map();
  for (let sub = 0; sub < cmap.readUInt16BE(2); sub += 1) {
    const map = cmap.subarray(cmap.readUInt32BE(8 + sub * 8));
    if (map.readUInt16BE(0) !== 4) continue;
    const twice = map.readUInt16BE(6);
    const read = (row, at) => map.readUInt16BE(14 + (row ? 2 : 0) + row * twice + at);
    for (let at = 0; at < twice; at += 2) {
      const [last, first, shift, range] = [0, 1, 2, 3].map(row => read(row, at));
      for (let code = first; code <= last && code < 0xffff; code += 1) {
        const glyph = range ? map.readUInt16BE(16 + 3 * twice + at + range + (code - first) * 2) : code;
        if (glyph) glyphs.set(code, (glyph + shift) & 0xffff);
      }
    }
  }
  const last = hhea.readUInt16BE(34) - 1;
  return letter => hmtx.readUInt16BE(4 * Math.min(glyphs.get(letter.codePointAt(0)), last)) / head.readUInt16BE(18);
}

test('a word takes the room its own letters do', () => {
  assert.equal(charsOf('garden'), 6, 'in mono, every letter is one');
  setFace('book');
  assert.ok(charsOf('illicit') < 5 && charsOf('mmmm') > 5, 'in a book, an i is not an m');
  assert.equal(charsOf('caf\u00e9'), charsOf('cafe'), 'an accent takes no room');
  assert.equal(charsOf('^sky', 'mono'), 4, 'and what is set in mono stays in it');
});

test('the widths kept are the ones the files draw', () => {
  setFace('book');
  for (const [cut, file] of [['text', 'newsreader-text'], ['title', 'newsreader-title'], ['italic', 'newsreader-italic']]) {
    const drawn = widthsIn(file);
    for (const letter of `${Array.from({ length: 95 }, (_, at) => String.fromCharCode(32 + at)).join('')}\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u00d7\u00b0\u00b7\u2022\u00f8\u00e6\u00df`) {
      near((charsOf(letter, cut) * CHAR) / GROWN, drawn(letter), /[ -~]/.test(letter) ? 0.006 : 0.08, `${cut} ${letter}`);
    }
  }
  const mono = widthsIn('jetbrains-mono');
  for (const letter of 'giMW.{@') near(mono(letter), CHAR, 0.001, `mono ${letter}`);
});

test('the book is drawn as much larger as it is measured', () => {
  const sheet = readFileSync(new URL('../src/stylesheets/aspects/faces.scss', import.meta.url), 'utf8');
  assert.deepEqual([...sheet.matchAll(/size-adjust: (\d+)%/g)].map(([, size]) => size / 100), [GROWN, GROWN, GROWN]);
});

test('a mark and a mode keep their own width whatever a name is set in', () => {
  const said = [[{ text: 'garden' }, { text: '[care]', tone: 'mode' }]];
  setFace('book');
  near(widestRow(said, 'title') - charsOf('garden', 'title'), 6, 1e-9, 'the mode is six characters still');
  near(widestRow([runsOf('@rain')]) - charsOf('rain'), widestRow([runsOf('@moss')]) - charsOf('moss'), 1e-9, 'and so is the room its mark keeps');
});

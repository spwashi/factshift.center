import assert from 'node:assert/strict';
import test from 'node:test';

import { getNodeImageHref } from '../src/js/simulation/nodes/attr/href.ts';
import { fitWithin, mayHoldPicture, pictureFileIn, wordInFileName } from '../src/js/util/picture-file.ts';
import { keep, keyOf, mentionOf, readBook, without, worn, writeBook } from '../src/ts/memory/picture-book.ts';
import { isOneRow, isSafeLocalImageHref, liftOf, printOf, printSize, sideFor, wordsHeight, wordsOf } from '../src/ts/simulation/view/picture.ts';
import { cutClose, lookOf, paperOf, sheetOf } from '../src/ts/simulation/view/slip.ts';
import { TEXT, typeset, UNIT } from '../src/ts/simulation/view/typeset.ts';

const href = 'data:image/webp;base64,UklGRg==';

test('only a picture this browser already holds, or one of this site, may be drawn', () => {
  for (const safe of ['data:image/png;base64,iVBORw0KGgo=', 'data:image/webp;base64,UklGR=', 'data:image/svg+xml;utf8,<svg/>', 'blob:https://factshift.center/1234', '/assets/sketch.png', './sketch.png'])
    assert.equal(isSafeLocalImageHref(safe), true, safe);
  for (const unsafe of ['', null, 'javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', 'https://example.com/tracker.png', '//example.com/tracker.png'])
    assert.equal(isSafeLocalImageHref(unsafe), false, String(unsafe));
  assert.equal(getNodeImageHref({ image: { href: `  ${href}  ` } }), href);
  assert.equal(getNodeImageHref({ image: { href: 'javascript:alert(1)' } }), undefined);
  assert.equal(getNodeImageHref({}), undefined);
});

test('a print shows the whole picture, one height for most, and keeps very long ones in hand', () => {
  const [square, wide, tall] = [1, 1.4, 0.7].map(ratio => printSize({ ratio }, 16));
  assert.equal(square.h, sideFor(16));
  assert.equal(wide.h, square.h);
  assert.equal(tall.h, square.h);
  assert.equal(wide.w, Math.round(wide.h * 1.4));
  const panorama = printSize({ ratio: 9 }, 16);
  assert.ok(panorama.w <= 1.5 * sideFor(16) + 3, 'a panorama is no wider than one and a half prints');
  assert.equal(printSize({ ratio: 1, side: 9999 }).h, 420);
  assert.equal(printSize({ ratio: 1, side: 1 }).h, 44);
  assert.ok(sideFor(34) > sideFor(16), "a line's own word is given a larger print than a part");
});

test('its word stands under it, on the row it would be on without one', () => {
  const words = paperOf(6, 1, 14);
  const print = printOf({ href, ratio: 1 }, words, 14, 16);
  assert.ok(print.h > words.h + sideFor(16));
  assert.equal(wordsHeight(print), words.h);
  assert.equal(wordsOf(print).paper, words);
  assert.equal(liftOf(print) + words.h / 2, print.h / 2, 'the caption is at its foot');
  assert.ok(isOneRow(print, 14), 'and it is a word long, however tall the picture');
  assert.equal(liftOf(words), 0);
  assert.equal(wordsOf(words).paper, words);
  const blank = printOf({ href, ratio: 1 }, null, 14, 16);
  assert.ok(blank.h < print.h && !blank.words && blank.print);
});

test('on a page of type the picture and its word share an edge', () => {
  cutClose(true);
  try {
    const words = { ...paperOf(5, 1, 15), hang: { before: 9, after: 0 } };
    const print = printOf({ href, ratio: 1.5 }, words, 15, 16, true);
    const at = wordsOf(print);
    assert.ok(Math.abs(sheetOf(print).x - (at.x + sheetOf(at.paper).x)) < 1);
    assert.equal(print.print.x, sheetOf(print).x + (15 * 0.7) / 2, 'the picture begins where the letters do');
  } finally {
    cutClose(false);
  }
});

test('a picture no line holds is drawn as a print, with a word or with none', () => {
  assert.equal(lookOf({ name: 'node:3', r: 16 }), 'disc');
  assert.equal(lookOf({ name: 'node:3', r: 16, image: { href } }), 'slip');
  assert.equal(lookOf({ name: 'moon', r: 16, image: { href } }), 'slip');
});

const kept = (at, since = 1, size = 10) => ({ href: href.padEnd(size, 'A'), ratio: 1, at, since });

test('a picture is kept by its word, whatever marks it wears, and is worn once', () => {
  assert.equal(keyOf('@Rain'), 'rain');
  assert.equal(keyOf('(tonight)'), 'tonight');
  const book = new Map([['rain', kept(1)]]);
  const said = [{ id: 'a', name: 'rain' }, { id: 'b', name: '@rain' }, { id: 'c', name: 'sun' }, { id: 'loose', name: 'Rain', loose: true }];
  assert.deepEqual([...worn(said, book).keys()], ['b'], 'the mention it was given to');
  assert.deepEqual([...worn(said.slice(0, 1), book).keys()], ['a'], 'or the first, when that one is gone');
  assert.deepEqual([...worn(said.slice(2), book).keys()], ['loose'], 'or the one on the table, when no line says it');
  assert.deepEqual([...worn(said, new Map([['rain', kept(-1)]])).keys()], ['loose']);
  assert.deepEqual([...worn(said.slice(0, 3), new Map([['rain', kept(-1)]])).keys()], ['a'], 'let into a line, it is worn there');
  assert.equal(worn(said, new Map()).size, 0);
  assert.equal(mentionOf(said, 'b'), 1);
  assert.equal(mentionOf(said, 'loose'), -1);
});

test('a word can be any word, one that names a part of every object too', () => {
  const { book } = keep(new Map(), 'constructor', kept(0));
  assert.deepEqual([...worn([{ id: 'a', name: 'constructor' }, { id: 'b', name: 'toString' }], book).keys()], ['a']);
});

test('when there is no room, the picture kept longest goes, and never one that is showing', () => {
  const book = new Map([['old', kept(0, 1, 40)], ['shown', kept(0, 0, 40)], ['newer', kept(0, 2, 40)]]);
  const made = keep(book, 'moon', kept(0, 3, 40), ['shown', 'moon'], 125);
  assert.deepEqual(made.dropped, ['old']);
  assert.deepEqual([...made.book.keys()], ['shown', 'newer', 'moon']);
  assert.equal(book.size, 3, 'the book it was given is as it was');
  assert.equal(keep(book, 'moon', kept(0, 3, 40), ['old', 'shown', 'newer'], 125), null);
  assert.deepEqual([...without(book, '@old').keys()], ['shown', 'newer']);
});

test('the book is read back as it was written, without anything that is not a picture', () => {
  const book = new Map([['rain', { ...kept(1), side: 120 }], ['moon', kept(-1)]]);
  assert.deepEqual(readBook(writeBook(book)), book);
  assert.equal(readBook('not json').size, 0);
  assert.equal(readBook(null).size, 0);
  assert.equal(readBook('{"a":1}').size, 0);
  assert.deepEqual([...readBook(JSON.stringify([['far', { ...kept(0), href: 'https://example.com/a.png' }], null, ['', kept(0)], ['near', kept(0)]])).keys()], ['near']);
});

test("a file's name is its word only when it says one", () => {
  assert.equal(wordInFileName('corn-husk.png'), 'corn husk');
  assert.equal(wordInFileName('moon.webp'), 'moon');
  for (const no of ['IMG_2043.jpg', 'Screenshot 2026-12-23 at 10.11.12.png', 'image.png', 'a_red_door_9f26b16c-1234.png', 'four words in it.png', '', undefined])
    assert.equal(wordInFileName(no), '', String(no));
  assert.deepEqual(fitWithin(1600, 800, 640), { width: 640, height: 320 });
  assert.deepEqual(fitWithin(300, 200, 640), { width: 300, height: 200 });
});

test('a picture is known in what is held over the page, before it is let go', () => {
  const file = (type, kind = 'file') => ({ kind, type, getAsFile: () => ({ type }) });
  assert.equal(mayHoldPicture({ items: [file('image/png')], types: ['Files'] }), true);
  assert.equal(mayHoldPicture({ items: [file('')], types: ['Files'] }), false, 'a .spw file');
  assert.equal(mayHoldPicture({ items: [], types: ['Files'] }), true, 'a browser that does not say yet');
  assert.equal(mayHoldPicture({ items: [file('text/plain', 'string')], types: ['text/plain'] }), false);
  assert.equal(pictureFileIn({ items: [file('text/html', 'string'), file('image/png')], files: [] }).type, 'image/png');
  assert.equal(pictureFileIn({ items: [], files: [{ type: 'text/plain' }] }), null);
  assert.equal(pictureFileIn(null), null);
});

test('a page of type opens above the row a picture is on, and nowhere else', () => {
  cutClose(true);
  try {
    const piece = (id, picture) => {
      const words = paperOf(id.length, 1, TEXT);
      return { id, size: TEXT, paper: picture ? printOf({ href, ratio: 1 }, words, TEXT, 16, true) : words, before: 0, after: 0, lead: [], holds: [] };
    };
    const body = (id, parts) => ({ id, pair: '{', flows: false, parts });
    const line = pictured => ({
      ...piece('garden'),
      holds: [body('body', [{ ...piece('sky'), holds: [body('inner', [piece('sun', pictured), piece('rain')])] }, { ...piece('bed'), holds: [body('last', [piece('soil')])] }])],
    });
    const [plain, page] = [false, true].map(pictured => typeset(line(pictured), 520));
    const moved = id => page.lines.get(id) - plain.lines.get(id);
    assert.equal(moved('garden'), 0);
    const room = moved('sun');
    assert.ok(room >= sideFor(16) && room % UNIT === 0, 'whole rows, so every baseline stays on the grid');
    for (const id of ['sky', 'rain', 'bed', 'soil']) assert.equal(moved(id), room, id);
    assert.equal(page.lines.get('sun'), page.lines.get('rain'), 'the words are still on one row');
    const top = page.at.get('sun').y - piece('sun', true).paper.h / 2;
    for (const id of ['inner', 'body']) assert.ok(page.boxes.get(id).y < top, `${id} reaches up round it`);
    assert.ok(page.boxes.get('last').y > page.lines.get('sun'), 'the pair below it does not');
    assert.equal(page.boxes.get('last').height, plain.boxes.get('last').height);
    assert.ok(page.box.height >= plain.box.height + room - 1);
  } finally {
    cutClose(false);
  }
});

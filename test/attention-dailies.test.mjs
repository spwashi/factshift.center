// A shot sent from attention.productions plays as its dailies: read from its lines, framed to its ratio, lit by its light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FOCUS_AT, LIGHT_KEYS, barsFor, readSentShot, slateOf } from '../src/js/ui/attention-dailies.ts';

const SENT = [
  '!shot[close-up]{a lamp through teal glass}(neon)<anamorphic>',
  '^frame{ =ratio[widescreen] =focus[left_third] =light_from[behind] ~move[rack_focus] %tempo[1] }',
  'prompt = `close-up shot of a lamp through teal glass, subject on the left third, anamorphic lens, neon signage glow --ar 16:9 --no text`',
].join('\n');

test('a sent shot is read from its lines; any other script is not one', async () => {
  const shot = readSentShot(SENT);
  assert.deepEqual({ ...shot, lines: shot.lines.length }, { shot: 'close-up', subject: 'a lamp through teal glass', light: 'neon', lens: 'anamorphic', focus: 'left third', from: 'behind', ar: [16, 9], lines: 3 });
  assert.equal(slateOf(shot), 'close-up · anamorphic · neon · 16:9');
  assert.ok(shot.lines.includes('^frame{=ratio[widescreen]=focus[left_third]=light_from[behind]~move[rack_focus]%tempo[1]}'), 'a line is kept whatever its spacing');
  assert.equal(readSentShot('^set{attention.productions.mutex.buzz}'), null);
  assert.equal(readSentShot('!shot[close-up]{a lamp}(neon)<85mm>'), null, 'without a prompt\'s --ar it is not a sent shot');
  assert.equal(readSentShot('close-up shot of a lamp --ar 16:9'), null, 'a Midjourney prompt alone is not a sent shot');
});

test('the bars frame the stage to the ratio, and settle back to a thin frame', () => {
  assert.deepEqual(barsFor(1600, 900, [1, 1]), { x: 350, y: 0 }, 'a square on a wide stage is pillarboxed');
  assert.deepEqual(barsFor(900, 1600, [16, 9]), { x: 0, y: 546.875 }, 'a widescreen on a tall stage is letterboxed');
  assert.deepEqual(barsFor(1600, 900, [16, 9]), { x: 0, y: 0 }, 'at its own ratio, no bars');
  assert.deepEqual(barsFor(900, 1600, [16, 9], 0.08), { x: 0, y: 128 }, 'settled, no bar past 8%');
});

const attention = new URL('../../../attention-productions/src/', import.meta.url);
test('the dailies read what attention.productions sends, in its words', { skip: !existsSync(new URL('compose.js', attention)) && 'attention.productions is not beside this checkout' }, async () => {
  const { SHAPES, LADDERS } = await import(new URL('vocabulary.js', attention).href);
  const { canvasTextOf, readShot } = await import(new URL('compose.js', attention).href);
  assert.deepEqual(LIGHT_KEYS, Object.fromEntries(Object.entries(SHAPES.light).map(([word, light]) => [word, light.key])));
  assert.deepEqual(Object.keys(FOCUS_AT), LADDERS.focus);
  for (const from of LADDERS.from) {
    const shot = readShot('/a-laminated-folio', `?shot=wide&light=candlelight&focus=upper-third&from=${from}&ratio=scope`, '2026-11-16');
    const sent = readSentShot(canvasTextOf(shot));
    assert.deepEqual([sent.shot, sent.light, sent.focus, sent.from, sent.ar], ['wide', 'candlelight', 'upper third', from, [239, 100]], from);
  }
});

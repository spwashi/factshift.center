import assert from 'node:assert/strict';
import test from 'node:test';
import { asPart, FIRST_LINES, lineOfWords } from '../src/ts/spw/plain-words.ts';
import { readLine } from '../src/js/modes/spw/open-forms.ts';

test('what someone types becomes words to move', () => {
  assert.equal(lineOfWords('soil, rain, sun'), '{soil, rain, sun}');
  assert.equal(lineOfWords('my big idea'), '{my; big; idea}', 'a sentence has an order');
  assert.equal(lineOfWords('swim; eat lunch; nap'), '{swim, eat lunch, nap}', 'a phrase stays together');
  assert.equal(lineOfWords('a day at the lake: swim, eat, nap'), 'a-day-at-the-lake{swim, eat, nap}', 'a colon says what holds the rest');
  assert.equal(lineOfWords('What is love?'), '{What; is; love?}', 'and a closing mark is a mark');
  assert.equal(lineOfWords('  We left.  Then it rained. '), '{We left; Then it rained}');
  assert.equal(lineOfWords(''), '');
});

test('the lines an empty table offers read whole, and each says a different thing', () => {
  const readings = FIRST_LINES.map(line => readLine(line));
  assert.ok(readings.every(({ whole, parts }) => whole && parts.length === 3));
  assert.deepEqual(readings.map(({ separator, slots }) => `${separator} ${Object.keys(slots)}`), [', body', '~> body', ', body,scene']);
});

test('a line stays as it was typed', () => {
  for (const line of ['garden', 'garden{soil, rain}', 'song{verse ~> chorus}', 'friend & family', '{a, b}', '*idea']) assert.equal(lineOfWords(line), line);
});

test('whatever is typed, the canvas can read it', () => {
  const long = 'I want to tell you about the time we drove all night to see the lake come up with the sun';
  assert.equal(lineOfWords(long), `{${long}}`, 'too many words to set out one by one');
  for (const typed of ['see https://example.com/a?b=1&c=2 later', 'he said "no" twice', 'open { and never closed', ':) ok then', '3.5 miles, 10:30', 'a -- b', '((( hm', 'caf\u00e9 \u591c \ud83d\ude42', 'x: ', '...', '$5 for #2 @noon']) {
    const line = lineOfWords(typed);
    assert.ok(!line || readLine(line).whole, `${typed} \u2192 ${line}`);
  }
});

test('a loose note joins a body in its own words, quoted where they would read as anything else', () => {
  assert.equal(asPart('rain'), 'rain');
  assert.equal(asPart('what the garden is for'), 'what the garden is for');
  assert.equal(asPart('salt, heat'), '"salt, heat"', 'one note stays one part');
  assert.equal(asPart('  '), '');
});

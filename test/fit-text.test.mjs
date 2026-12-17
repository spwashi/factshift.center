import test from 'node:test';
import assert from 'node:assert/strict';
import { charsIn, clip } from '../src/js/util/fit-text.ts';
import { closedCut, summarize } from '../src/js/modes/spw/line-summary.ts';

test('clip leaves text that fits as it is', () => {
  assert.equal(clip('water_at_dawn', 18), 'water_at_dawn');
  assert.equal(clip('', 4), '');
});

test('clip keeps a joined name by its head and its tail, cut at joints', () => {
  assert.equal(clip('seedlings_of_the_northern_meadow', 18), 'seedlings…meadow');
  assert.equal(clip('seedlings_of_the_northern_meadow', 24), 'seedlings_of_the…meadow');
  assert.equal(clip('src/js/ui/held-expressions.ts', 18), 'src…expressions.ts');
});

test('clip keeps both ends of a pair and says less inside it', () => {
  assert.equal(clip('(atlas_of_the_backyard)', 18), '(atlas…backyard)');
  assert.match(clip('[careful_observation]', 18), /^\[care.*….*observation\]$/);
});

test('clip ends a phrase after its last whole word', () => {
  assert.equal(clip('the reader keeps losing its place in long files', 18), 'the reader keeps…');
  assert.equal(clip('return to the selected occurrence', 12), 'return to…');
});

test('clip never says more than its room', () => {
  const texts = [
    'seedlings_of_the_northern_meadow', '(atlas_of_the_backyard)', 'supercalifragilistic',
    'the reader keeps losing its place', 'world:L12:part3:word', '[a]', 'ab',
  ];
  for (const text of texts) {
    for (let chars = 0; chars <= text.length + 1; chars += 1) {
      assert.ok(clip(text, chars).length <= chars, `${text} at ${chars}: ${clip(text, chars)}`);
    }
  }
});

test('charsIn counts whole characters across a width', () => {
  assert.equal(charsIn(120, 12), 10);
  assert.equal(charsIn(125, 12), 10);
  assert.equal(charsIn(0, 12), 0);
  assert.equal(charsIn(120, 0), 0);
});

const EPISODE = '#[episode]{ ~[scene]{ the reader keeps losing its place in long files } ![change]{ return to the selected occurrence in the original script } *[verify]{ npm test passes } }';
const GARDEN = 'garden[careful_observation]{ seedlings_of_the_northern_meadow, water_at_dawn, compost[slow]{ leaves, coffee_grounds } }(atlas_of_the_backyard)';

test('summarize keeps the first of the statements a body writes side by side', () => {
  assert.equal(summarize(EPISODE, 34), '#[episode]{ ~[scene]{ … } … }');
  assert.equal(summarize(EPISODE, 48), '#[episode]{ ~[scene]{ … } ![change]{ … } … }');
  assert.equal(summarize(EPISODE, 60), '#[episode]{ ~[scene]{ … } ![change]{ … } *[verify]{ … } }');
});

test('summarize folds the slots a word wears before it cuts', () => {
  assert.equal(summarize(GARDEN, 34), 'garden[careful_observation]{…}(…)');
  assert.equal(summarize(GARDEN, 24), 'garden[…]{…}(…)');
  assert.equal(summarize(GARDEN, 60), 'garden[careful_observation]{ … }(atlas_of_the_backyard)');
});

test('summarize stays within its budget', () => {
  for (const line of [EPISODE, GARDEN]) {
    for (let budget = 4; budget <= line.length; budget += 3) {
      assert.ok(summarize(line, budget).length <= budget, `${budget}: ${summarize(line, budget)}`);
    }
  }
});

test('closedCut ends after a whole word and closes what it leaves open', () => {
  assert.equal(closedCut('garden[care]{ seed, water, compost }', 22), 'garden[care]{ seed…}');
  assert.equal(closedCut('~#goal: "Give feature work a stable surface"', 30), '~#goal: "Give feature work a…"');
  assert.equal(closedCut('short', 10), 'short');
});

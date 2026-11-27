import test from 'node:test';
import assert from 'node:assert/strict';
import { stageHref } from '../src/js/modes/spw/stage-address.ts';

test('a held line is written into the address', () => {
  const href = stageHref('https://factshift.center/', '~{warm_furrow}@boof');
  const url = new URL(href);
  assert.equal(url.searchParams.get('spw'), '~{warm_furrow}@boof');
});

test('an empty hand leaves a shared address alone', () => {
  const start = 'https://factshift.center/?spw=~%7Bwarm_furrow%7D%40boof';
  assert.equal(stageHref(start, ''), start);
});

test('a line joins an address that already has other parameters', () => {
  const url = new URL(stageHref('https://factshift.center/?frame=1', '~{warm_furrow}@boof'));
  assert.equal(url.searchParams.get('frame'), '1');
  assert.equal(url.searchParams.get('spw'), '~{warm_furrow}@boof');
});

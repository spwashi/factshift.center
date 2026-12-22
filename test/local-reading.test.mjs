import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectLocalReading, previewResource, quantityOf, sayRemaining } from '../src/js/modes/spw/local-reading.ts';

const line = 'visit[scenario]{available[observed]{40USD},required[estimate]{30USD}}';
const spanOf = (source, value) => ({ start: source.indexOf(value), end: source.indexOf(value) + value.length });

test('select a numeric node to inherit its written status and inspect the nearest scenario', () => {
  const reading = inspectLocalReading(line, spanOf(line, '40USD'));
  assert.deepEqual(reading.path, ['visit', 'available', '40USD']);
  assert.equal(reading.status, 'observed');
  assert.equal(reading.quantity.unit, 'USD');
  assert.equal(reading.quantity.value, 40);
  assert.equal(reading.comparison.required.value, 30);
  assert.deepEqual(previewResource(reading.comparison, 45), { remaining: 15, coverage: 1.5, sufficient: true });
  assert.equal(previewResource(reading.comparison, 20).remaining, -10);
  assert.equal(previewResource(reading.comparison, -1), undefined);
});

test('units, intervals and unknown provenance stay explicit', () => {
  assert.equal(quantityOf('75%').value, 75);
  assert.equal(quantityOf('20..40USD').high, 40);
  assert.equal(quantityOf('20..40USD').exact, false);
  assert.equal(quantityOf('20 ± 3').uncertainty, 3);
  assert.equal(quantityOf('2026-12-18'), undefined);
  assert.equal(inspectLocalReading('4').status, 'unspecified');
  assert.ok(inspectLocalReading('visit[scenario]{available{40USD},required{30EUR}}').comparisonNote);
  assert.ok(inspectLocalReading('visit[scenario]{available{20..40USD},required{30USD}}').comparisonNote);
  assert.ok(inspectLocalReading('visit[scenario]{available{40USD},available{50USD},required{30USD}}').comparisonNote);
});

test('separate contexts cannot satisfy one another', () => {
  const source = 'plan{visit[scenario]{available{40USD}},studio[scenario]{required{30USD}}}';
  const reading = inspectLocalReading(source, spanOf(source, '40USD'));
  assert.equal(reading.comparison, undefined);
  assert.ok(reading.comparisonNote);
  assert.equal(inspectLocalReading(source).comparison, undefined);
});

test('interpretations and claims are readings, not assertions by the app', () => {
  const source = 'faith[question]{purpose[claim]{mission},choice[interpretation]{willingness}}';
  const reading = inspectLocalReading(source, spanOf(source, 'willingness'));
  assert.deepEqual(reading.path, ['faith', 'choice', 'willingness']);
  assert.equal(reading.status, 'interpretation');
  assert.equal(reading.quantity, undefined);
  assert.equal(inspectLocalReading(source, { start: -2, end: 1 }), undefined);
});

test('an authored fit models local usable share without changing the original quantities', () => {
  const reading = inspectLocalReading('visit[scenario]{available[estimate]{40USD},required[estimate]{30USD},fit[estimate]{80%}}');
  const { comparison } = reading;
  assert.equal(comparison.fit.value, 80);
  assert.equal(previewResource(comparison, 40).remaining, 2);
  assert.equal(previewResource(comparison, 40, 50).remaining, -10);
  assert.equal(previewResource(comparison, 40, 120), undefined);
  assert.equal(comparison.available.value, 40);
  assert.ok(inspectLocalReading('visit[scenario]{available{40USD},required{30USD},fit{101%}}').comparisonNote);
});

test('abstract scores stay local to their written measurement basis and purpose', () => {
  const source = 'attention[scenario]{available[estimate]{8points},required[target]{5points},fit[estimate]{75%},basis{self_rated_attention},period{one_session},effect{sustain}}';
  const { comparison } = inspectLocalReading(source);
  assert.equal(comparison.basis, 'self_rated_attention');
  assert.equal(comparison.period, 'one_session');
  assert.equal(comparison.effect, 'sustain');
  assert.equal(previewResource(comparison, 8).remaining, 1);
  assert.ok(inspectLocalReading('work[scenario]{available{8h},required{5slots}}').comparisonNote);
  assert.equal(inspectLocalReading('work[scenario]{available{8h},required{5h}}').comparison.available.unit, 'h');
});

test('local readings retain original offsets when a line has surrounding whitespace', () => {
  const source = '  task[scenario]{available[estimate]{4h},required{2h}}  ';
  const read = inspectLocalReading(source, spanOf(source, '4h'));
  assert.equal(read.quantity.value, 4);
  assert.equal(read.status, 'estimate');
  assert.equal(read.comparison.scopeWord.start, 2);
});

test('a scenario says what it leaves in a few words', () => {
  const { comparison } = inspectLocalReading('visit[scenario]{available{40USD}, required{30USD}, fit{80%}}');
  assert.equal(sayRemaining(comparison), '2 USD left');
  assert.equal(sayRemaining(comparison, 40, 70), '2 USD short');
  assert.equal(sayRemaining(comparison, -1), undefined);
});

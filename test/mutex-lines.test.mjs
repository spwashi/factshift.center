// The canvas reads mutex.buzz's schedule and says what holds the lock in the same lines the lock's own page writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { holdAt, isMutexTitle, liveLines } from '../src/js/ui/mutex-lines.ts';

const HOLDS = [
  { cycle: 'A', title: 'Lined stage facade', since: '2026-11-01T00:00:00.000Z', releasesAt: '2026-11-14T00:00:00.000Z' },
  { cycle: 'B', title: 'Teal Stripes Vibes wash', since: '2026-11-14T00:00:00.000Z', releasesAt: '2026-11-27T00:00:00.000Z' },
  { cycle: 'C', title: 'factshift cabinet', since: '2026-11-27T00:00:00.000Z', releasesAt: '2026-12-01T00:00:00.000Z' },
];

test('the title mutex.buzz, with a mark or slots, reads the lock; another site or a sentence does not', () => {
  for (const title of ['mutex.buzz', ' ^mutex.buzz ', 'mutex.buzz{lock}', 'Mutex.Buzz']) assert.ok(isMutexTitle(title), title);
  for (const title of ['mutex.buzz.extra', 'mutex', 'attention.productions', 'see mutex.buzz']) assert.ok(!isMutexTitle(title), title);
});

test('the hold open now, as the lines mutex.buzz writes for it (workers/mutex-buzz/src/lock.js nowLine and turnLine)', () => {
  const now = Date.parse('2026-11-16T13:30:00Z');
  const hold = holdAt(HOLDS, now);
  assert.equal(hold.cycle, 'B');
  assert.deepEqual(liveLines(hold, now), ['*holds[B]{teal stripes vibes wash}(november 14 ~> november 26)', '%turn[62/312]{hour}']);
  // Its first and last hours, and a short month's last hold.
  assert.equal(liveLines(hold, Date.parse(hold.since))[1], '%turn[1/312]{hour}');
  assert.equal(liveLines(hold, Date.parse(hold.releasesAt) - 1)[1], '%turn[312/312]{hour}');
  assert.equal(liveLines(HOLDS[2], Date.parse('2026-11-30T23:00:00Z'))[0], '*holds[C]{factshift cabinet}(november 27 ~> november 30)');
  assert.equal(holdAt(HOLDS, Date.parse('2027-01-01T00:00:00Z')), null, 'past the schedule, no hold');
});

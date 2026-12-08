import test from 'node:test';
import assert from 'node:assert/strict';
import { debugFaceOf, debugStatus, runHeading } from '../src/js/modes/debug/status.ts';

test('the debug menu names its face and the last run', () => {
  assert.equal(debugFaceOf('kept'), 'kept');
  assert.equal(debugFaceOf('happened'), 'happened');
  assert.equal(debugFaceOf(undefined), 'happened');
  assert.equal(debugStatus('happened'), '$debug[happened]');
  assert.equal(debugStatus('kept'), '$debug[kept]');
  assert.equal(runHeading(0), '$run');
  assert.equal(runHeading(1), '$run[1 issue]');
  assert.equal(runHeading(2), '$run[2 issues]');
});

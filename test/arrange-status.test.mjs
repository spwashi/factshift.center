import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangeStatus, spanStatus } from '../src/js/ui/arrange-status.ts';

test('a tool names its place, then the verbs that can act there', () => {
  assert.equal(
    arrangeStatus('.node@{#,#,#,#}', 'room', ['stay', 'let go', 'figure']),
    '=scale[room] .node@{#,#,#,#}{stay, let go, figure}',
  );
  assert.equal(arrangeStatus('.node(selection=)', 'close', []), '=scale[close] .node(selection=)');
  assert.equal(spanStatus(12, 40), 'span{↕ 12, ↔ 40}');
});

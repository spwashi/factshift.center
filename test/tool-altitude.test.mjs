import test from 'node:test';
import assert from 'node:assert/strict';
import { nodeToolPlace } from '../src/js/ui/tool-altitude.ts';

test('the node tool names its altitude apart from the mode', () => {
  assert.deepEqual(nodeToolPlace({ nodes: 0, selected: 0, frame: '' }), { kind: 'empty', expr: '.node{}' });
  assert.deepEqual(nodeToolPlace({ nodes: 8, selected: 0, frame: '' }), { kind: 'field', expr: '.node(selection=)' });
  assert.equal(nodeToolPlace({ nodes: 8, selected: 3, frame: '' }).expr, '.node@{#,#,#}');
  assert.equal(nodeToolPlace({ nodes: 8, selected: 0, frame: '#>departure · contact' }).kind, 'frame');
  assert.equal(
    nodeToolPlace({ nodes: 8, selected: 2, frame: '#>departure · contact' }).expr,
    '.node #>departure @{#,#}',
  );
  assert.equal(nodeToolPlace({ nodes: 12, selected: 8, frame: '' }).expr, '.node@{# × 8}');
});

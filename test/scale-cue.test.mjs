import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBodyThreshold,
  classifyStageThreshold,
  formatScaleCue,
} from '../src/js/ui/scale-cue.ts';

test('formatScaleCue identifies cognitive plane and action threshold cleanly', () => {
  assert.deepEqual(
    formatScaleCue({ plane: 'node', label: 'seed', radius: 34.4 }),
    { planeTag: '@node[seed]', text: '@node[seed] · r=34', armed: false },
  );

  assert.deepEqual(
    formatScaleCue({ plane: 'selection', count: 3, scale: 1.25 }),
    { planeTag: '@sel[3]', text: '@sel[3] · ×1.25', armed: false },
  );

  assert.deepEqual(
    formatScaleCue({ plane: 'stage', scale: 1.42, action: '#>enter · garden', armed: true }),
    { planeTag: '@stage', text: '@stage · ×1.42 → #>enter · garden', armed: true },
  );
});

test('stage and body threshold classifiers preview and arm octave transitions', () => {
  // Ordinary resizing (0.68×..1.49×) never arms navigation.
  assert.deepEqual(classifyStageThreshold(1.35, { targetName: 'garden' }), { armed: false });
  assert.deepEqual(classifyStageThreshold(0.75, { inEnteredFrame: true, parentName: 'index' }), { armed: false });
  assert.deepEqual(classifyStageThreshold(1.6, { targetName: 'garden' }), {
    action: '#>keep · garden',
    armed: false,
  });
  assert.deepEqual(classifyStageThreshold(2.05, { targetName: 'garden' }), {
    action: '#>enter · garden',
    armed: true,
  });
  assert.deepEqual(classifyStageThreshold(0.65, { inEnteredFrame: true, parentName: 'index' }), {
    action: '^near · index',
    armed: false,
  });
  assert.deepEqual(classifyStageThreshold(0.45, { inEnteredFrame: true, parentName: 'index' }), {
    action: '^up · index',
    armed: true,
  });

  assert.deepEqual(classifyBodyThreshold(0.65, { bodyName: 'notes', folded: false }), {
    action: '~fold · {notes}',
    armed: true,
  });
  assert.deepEqual(classifyBodyThreshold(1.35, { bodyName: 'notes', folded: true }), {
    action: '^open · {notes}',
    armed: true,
  });
});

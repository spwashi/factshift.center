// attention.productions as the title rolls the canvas into its viewfinder; a shot sent from there does not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isAttentionTitle } from '../src/js/ui/attention-stage.ts';

test('the title attention.productions, with a mark or slots, is the page; a shot or another site is not', () => {
  for (const title of ['attention.productions', '  attention.productions ', '^attention.productions', 'attention.productions[scope]{frame}', 'Attention.Productions']) assert.ok(isAttentionTitle(title), title);
  for (const title of ['!shot[close-up]{a laminated folio}(lamplight)<85mm>', 'attention.productions.extra', 'attention', 'mutex.buzz', 'see attention.productions', 'attention.productions-two']) assert.ok(!isAttentionTitle(title), title);
});

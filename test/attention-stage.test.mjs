// attention.productions as the title rolls the canvas into its viewfinder; a shot sent from there does not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isAttentionTitle } from '../src/js/ui/attention-stage.ts';

test('the title attention.productions, with a mark or slots, is the page; a shot or another site is not', () => {
  for (const title of ['attention.productions', '  attention.productions ', '^attention.productions', 'attention.productions[scope]{frame}', 'Attention.Productions']) assert.ok(isAttentionTitle(title), title);
  for (const title of ['!shot[close-up]{a laminated folio}(lamplight)<85mm>', 'attention.productions.extra', 'attention', 'mutex.buzz', 'see attention.productions', 'attention.productions-two']) assert.ok(!isAttentionTitle(title), title);
});

test('entered, attention.productions says the step in and where it came from, and opens from where the step began', async () => {
  const { enteredSlate, isEnteredSearch, readEnterMark } = await import('../src/js/ui/attention-stage.ts');
  const parent = new URLSearchParams({ spw: '^studio{attention.productions.mutex.buzz}' }).toString();
  const search = `?${new URLSearchParams({ spw: 'attention.productions', frame: 'anatomy:word', in: parent })}`;
  assert.ok(isEnteredSearch(search));
  assert.ok(!isEnteredSearch('?spw=attention.productions'), 'typed or sent as a title, it was not entered');
  assert.equal(enteredSlate(search), '#>enter · attention.productions · from studio');
  assert.equal(enteredSlate('?frame=anatomy:word&in='), '#>enter · attention.productions');
  const compound = `?${new URLSearchParams({ spw: 'attention.productions', frame: 'a:word', in: new URLSearchParams({ spw: 'attention.productions & mutex.buzz' }).toString() })}`;
  assert.equal(enteredSlate(compound), '#>enter · attention.productions · from attention.productions & mutex.buzz', 'from a line it begins, the line');
  const now = 1_000_000;
  assert.deepEqual(readEnterMark(JSON.stringify({ x: 0.25, y: 0.6, at: now - 500 }), now), { x: 0.25, y: 0.6 });
  assert.equal(readEnterMark(JSON.stringify({ x: 0.25, y: 0.6, at: now - 9000 }), now), null, 'a step in from long ago is not this one');
  assert.equal(readEnterMark(JSON.stringify({ x: 2, y: 0.6, at: now }), now), null);
  assert.equal(readEnterMark('not json', now), null);
  assert.equal(readEnterMark(null, now), null);
});

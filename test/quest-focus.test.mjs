import test from "node:test";
import assert from "node:assert/strict";
import { selectionKit } from "../src/js/modes/spw/selection.js";
import { questFocus, editFocus } from "../src/js/modes/spw/quest-focus.js";

test("the thread can merge rows without losing the original selection", () => {
  const line = "remember{remember{rain}}";
  const source = '"🫙"\n' + line + "\n  " + line;
  const start = source.lastIndexOf("remember");
  const kit = selectionKit();
  const token = kit.encode(source, start, start + 8, "backward", "word", "rev");
  const focus = questFocus(source, token, [line]);
  assert.equal(focus.number, 3);
  assert.equal(focus.line, line);
  assert.equal(kit.decode(focus.source, focus.token).start, start);
  assert.equal(questFocus(source + " ", token, [line]), null);
  const across = kit.encode(source, 0, start);
  assert.equal(questFocus(source, across, [line]).line, "");
  const field = { value: line, selectionStart: 9, selectionEnd: 17, selectionDirection: "forward" };
  assert.equal(kit.decode(line, editFocus(line, field, "rev").slice(7)).start, 9);
  field.selectionStart = 0;
  field.selectionEnd = 8;
  assert.equal(kit.decode(line, editFocus(line, field, "rev").slice(7)).role, "word");
  assert.equal(editFocus("other", field, "rev"), "");
});

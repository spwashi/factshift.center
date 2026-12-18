import assert from "node:assert/strict";
import test from "node:test";

test("manual focus leaves number keys available, automatic focus enters the field", async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) };
  try {
    const prefs = await import("../src/js/ui/tool-behavior.ts");
    const focused = [];
    const panel = { focus: () => focused.push("panel") };
    const field = { closest: () => panel, focus: () => focused.push("field") };
    prefs.openToolField(field);
    assert.equal(panel.tabIndex, -1);
    assert.equal(prefs.nodeStay(), "on");
    prefs.toggleToolFocus();
    prefs.openToolField(field);
    assert.deepEqual(focused, ["panel", "field"]);
    prefs.toggleNodeStay();
    const reloaded = await import("../src/js/ui/tool-behavior.ts?reload");
    assert.equal(reloaded.toolFocus(), "auto");
    assert.equal(reloaded.nodeStay(), "off");
  } finally {
    delete globalThis.localStorage;
  }
});

test("both choices work when browser storage is unavailable", async () => {
  const prefs = await import("../src/js/ui/tool-behavior.ts?private");
  prefs.toggleToolFocus();
  prefs.toggleNodeStay();
  assert.equal(prefs.toolFocus(), "auto");
  assert.equal(prefs.nodeStay(), "off");
});

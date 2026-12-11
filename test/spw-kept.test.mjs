import assert from "node:assert/strict";
import test from "node:test";

import { clearKept, compareWith, keep, keptLines, referenceLine } from "../src/js/modes/spw/spw-kept.ts";

test("comparing keeps the line once, and says so only the first time", () => {
  clearKept();
  const first = compareWith("garden[care]{seed, water}");
  assert.equal(first.added, true);
  assert.deepEqual(first.letGo, []);
  assert.equal(referenceLine(), "garden[care]{seed, water}");
  compareWith("");
  assert.equal(referenceLine(), "");
  assert.equal(keptLines().length, 1, "stopping a comparison leaves the line kept");
  const again = compareWith("garden[care]{seed, water}");
  assert.equal(again.added, false);
});

test("past eight kept lines the oldest goes and is named, never the reference", () => {
  clearKept();
  compareWith("first{a}");
  for (let index = 1; index < 8; index++) keep(`line${index}{a}`);
  assert.equal(keptLines().length, 8);
  const ninth = keep("ninth{a}");
  assert.equal(ninth.added, true);
  assert.deepEqual(ninth.letGo, ["line1{a}"], "the reference stays; the oldest other line goes");
  assert.equal(referenceLine(), "first{a}");
  assert.ok(!keptLines().some(each => each.line === "line1{a}"));
});

test("an empty line keeps nothing and compares with nothing", () => {
  clearKept();
  assert.deepEqual(keep("   "), { kept: null, added: false, letGo: [] });
  assert.deepEqual(compareWith(""), { kept: null, added: false, letGo: [] });
  assert.equal(referenceLine(), "");
});

import assert from "node:assert/strict";
import test from "node:test";

import { SLOT_TITLE, roomForSceneTitle, slotTitleExtra, slotWrap } from "../src/js/modes/spw/slot-titles.ts";

// A phone's document map cell is 288px, 276px inside; a ( ) band is half of it, a < > band 0.6.
test("a scene wraps over two lines and a concept over three, as wide as its band", () => {
  assert.deepEqual(slotWrap("scene", 276 * 0.5), { chars: 17, lines: 2 });
  assert.deepEqual(slotWrap("concept", 276 * 0.6), { chars: 20, lines: 3 });
});

test("a narrow band still wraps at words, not at every other word", () => {
  assert.equal(slotWrap("scene", 40).chars, 12);
});

test("each line past the first makes the band a title's line taller", () => {
  assert.equal(slotTitleExtra(1), 0);
  assert.equal(slotTitleExtra(3), 2 * SLOT_TITLE * 1.2);
  assert.equal(slotTitleExtra(0), 0);
});

test("a ( ) band on a narrow line widens about its center so its title clears the circle", () => {
  const share = { x: 0.25, w: 0.5 };
  const narrow = roomForSceneTitle(share, 132, 26);
  assert.ok(narrow.w > share.w);
  assert.ok(Math.abs(narrow.x + narrow.w / 2 - 0.5) < 1e-9, "it stays centered");
  assert.ok(narrow.w * 132 - 2 * 26 >= 2 * (6 + 3 * 11 * 0.6), "the ( ) title fits beside the circle");
  assert.equal(roomForSceneTitle(share, 600, 26), share, "a wide line keeps its band as it was");
});

test("a leaning ( ) band widens no further than its line", () => {
  const lean = roomForSceneTitle({ x: 0.54, w: 0.42 }, 100, 26);
  assert.ok(lean.x >= 0 && lean.x + lean.w <= 1 + 1e-9);
});

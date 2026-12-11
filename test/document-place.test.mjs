import assert from "node:assert/strict";
import test from "node:test";

import { documentPlace, isKept, peekDocument, rememberLine, stepDocument, visitLine } from "../src/js/ui/document-place.ts";

// The caller says which line an edit replaces (hash-gestures.ts asks concept-history.ts).
test("an edit takes the place of the line it edits", () => {
  rememberLine("trip{home; road}");
  rememberLine("garden[care]{seed}");
  rememberLine("garden[care]{seed, water}", "garden[care]{seed}");
  rememberLine("garden[care]{seed, water, sun}", "garden[care]{seed, water}");
  assert.equal(documentPlace().line, "garden[care]{seed, water, sun}");
  assert.equal(peekDocument(-1), "trip{home; road}", "the drafts of garden are not lines of their own");
});

test("a line that edits nothing is a line of its own, and the one before stays", () => {
  rememberLine("pantry{rice}");
  rememberLine("shelf{flour}");
  assert.equal(documentPlace().line, "shelf{flour}");
  assert.equal(peekDocument(-1), "pantry{rice}");
});

test("stepping back and editing there rewrites that line where it stands", () => {
  rememberLine("orchard{soil}");
  rememberLine("meadow{grass}");
  const step = stepDocument(-1);
  assert.equal(step.place.line, "orchard{soil}");
  rememberLine("orchard{soil, shade}", "orchard{soil}");
  assert.equal(documentPlace().line, "orchard{soil, shade}");
  assert.equal(peekDocument(1), "meadow{grass}", "the edit keeps the order the lines were held in");
  assert.equal(peekDocument(-1), "shelf{flour}");
});

// The browser's back went from kitchen to pantry; ← on the hash goes on to garden, not back to kitchen.
test("a line held again keeps its place, and the cursor moves to it", () => {
  rememberLine("garden{soil, rain}");
  rememberLine("pantry{rice, oats}");
  rememberLine("kitchen{stove, sink}");
  rememberLine("pantry{rice, oats}");
  assert.equal(documentPlace().line, "pantry{rice, oats}");
  assert.equal(peekDocument(-1), "garden{soil, rain}");
  assert.equal(peekDocument(1), "kitchen{stove, sink}");
});

test("a step through history or a file visits a kept line and adds none", () => {
  const before = documentPlace().count;
  visitLine("garden{soil, rain}");
  assert.equal(documentPlace().line, "garden{soil, rain}");
  visitLine("a file's ninth line{}");
  assert.equal(documentPlace().count, before, "walking a file does not crowd out the lines held");
  assert.equal(documentPlace().line, "garden{soil, rain}", "the cursor waits on the line it last held: the hash shows it as the anchor");
  assert.equal(isKept("a file's ninth line{}"), false);
  assert.equal(isKept("garden{soil, rain}"), true);
});

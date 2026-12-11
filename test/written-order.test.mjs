import assert from "node:assert/strict";
import test from "node:test";

import { writtenOrder } from "../src/js/simulation/written-order.ts";

const names = nodes => writtenOrder(nodes).map(node => node.name);

// pantry{rice, oats, ~jar{flour, sugar}, *seed}, in the order the canvas made its nodes.
const pantry = [
  { id: "anatomy:word", name: "pantry", span: { start: 0, end: 6 } },
  { id: "anatomy:part0", name: "rice", span: { start: 7, end: 11 } },
  { id: "anatomy:part1", name: "oats", span: { start: 13, end: 17 } },
  { id: "anatomy:part3", name: "*seed", span: { start: 39, end: 44 } },
  { id: "anatomy:part2:word", name: "jar", span: { start: 19, end: 23 } },
  { id: "anatomy:part2:word:before0", name: "~" },
  { id: "anatomy:part2:part0", name: "flour", span: { start: 24, end: 29 } },
  { id: "anatomy:part2:part1", name: "sugar", span: { start: 31, end: 36 } },
];

test("a line's parts are walked as the line is written, a mark beside its word", () => {
  assert.deepEqual(names(pantry), ["pantry", "rice", "oats", "~", "jar", "flour", "sugar", "*seed"]);
});

test("a file's map walks its lines in order, each line as written", () => {
  const map = [
    { id: "world:L1:word", name: "?", span: { start: 0, end: 1 } },
    { id: "world:L0:part0:word", name: "soil", span: { start: 15, end: 19 } },
    { id: "world:L0:word", name: "garden", span: { start: 0, end: 6 } },
  ];
  assert.deepEqual(names(map), ["garden", "soil", "?"]);
});

test("a node the line does not place follows, in the order it arrived", () => {
  const made = [{ id: 41, name: "made" }, ...pantry.slice(0, 2), { id: 42, name: "also made" }];
  assert.deepEqual(names(made), ["pantry", "rice", "made", "also made"]);
});

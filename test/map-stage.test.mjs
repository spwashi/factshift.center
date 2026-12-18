import assert from "node:assert/strict";
import test from "node:test";

import { headerLine, readFrames, restoreAside, setAsideForMap } from "../src/js/modes/spw/map-stage.ts";

const SEED = [
  "#>align_use",
  "#:kind #!alignment",
  "#:intent #!stance",
  "room[laned]{spw, design, numbers, story}(four seats)<clear handoffs over one loud chorus>",
  "gate[held]{read only, lint check, explicit yes}(every run)<trust that holds when output scales>",
];

test("a frame's #: lines go to its first cell, not cells of their own", () => {
  const entries = readFrames(SEED);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries.map(entry => entry.frame), ["align_use", "align_use"]);
  assert.deepEqual(entries[0].headers, ["#:kind #!alignment", "#:intent #!stance"]);
  assert.deepEqual(entries[1].headers, []);
  assert.equal(headerLine(entries[0].headers), "#:kind #!alignment · #:intent #!stance");
});

test("a #: line written after a frame's first line still says what that frame is", () => {
  const entries = readFrames(["#>a", "one{x}", "#:kind #!late", "two{y}", "#>b", "#:kind #!other", "three{z}"]);
  assert.deepEqual(entries.map(entry => entry.headers), [["#:kind #!late"], [], ["#:kind #!other"]]);
});

test("lines with no frame keep an empty frame and no headers", () => {
  assert.deepEqual(readFrames(["one{x}", "", "two{y}"]), [
    { line: "one{x}", frame: "", headers: [] },
    { line: "two{y}", frame: "", headers: [] },
  ]);
});

const stage = () => ({
  nodes: [
    { id: "world:L0:word", kind: "anatomy + word" },
    { id: "loose", kind: "spw" },
    { id: "edge", kind: "spw + word" },
    { id: "anatomy:word", kind: "anatomy + word" },
    { id: "reading:part0", kind: "reading + part" },
    { id: "pin:gate", kind: "anatomy + absent" },
  ],
  links: [
    { source: "loose", target: "edge", kind: "spw" },
    { source: "anatomy:word", target: "anatomy:part0", kind: "anatomy + defines" },
    { source: "reading:word", target: "reading:part0", kind: "reading + defines" },
    { source: "world:L0:word", target: "world:L0:part0", kind: "anatomy + defines" },
  ],
  regions: [
    { id: "world-cell:0" },
    { id: "world-head:0" },
    { id: "anatomy:definition" },
    { id: "reading:frame" },
    { id: "room · 4" },
  ],
});

test("the map sets aside what it is drawn over, and keeps only its own", () => {
  const { stays, aside } = setAsideForMap(stage());
  assert.deepEqual(stays.nodes.map(node => node.id), ["world:L0:word"]);
  assert.deepEqual(stays.regions.map(region => region.id), ["world-cell:0", "world-head:0"]);
  assert.deepEqual(stays.links.map(link => link.source), ["world:L0:word"]);
  assert.deepEqual(aside.nodes.map(node => node.id), ["loose", "edge"], "a held line's anatomy and reading are not set aside: holding it draws them again");
  assert.deepEqual(aside.links.map(link => `${link.source}->${link.target}`), ["loose->edge"]);
  assert.deepEqual(aside.regions.map(region => region.id), ["room · 4"]);
});

test("putting the map away brings back what it set aside, once", () => {
  const { aside } = setAsideForMap(stage());
  const now = { nodes: [{ id: "anatomy:word", kind: "anatomy + word" }, { id: "edge", kind: "spw + word" }], links: [], regions: [{ id: "anatomy:definition" }] };
  const back = restoreAside(now, aside);
  assert.deepEqual(back.nodes.map(node => node.id), ["anatomy:word", "edge", "loose"]);
  assert.deepEqual(back.links.map(link => `${link.source}->${link.target}`), ["loose->edge"]);
  assert.deepEqual(back.regions.map(region => region.id), ["anatomy:definition", "room · 4"]);
});

test("a link set aside comes back only between nodes that are there", () => {
  const aside = { nodes: [{ id: "a" }], links: [{ source: { id: "a" }, target: { id: "gone" } }], regions: [] };
  assert.deepEqual(restoreAside({ nodes: [], links: [], regions: [] }, aside).links, []);
});

test("a node whose own id only begins with a line's word is not the line's", () => {
  const { aside } = setAsideForMap({
    nodes: [{ id: "reading-list", kind: "spw" }, { id: "anatomy-notes", kind: "spw" }, { id: "reading:part0", kind: "spw" }],
    links: [{ source: "reading-list", target: "anatomy-notes", kind: "spw" }],
    regions: [{ id: "anatomy-notes" }, { id: "anatomy:definition" }],
  });
  assert.deepEqual(aside.nodes.map(node => node.id), ["reading-list", "anatomy-notes"]);
  assert.equal(aside.links.length, 1);
  assert.deepEqual(aside.regions.map(region => region.id), ["anatomy-notes"]);
});

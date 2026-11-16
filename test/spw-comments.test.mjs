import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpwExpressions, stripSpwComments, stripSpwInlineComment } from '../src/js/modes/spw/spw-tree.ts';
import { readLine } from '../src/js/vendor/spw-reader/reader.min.js';

// Two of spw.quest's guide files (workers/spw-quest/src/examples.js, 2026-11-16), as the
// canvas is handed them. The old cutter took any # after a space unless > : [ { ( @ came
// next: it dropped #!data, the pipeline's #index step, and the tails of bfs, dfs and memo,
// whose braces then never closed. The cutter now drops only what the reader calls a comment.
const PIPELINE = "#>order_pipeline\n#:pipeline #!data\n@records: ~\"./records.spw#schema\"\n@review: ~\"./review.spw\"\n\nsource = $orders[csv]{id, customer, qty, price}\nsteps = path{\n  .ground{utc, usd};\n  =schema{qty, price};\n  ?keep[valid]{qty, price};\n  !map{total};\n  &join{customers};\n  ^group[by]{customer};\n  %sum{total};\n  *rank[desc]{total};\n  #index{customer};\n  @show[top]{ten};\n  ~next{page}\n}\nrun = {source ~> steps ~> report}\n\n?[\"Which step must run before the sum?\"]{\n  ~#expect: `the keep, so a bad row never reaches %sum`\n  !probe{ \"move ?keep below %sum and read what the total now counts\" }\n}";
const ALGORITHMS = "#>algorithms\n#:study #!computing\n@primitives: ~\"./primitives.spw\"\n@pipeline: ~\"./pipeline.spw#steps\"\n\nbinary_search = path{\n  =range{low, high};\n  ~halve{mid};\n  ?compare{target};\n  @return{index}\n}<log_n>\nmerge_sort = path{~split{half}; *sort{each}; ^merge{runs}}<n_log_n>\nbfs = path{=queue{start}; ~visit{edges}; #seen{node}}<v_plus_e>\ndfs = path{=stack{start}; ~descend{edges}; #seen{node}}<v_plus_e>\nwindow = path{=edges{left, right}; ~slide; %sum{inside}}<n>\nmemo = path{?seen{subproblem}; !solve; #keep{answer}}<states>\n\n?[\"Which of these answers which page links to which?\"]{\n  ~#expect: `bfs, one hop at a time from the page you start on`\n  !probe{ \"walk the site's links from Home and count hops to each page\" }\n}";

test('a # span the reader reads as a mark, a particle or a name stays', () => {
  const pipeline = stripSpwComments(PIPELINE);
  assert.ok(pipeline.includes('#:pipeline #!data'), 'the file says what it is and its aim');
  assert.ok(pipeline.includes('#index{customer};'), 'the pipeline keeps its index step');
  assert.equal(stripSpwComments(ALGORITHMS), ALGORITHMS, 'nothing in the algorithms file is a comment');
  for (const name of ['bfs', 'dfs']) assert.ok(stripSpwComments(ALGORITHMS).includes('#seen{node}}<v_plus_e>'), name);
  assert.ok(stripSpwComments(ALGORITHMS).includes('#keep{answer}}<states>'), 'memo');
});

test('the algorithms file splits into its own statements, with no tail fused onto the next', () => {
  const statements = parseSpwExpressions(ALGORITHMS);
  for (const head of ['bfs = ', 'dfs = ', 'window = ', 'memo = ']) {
    const found = statements.filter((s) => s.trim().startsWith(head));
    assert.equal(found.length, 1, head);
  }
  const bfs = statements.find((s) => s.trim().startsWith('bfs = '));
  assert.ok(bfs.trim().endsWith('#seen{node}}<v_plus_e>'), 'bfs ends where its braces close');
  assert.ok(parseSpwExpressions(PIPELINE).some((s) => s.includes('#index{customer}')), 'the pipeline keeps its index step as a statement');
});

test('what the reader tokenizes as a comment is still dropped', () => {
  assert.equal(stripSpwInlineComment('x = y # a note'), 'x = y');
  assert.equal(stripSpwComments('a{b}\n# a heading comment\nc{d}'), 'a{b}\n\nc{d}');
  assert.equal(stripSpwInlineComment('link = ~"./a.spw#frag"'), 'link = ~"./a.spw#frag"', 'a # inside a string is not a comment');
});

test('the held line keeps !(alarm) and (alarm)! apart by order, with the same slots', () => {
  const a = readLine('!(alarm)'), b = readLine('(alarm)!');
  assert.equal(a.word.text, '!'); assert.equal(b.word.text, '!');
  assert.equal(a.slots.scene.text, 'alarm'); assert.equal(b.slots.scene.text, 'alarm');
  assert.deepEqual(a.order, ['word', 'scene']);
  assert.deepEqual(b.order, ['scene', 'word']);
});

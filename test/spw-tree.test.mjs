import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySpwInput,
  crawlSpwPath,
  extractSpwReferences,
  getCurrentSpwDir,
  getSpwNode,
  hasSpwTreeDocs,
  ingestSpwDocument,
  listSpwChildren,
  loadSampleSpwDoc,
  parseSpwExpressions,
  resetSpwTree,
  resolveSpwPath,
  SAMPLE_SPW_PATH,
  stripSpwInlineComment,
} from '../src/js/modes/spw/spw-tree.ts';

test('stripSpwInlineComment drops trailing comments without corrupting quoted strings or Spw headers', () => {
  assert.equal(
    stripSpwInlineComment('@workbench: ~"./workbench-report.spw"  # pointer outside bundle'),
    '@workbench: ~"./workbench-report.spw"',
  );
  assert.equal(
    stripSpwInlineComment('#>spw_index'),
    '#>spw_index',
  );
  assert.equal(
    stripSpwInlineComment('~"./file.spw#section"  # keep fragment'),
    '~"./file.spw#section"',
  );
});

test('parseSpwExpressions and classifySpwInput distinguish spw.quest scripts, snippets, URLs, and prose', () => {
  const questScript = `#>quest_garden
#:ritual
@seed: ~"./surfaces/factshift-center.spw"  # linked substrate
garden[care]{
  soil,
  water,
}
`;
  const exprs = parseSpwExpressions(questScript);
  assert.equal(exprs.length, 4);
  assert.equal(exprs[2], '@seed: ~"./surfaces/factshift-center.spw"');

  const cls = classifySpwInput(questScript, '/.spw/index.spw');
  assert.equal(cls.kind, 'spw-script');
  assert.deepEqual(cls.frames, ['quest_garden']);
  assert.deepEqual(cls.tags, ['ritual']);
  assert.equal(cls.references[0].resolvedPath, '/.spw/surfaces/factshift-center.spw');

  assert.equal(classifySpwInput('seed[grow]{light}').kind, 'spw-snippet');
  assert.equal(classifySpwInput('https://spw.quest/foo.spw').kind, 'spw-url');
  assert.equal(classifySpwInput('https://factshift.center/?spw=a%5Bb%5D').kind, 'spw-url');
  assert.equal(classifySpwInput('just a plain sentence').kind, 'prose-or-prompt');
});

test('resolveSpwPath handles relative ./ and ../ directory navigation cleanly', () => {
  assert.deepEqual(
    resolveSpwPath('/.spw/caches/index.spw', '../surfaces/factshift-center.spw#stage'),
    { path: '/.spw/surfaces/factshift-center.spw', fragment: 'stage' },
  );
  assert.deepEqual(
    resolveSpwPath('/.spw/index.spw', './conventions/css-instruction.spw'),
    { path: '/.spw/conventions/css-instruction.spw', fragment: undefined },
  );
});

test('spw-tree starts empty by default, supports opt-in sample, and expands linked concepts on ingest/crawl', async () => {
  resetSpwTree();
  assert.equal(hasSpwTreeDocs(), false);
  assert.equal(getCurrentSpwDir(), '/');
  assert.deepEqual(listSpwChildren('/'), []);

  // Explicit opt-in sample loads cleanly without automatic repo-plumbing seeds.
  const sample = loadSampleSpwDoc();
  assert.equal(sample.node.path, SAMPLE_SPW_PATH);
  assert.equal(hasSpwTreeDocs(), true);

  resetSpwTree();
  ingestSpwDocument('/.spw/pasted/quest.spw', `#>quest_entry
@companion: ~"../conventions/new-lens.spw#focus"  # unvisited link
`, 'pasted');

  assert.equal(getCurrentSpwDir(), '/.spw/pasted');
  const stub = getSpwNode('/.spw/conventions/new-lens.spw');
  assert.ok(stub);
  assert.equal(stub.origin, 'linked');
  assert.equal(stub.source, '');

  const crawled = await crawlSpwPath('/.spw/conventions/new-lens.spw', async (url) => {
    if (url.endsWith('/conventions/new-lens.spw')) {
      return {
        ok: true,
        text: async () => `#>new_lens
@deeper: ~"./deeper-leaf.spw"
lens[focus]{ attention }`,
      };
    }
    return { ok: false, text: async () => '' };
  });

  assert.equal(crawled.ok, true);
  assert.equal(crawled.status, 'crawled');
  assert.equal(crawled.addedRefs, 1);
  assert.equal(getSpwNode('/.spw/conventions/deeper-leaf.spw')?.origin, 'linked');

  const refs = extractSpwReferences('~"./a.spw" + @other: ~"../b.spw"', '/.spw/conventions/new-lens.spw');
  assert.equal(refs.length, 2);
  assert.equal(refs[1].alias, 'other');
  assert.equal(refs[1].resolvedPath, '/.spw/b.spw');
});

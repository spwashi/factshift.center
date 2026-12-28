import test from 'node:test';
import assert from 'node:assert/strict';
import { owed, readPaint } from '../src/js/modes/spw/line-paint.ts';
import { formatSpw } from '../src/js/modes/spw/line-format.ts';
import { impliedClosers } from '../src/js/modes/spw/open-forms.ts';
import { parseSpwExpressions } from '../src/js/modes/spw/spw-tree.ts';
import { SPW_LINE_LIMIT, SPW_QUERY_READ_LIMIT } from '../src/js/modes/spw/stage-address.ts';

test('owed ignores apostrophes, comments, and arrows in both directions', () => {
  assert.equal(owed("don't{drop}"), '');
  assert.equal(owed("creator's[note]{keep}"), '');
  assert.equal(owed('a <~ b'), '', '<~ arrow tail is not an unclosed concept brace');
  assert.equal(owed('a <- b'), '', '<- arrow tail is not an unclosed concept brace');
  assert.equal(owed('a ~> b -> c'), '');
  assert.equal(owed('#>frame_name'), '');
  assert.equal(owed('>>[2026-12-28] note — check'), '');
  assert.equal(owed('home{a} // (comment with unclosed paren'), '');
  assert.equal(owed('# heading with (unclosed paren\nhome{a}'), '');
  assert.equal(owed('garden[season]{\n  soil,\n  water\n}'), '');
  assert.equal(owed('garden[season]{\n  soil'), '}');
});

test('impliedClosers ignores <~ and <- arrows and escaped quotes', () => {
  assert.equal(impliedClosers('a <~ b'), '');
  assert.equal(impliedClosers('a <- b'), '');
  assert.equal(impliedClosers('say["a \\" [ b"]'), '');
  assert.equal(impliedClosers('home{a // (note'), '}');
});

test('readPaint highlights multi-line blocks cleanly without phantom ghost closers or t-rest errors', () => {
  const doc = [
    '# spatial sketch',
    '#>garden_sketch',
    'garden[season]{',
    '  soil[loam]{ moisture, warmth },',
    '  canopy[light]{ shade, breeze }',
    '}',
  ].join('\n');
  const painted = readPaint(doc);
  assert.equal(painted.ghosts.size, 0, 'closed multi-line block emits zero ghost closers');
  assert.ok(!painted.tone.includes('rest'), 'closed multi-line block has zero t-rest error spans');
  assert.equal(painted.tone[0], 'comment', 'leading # comment line is painted as comment');
  const closeIdx = doc.lastIndexOf('}');
  assert.equal(painted.tone[closeIdx], 'body brace', 'closing } is painted as body brace');
});

test('readPaint emits a ghost closer only for genuinely unclosed braces at EOF', () => {
  const unclosed = 'garden[season]{\n  soil[loam';
  const painted = readPaint(unclosed);
  assert.equal(painted.ghosts.size, 1);
  const [at, closers] = [...painted.ghosts.entries()][0];
  assert.equal(at, unclosed.length);
  assert.equal(closers, ']}');
});

test('readPaint handles postfix marks, inline comments, and paired shells without false t-rest', () => {
  for (const sample of [
    'home{a}?',
    'remember{rain}~!',
    'home{a} // inline (note',
    '<({[a]})>,{[(<&>)]}',
    '{ #>seal ~ ^tray }.{ #!hold }<field>',
  ]) {
    const painted = readPaint(sample);
    assert.equal(painted.ghosts.size, 0, `${sample}: zero ghosts`);
    assert.ok(!painted.tone.includes('rest'), `${sample}: zero t-rest spans`);
  }
});

test('parseSpwExpressions preserves exact spacing, strings with brackets, and multi-line < > blocks', () => {
  const single = '{ #>seal ~ ^tray }.{ #!hold }<field>';
  assert.deepEqual(parseSpwExpressions(single), [single]);

  const quoted = 'say["hello [ world ]"]';
  assert.deepEqual(parseSpwExpressions(quoted), [quoted]);

  const multiAngle = 'home<\n  alpha,\n  beta\n>';
  assert.equal(parseSpwExpressions(multiAngle).length, 1, 'multi-line < > stays one expression');
});

test('formatSpw preserves multi-line blocks instead of double-spacing every line', () => {
  const block = 'garden[season]{\n  soil,\n  water\n}';
  assert.equal(formatSpw(block), block);
});

test('SPW_LINE_LIMIT keeps the 400-char query boundary while SPW_QUERY_READ_LIMIT avoids mid-brace truncation', () => {
  assert.equal(SPW_LINE_LIMIT, 400);
  assert.ok(SPW_QUERY_READ_LIMIT >= 4000);
});

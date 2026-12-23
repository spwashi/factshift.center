import assert from 'node:assert/strict'
import test from 'node:test'
import { beside, framing, isClear, reachOf, roomFor, seenAt, shareSeen } from '../src/ts/simulation/view/framing.ts'

const desk = { x: 0, y: 0, width: 1180, height: 760 }
const line = { x: 300, y: 80, width: 560, height: 300 }
const title = { x: 556, y: 16, width: 608, height: 72 }
const handle = { x: 12, y: 588, width: 96, height: 160 }
const LINE = reachOf('line', desk)

test('on a bare stage a line is as large as it may be, its middle where the eye rests', () => {
  const view = framing(line, desk, [], LINE)
  assert.equal(view.k, 1.5)
  const seen = seenAt(line, view)
  assert.equal(seen.x + seen.width / 2, desk.width / 2)
  assert.ok(seen.y + seen.height / 2 < desk.height / 2, 'a little above the middle')
})

test('a line keeps clear of the title and the corners, and shows whole', () => {
  const covers = [title, handle]
  const view = framing(line, desk, covers, LINE)
  assert.ok(isClear(line, view, desk, covers))
  assert.ok(view.k > 1.3, 'the room under the title is nearly all the stage')
})

test('a title across a phone leaves the room below it', () => {
  const phone = { x: 0, y: 0, width: 390, height: 800 }
  const covers = [{ x: 0, y: 0, width: 390, height: 103 }, { x: 0, y: 628, width: 108, height: 172 }, { x: 250, y: 767, width: 140, height: 33 }]
  const tall = { x: 20, y: 90, width: 330, height: 460 }
  const view = framing(tall, phone, covers, LINE)
  assert.ok(isClear(tall, view, phone, covers))
  assert.ok(view.k > 0.95, 'as large as it was written, near enough')
})

test('an open tool turns the stage into the room beside it', () => {
  const tool = { x: 60, y: 120, width: 640, height: 500 }
  const beside = roomFor(line, desk, [title, tool], 1.5)
  assert.equal(beside.x, 700)
  assert.equal(beside.y, 88)
  const view = framing(line, desk, [title, tool], LINE)
  assert.ok(isClear(line, view, desk, [title, tool]))
})

test('of two rooms that show it as large, the nearer to the middle is taken', () => {
  const small = { x: 0, y: 0, width: 100, height: 60 }
  const covers = [{ x: 0, y: 0, width: 400, height: 760 }]
  const seen = seenAt(small, framing(small, desk, covers, LINE))
  assert.equal(seen.x + seen.width / 2, desk.width / 2, 'nothing lies on the middle, so it stands there')
})

test('nothing is shown closer or farther than it may be', () => {
  const huge = { x: 0, y: 0, width: 9000, height: 400 }
  assert.equal(framing(huge, desk, [], LINE).k, 0.5)
  assert.ok(framing(huge, desk, [], { closest: 1, farthest: 0 }).k < 0.14, 'a map shows whole, however small')
  assert.equal(framing({ x: 0, y: 0, width: 4, height: 4 }, desk, [], LINE).k, 1.5)
})

test('a large stage takes a line nearer, and a part nearer than its line', () => {
  assert.equal(reachOf('line', { width: 390, height: 800 }).closest, 1.5)
  assert.ok(reachOf('line', { width: 1800, height: 1100 }).closest > 2)
  assert.equal(reachOf('line', { width: 6000, height: 4000 }).closest, 2.2)
  assert.ok(reachOf('part', desk).closest > LINE.closest)
})

test('a box laid over all of the stage leaves the stage itself', () => {
  const room = roomFor(line, desk, [{ x: -10, y: -10, width: 1300, height: 900 }], 1.5)
  assert.deepEqual(room, desk)
})

test('a card stands over what it is about, and beside it where the title is', () => {
  const card = { width: 140, height: 90 }
  const low = { x: 500, y: 400, width: 120, height: 40 }
  assert.deepEqual(beside(card, low, desk, []), { x: 490, y: 298 })
  const word = { x: 460, y: 118, width: 261, height: 62 }
  const at = beside(card, word, desk, [title])
  assert.ok(at.x >= word.x + word.width || at.x + card.width <= word.x, 'to its side')
  assert.ok(at.y >= title.y + title.height, 'clear of the title')
})

test('a card stands on clear table, a little off, before it covers a word', () => {
  const card = { width: 130, height: 100 }
  const word = (x, y, width = 60, height = 32) => ({ x, y, width, height })
  // A title over it, a row either side of it, and a row under it.
  const about = word(300, 300)
  const words = [word(220, 200, 180, 60), word(210, 300), word(390, 300), word(220, 350, 90), word(330, 350, 90)]
  const at = beside(card, about, desk, [], words)
  const box = { ...at, ...card }
  for (const each of [about, ...words]) {
    const clear = box.x + box.width <= each.x || each.x + each.width <= box.x || box.y + box.height <= each.y || each.y + each.height <= box.y
    assert.ok(clear, `clear of the word at ${each.x}, ${each.y}`)
  }
  assert.ok(Math.abs(at.x - about.x) < 260 && Math.abs(at.y - about.y) < 160, 'and still near what it is about')
})

test('what a view shows of a box is measured against what it could show', () => {
  const near = { k: 6, x: -6 * 400, y: -6 * 160 }
  assert.ok(shareSeen(line, near, desk) > 0.95, 'close in on a part, the stage is full of it')
  assert.equal(shareSeen(line, { k: 1, x: 5000, y: 0 }, desk), 0)
  assert.equal(shareSeen(line, { k: 1, x: 0, y: 0 }, desk), 1)
})

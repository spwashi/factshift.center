import assert from 'node:assert/strict'
import test from 'node:test'
import { readBefore } from '../src/ts/simulation/view/reading-order.ts'

const word = (left, base, width = 50) => ({ left, right: left + width, top: base - 16, bottom: base + 8 })

test('along a row a point is read after every word whose middle it has passed', () => {
  const row = [word(0, 0), word(70, 0), word(140, 0)]
  assert.deepEqual([-20, 20, 30, 94, 96, 400].map(x => readBefore(row, { x, y: 0 })), [0, 0, 1, 1, 2, 3])
})

test('rows are read down the page, and a point off them all takes the nearest', () => {
  const page = [word(0, 0), word(70, 0), word(0, 36), word(70, 36)]
  assert.equal(readBefore(page, { x: 60, y: -40 }), 1)
  assert.equal(readBefore(page, { x: 60, y: 32 }), 3)
  assert.equal(readBefore(page, { x: 300, y: 300 }), 4)
})

test('a word with rows to itself is passed over or under, wherever the point is across', () => {
  const outline = [{ ...word(0, 0), bottom: 60, alone: true }, { ...word(0, 90), alone: true }]
  assert.equal(readBefore(outline, { x: 500, y: 10 }), 0)
  assert.equal(readBefore(outline, { x: -5, y: 40 }), 1)
  assert.equal(readBefore(outline, { x: 0, y: 99 }), 2)
  assert.equal(readBefore([], { x: 0, y: 0 }), 0)
})

test('passing a neighbor once is enough: the word it changed places with does not send it back', () => {
  // A narrow word in hand passes a wide one to its right. Set again, the wide one stands where the narrow one was.
  const wide = { ...word(47, 0, 160) }
  const at = { x: wide.left + 81, y: 0 }
  assert.equal(readBefore([wide], at), 1)
  assert.equal(readBefore([word(0, 0, 160)], at), 1)
})

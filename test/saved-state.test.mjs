import assert from 'node:assert/strict'
import test from 'node:test'
import { savedKeyOf, savedStateFor } from '../src/ts/simulation/saved-state.ts'

const word = (id, name, more = {}) => ({ id, name, kind: 'anatomy + part', ...more })

test('a word that takes another\'s place in the line does not take its seat', () => {
  const bed = word('anatomy:part2', '.bed', { x: 590, y: 311, anchor: { x: 590, y: 311, strength: 1 }, colorindex: 4, placed: true, fx: 590, fy: 311 })
  assert.deepEqual(savedStateFor(word('anatomy:part2', '^sky'), bed), {})
  assert.notEqual(savedKeyOf(bed), savedKeyOf(word('anatomy:part2', '^sky')))
})

test('the same word comes back where a hand put it, and its seat is the layout\'s', () => {
  const saved = word('anatomy:part0', 'seed', { x: 40, y: 50, fx: 44, fy: 55, placed: true, r: 90, anchor: { x: 1, y: 2, strength: 1 } })
  assert.deepEqual(savedStateFor(word('anatomy:part0', 'seed'), saved), { placed: true, fx: 44, fy: 55, x: 44, y: 55 })
  assert.deepEqual(savedStateFor(word('anatomy:part0', 'seed'), { ...saved, placed: false, fx: undefined, fy: undefined }), {}, 'one no hand put anywhere starts at its seat')
})

test('a node a hand made is the node that was saved', () => {
  const saved = { id: 'sketch-1', name: 'lamp', x: 10, y: 20, r: 44 }
  assert.equal(savedStateFor({ id: 'sketch-1', name: 'lamp' }, saved), saved)
  assert.equal(savedKeyOf({ id: 'sketch-1', name: 'lamp' }), savedKeyOf({ id: 'sketch-1', name: 'lantern' }), 'also under another name')
  assert.deepEqual(savedStateFor({ id: 'sketch-2', name: 'lamp' }, undefined), {})
})

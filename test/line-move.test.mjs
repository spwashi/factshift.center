import assert from 'node:assert/strict'
import test from 'node:test'
import { writeLine } from '../src/js/vendor/spw-reader/reader.min.js'
import { readLine } from '../src/js/modes/spw/open-forms.ts'
import { moveInLine as move, placeAfter } from '../src/ts/spw/line-move.ts'

// One place of a line edited as the canvas edits it (line-slots.ts), without its forms and its messages.
function editPlace(line, place, edit) {
  let reading = readLine(line)
  for (const segment of place.slice(0, -1)) reading = reading.parts[Number(segment.slice(4))].reading
  const slots = { scene: reading.slots.scene?.text ?? '', concept: reading.slots.concept?.text ?? '' }
  const before = { ...slots }
  const written = reading.parts.map(part => part.text)
  const parts = [...written]
  edit('', slots, parts)
  const change = { slots: {} }
  for (const key of ['scene', 'concept']) if (slots[key] !== before[key]) change.slots[key] = slots[key] || null
  if (parts.length !== written.length || parts.some((part, index) => part !== written[index])) {
    const kept = parts.filter(Boolean)
    if (kept.length) change.parts = kept
    else change.slots.body = null
  }
  return writeLine(reading, change)
}
const moveInLine = (line, step, word) => move(editPlace, line, step, word)

const day = 'day{morning{coffee, walk}, noon, evening{film, talk}}(friday)<rest>'

test('a word moves along its own body, and every other byte stays', () => {
  const line = 'garden[care]{ soil, rain,  sun }(tonight)'
  assert.equal(moveInLine('garden{soil, rain, sun}', { from: ['part2'], into: [], index: 0 }), 'garden{sun, soil, rain}')
  assert.equal(moveInLine('garden{soil, rain, sun}', { from: ['part0'], into: [], index: 2 }), 'garden{rain, sun, soil}')
  assert.equal(moveInLine('a{b ~> c ~> d}', { from: ['part2'], into: [], index: 1 }), 'a{b ~> d ~> c}')
  assert.equal(moveInLine(line, { from: ['part1'], into: [], index: 1 }), line, 'back where it was')
  const moved = moveInLine(line, { from: ['part2'], into: [], index: 0 })
  assert.ok(moved.startsWith('garden[care]{') && moved.endsWith('(tonight)'), moved)
  assert.deepEqual(moved.match(/\w+(?=[,\s}])/g).filter(word => /soil|rain|sun/.test(word)), ['sun', 'soil', 'rain'])
})

test('a word moves between braces, in and out of what holds it', () => {
  assert.equal(moveInLine(day, { from: ['part0', 'part1'], into: ['part2'], index: 1 }), 'day{morning{coffee}, noon, evening{film, walk, talk}}(friday)<rest>')
  assert.equal(moveInLine(day, { from: ['part0', 'part1'], into: [], index: 0 }), 'day{walk, morning{coffee}, noon, evening{film, talk}}(friday)<rest>', 'out, ahead of where it was')
  assert.equal(moveInLine(day, { from: ['part1'], into: ['part2'], index: 2 }), 'day{morning{coffee, walk}, evening{film, talk, noon}}(friday)<rest>')
  assert.equal(moveInLine(day, { from: ['part0'], into: ['part2'], index: 0 }), 'day{noon, evening{morning{coffee, walk}, film, talk}}(friday)<rest>', 'with what it holds')
  assert.equal(moveInLine(day, { from: ['part0'], into: ['part0'], index: 0 }), day, 'never into itself')
})

test('a scene, a concept or a word from outside goes in as a part does', () => {
  assert.equal(moveInLine(day, { from: ['scene'], into: ['part2'], index: 0 }), 'day{morning{coffee, walk}, noon, evening{friday, film, talk}}<rest>')
  assert.equal(moveInLine('garden{soil}', { from: null, into: [], index: 1 }, 'rain'), 'garden{soil, rain}')
  assert.equal(moveInLine('garden{soil, sun}', { from: null, into: [], index: 1 }, 'rain'), 'garden{soil, rain, sun}')
  assert.equal(moveInLine('garden{soil}', { from: null, into: [], index: 1 }), 'garden{soil}', 'nothing is nothing')
})

test('every place keeps its thing through a move', () => {
  const paths = [['part0'], ['part0', 'part0'], ['part0', 'part1'], ['part1'], ['part2'], ['part2', 'part0'], ['part2', 'part1']]
  const at = (line, path) => {
    // The text at a place, read by brace depth.
    let text = line
    for (const segment of path) {
      const body = text.slice(text.indexOf('{') + 1, text.lastIndexOf('}'))
      const parts = []
      let depth = 0
      let from = 0
      ;[...body, ','].forEach((letter, index) => {
        if ('{('.includes(letter)) depth += 1
        if ('})'.includes(letter)) depth -= 1
        if (letter === ',' && !depth) { parts.push(body.slice(from, index).trim()); from = index + 1 }
      })
      text = parts[Number(segment.slice(4))]
    }
    return text
  }
  const word = text => text?.replace(/\{.*$/, '')
  const held = { '': 3, part0: 2, part2: 2 }
  for (const from of paths) for (const into of [[], ['part0'], ['part2']]) for (const index of [0, 1, 2, 3]) {
    const own = from.slice(0, -1).join(':') === into.join(':')
    if (index > held[into.join(':')] - (own ? 1 : 0)) continue
    const move = { from, into, index }
    const next = moveInLine(day, move)
    if (next === day) continue
    for (const path of paths) assert.equal(word(at(next, placeAfter(path, move))), word(at(day, path)), `${from.join(':')} to ${into.join(':')}[${index}]: ${path.join(':')}`)
  }
})

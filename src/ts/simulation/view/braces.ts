// A container has the shape of its braces: { } a body, [ ] a set, ( ) a scene,
// < > a concept, each drawn as tall as what it holds. A reader who knows the
// line knows the drawing, and one who knows the drawing can write the line.

import type { Spot } from './framing.ts'

export type Pair = '{' | '[' | '(' | '<'

type Point = readonly [dx: number, dy: number]
/** A brace from its top to its bottom, as cubics, measured in from its own outer edge and down from its top. */
interface Stroke {
  from: Point
  curves: Array<readonly [Point, Point, Point]>
}

const f = (value: number): string => String(Math.round(value * 10) / 10)

/** How far a brace leans in from its edge at its widest. */
export const braceWidth = (pair: Pair, h: number): number =>
  pair === '<' ? Math.min(18, 5 + h * 0.16) : pair === '(' ? Math.min(15, 5 + h * 0.12) : pair === '[' ? 7 : Math.min(22, 9 + h * 0.06)

function strokeOf(pair: Pair, h: number): Stroke {
  const w = braceWidth(pair, h)
  const line = (from: Point, to: Point): readonly [Point, Point, Point] => [from, to, to]
  if (pair === '[') return { from: [w, 0], curves: [line([w, 0], [0, 0]), line([0, 0], [0, h]), line([0, h], [w, h])] }
  if (pair === '(') return { from: [w, 0], curves: [[[-w * 0.16, h * 0.28], [-w * 0.16, h * 0.72], [w, h]]] }
  if (pair === '<') return { from: [w, 0], curves: [line([w, 0], [0, h / 2]), line([0, h / 2], [w, h])] }
  // A curly brace keeps its curl and its point however tall it stands: only the straight between them grows.
  const m = w / 2
  const curl = Math.min(m * 1.7, h / 4)
  const mid = h / 2
  return {
    from: [w, 0],
    curves: [
      [[m, 0], [m, 0], [m, curl]],
      line([m, curl], [m, mid - curl]),
      [[m, mid - curl * 0.2], [m * 0.7, mid], [0, mid]],
      [[m * 0.7, mid], [m, mid + curl * 0.2], [m, mid + curl]],
      line([m, mid + curl], [m, h - curl]),
      [[m, h], [m, h], [w, h]],
    ],
  }
}

const drawn = (stroke: Stroke, at: (point: Point) => string, start: 'M' | 'L'): string =>
  `${start}${at(stroke.from)}${stroke.curves.map(([a, b, to]) => `C${at(a)} ${at(b)} ${at(to)}`).join('')}`

/** The same brace, from its bottom to its top. */
function upward({ from, curves }: Stroke): Stroke {
  const points = [from, ...curves.map(([, , to]) => to)]
  return {
    from: points[points.length - 1],
    curves: curves.map(([a, b], index) => [b, a, points[index]] as const).reverse(),
  }
}

/** The opening brace on the left edge `x`, or its closer on the right, from `y` down `h`. */
export function bracePath(pair: Pair, side: 'open' | 'close', x: number, y: number, h: number): string {
  const s = side === 'open' ? 1 : -1
  return drawn(strokeOf(pair, h), ([dx, dy]) => `${f(x + s * dx)} ${f(y + dy)}`, 'M')
}

/** The same brace as short straight lines, for whatever has to keep clear of it. */
export function braceLines(pair: Pair, side: 'open' | 'close', x: number, y: number, h: number): Array<readonly [Spot, Spot]> {
  const s = side === 'open' ? 1 : -1
  const { from, curves } = strokeOf(pair, h)
  const spots: Spot[] = [from, ...curves.flatMap(([a, b, to], index) => {
    const start = index ? curves[index - 1]![2] : from
    const on = (t: number, axis: 0 | 1): number => (1 - t) ** 3 * start[axis] + 3 * (1 - t) ** 2 * t * a[axis] + 3 * (1 - t) * t ** 2 * b[axis] + t ** 3 * to[axis]
    return [0.25, 0.5, 0.75, 1].map(t => [on(t, 0), on(t, 1)] as Point)
  })].map(([dx, dy]) => ({ x: x + s * dx, y: y + dy }))
  return spots.slice(1).map((spot, index) => [spots[index]!, spot] as const)
}

/** The room between a pair: its opener's outline down the left, its closer's up the right. */
export function vesselPath(pair: Pair, x: number, y: number, w: number, h: number): string {
  const stroke = strokeOf(pair, h)
  return drawn(stroke, ([dx, dy]) => `${f(x + dx)} ${f(y + dy)}`, 'M')
    + drawn(upward(stroke), ([dx, dy]) => `${f(x + w - dx)} ${f(y + dy)}`, 'L') + 'Z'
}

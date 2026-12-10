import type { FactshiftSimulationNode } from '../types/global'

// Inertia by axis. A held line is laid out on two axes, and each carries an
// order: down the stage, its slots in the order written and each body below
// its word (the bands); across a body, its parts in the order written. A node
// can be heavy along the axis that carries its relationship and light along
// the other, so a push from a neighbour, a drag through the body or a throw
// moves it along the free axis and barely along the held one.
//
//   role     band nodes (mode, scene, concept, a charge, the mark before a
//            word) are heavy down the stage and slide across; parts are
//            heavy across, keeping their written order, and bob down; a word
//            inside a body is both, a part of its parent's order and the head
//            of its own band, so it is heavy on both axes (the line's own
//            word is pinned)
//   rows     every node of the line is heavy down the stage
//   columns  every node of the line is heavy across
//   off      no axis held (the default, while the feel is being judged)
//
// Inertia divides the change a tick makes to a node's velocity, from every
// force but its own seat: a heavy axis resists disturbance, and the part still
// comes home at its usual pace, since its seat's pull is left whole (homing
// is capped in time, and a slow return would stop short of rest). Friction is
// the field's, so a heavy node never coasts or overshoots.
//
// Read on the address as ?inertia=role (rows, columns).

export type InertiaMode = 'off' | 'role' | 'rows' | 'columns'
export const INERTIA_MODES: readonly InertiaMode[] = ['off', 'role', 'rows', 'columns']
export const isInertiaMode = (value: unknown): value is InertiaMode =>
  typeof value === 'string' && (INERTIA_MODES as readonly string[]).includes(value)

/** How many times heavier a held axis is than a free one. */
export const HELD_AXIS = 3

export interface Inertia { x: number; y: number }

const BANDS = new Set(['mode', 'scene', 'concept', 'charge', 'before'])

/** A node's inertia on each axis, or null when it moves as the field does. */
export function inertiaOf(node: Pick<FactshiftSimulationNode, 'kind'>, mode: InertiaMode): Inertia | null {
  if (mode === 'off') return null
  const [family, role = ''] = String(node.kind ?? '').split(' + ')
  if (family !== 'anatomy') return null
  if (mode === 'rows') return { x: 1, y: HELD_AXIS }
  if (mode === 'columns') return { x: HELD_AXIS, y: 1 }
  if (role === 'word') return { x: HELD_AXIS, y: HELD_AXIS }
  if (BANDS.has(role)) return { x: 1, y: HELD_AXIS }
  if (role === 'part') return { x: HELD_AXIS, y: 1 }
  return null
}

/** The velocity each node starts the next tick with, as the field will leave it. */
const carried = new WeakMap<FactshiftSimulationNode, Inertia>()

/** What the node's own seat adds this tick (anchors.ts), which inertia leaves whole. */
function seatPull(node: FactshiftSimulationNode, alpha: number): Inertia {
  const anchor = node.anchor
  if (!anchor || node.fx != null || node.flight) return { x: 0, y: 0 }
  return {
    x: (anchor.x - (node.x ?? 0)) * anchor.strength * alpha,
    y: (anchor.y - (node.y ?? 0)) * anchor.strength * alpha,
  }
}

/**
 * The last force of a tick: every other force has written its change into
 * vx and vy, so the change since the tick began, less the seat's own pull, is
 * divided by the node's inertia on each axis. `keep` is the share of velocity
 * the field's friction leaves (1 - velocityDecay), so the next tick knows what
 * it begins with. A node seen for the first time is left as it is.
 */
export function inertiaForce(nodes: FactshiftSimulationNode[], alpha: number, mode: InertiaMode, keep: number): void {
  for (const node of nodes) {
    const vx = node.vx ?? 0
    const vy = node.vy ?? 0
    const mass = inertiaOf(node, mode)
    const began = carried.get(node)
    if (!mass || !began || node.fx != null || node.fy != null || node.flight) {
      carried.set(node, node.fx != null || node.fy != null ? { x: 0, y: 0 } : { x: vx * keep, y: vy * keep })
      continue
    }
    const seat = seatPull(node, alpha)
    const x = began.x + seat.x + (vx - began.x - seat.x) / mass.x
    const y = began.y + seat.y + (vy - began.y - seat.y) / mass.y
    node.vx = x
    node.vy = y
    carried.set(node, { x: x * keep, y: y * keep })
  }
}

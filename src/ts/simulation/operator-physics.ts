// Each operator moves as it reads, gently, on a node that is not pinned (the
// mark is the first character of the node's name):
//   .  ground       settles: a pull down
//   ^  ascension    lifts: a pull up
//   *  value        heavier: slower to move, so it holds its place among others
//   ~  potential    loosely held: half its anchor's pull is let go, so it drifts
//   @  perspective  looks from the middle: a lean toward the stage's center
//   !  action       makes room: near neighbours are nudged away
// The others (? # & = % $) keep the field's physics; they differ by how they
// look at rest (stylesheets/interaction/operator-play.scss).
import type { FactshiftSimulationNode } from '../types/global'

const SETTLE = 2.4
const LIFT = 2.4
const HEAVY = 0.86
const LOOSE = 0.5
const LEAN = 0.012
const ROOM = 64
const PUSH = 0.6
const CROWD_LIMIT = 300

export function operatorForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  center: { x: number; y: number },
): void {
  const pushers: FactshiftSimulationNode[] = []
  for (const node of nodes) {
    if (node.fx != null || node.fy != null) continue
    const mark = String(node.name ?? '').charAt(0)
    switch (mark) {
      case '.':
        node.vy = (node.vy ?? 0) + SETTLE * alpha
        break
      case '^':
        node.vy = (node.vy ?? 0) - LIFT * alpha
        break
      case '*':
        node.vx = (node.vx ?? 0) * HEAVY
        node.vy = (node.vy ?? 0) * HEAVY
        break
      case '~': {
        const anchor = node.anchor
        if (!anchor) break
        node.vx = (node.vx ?? 0) - (anchor.x - (node.x ?? 0)) * anchor.strength * alpha * LOOSE
        node.vy = (node.vy ?? 0) - (anchor.y - (node.y ?? 0)) * anchor.strength * alpha * LOOSE
        break
      }
      case '@':
        node.vx = (node.vx ?? 0) + (center.x - (node.x ?? 0)) * LEAN * alpha
        node.vy = (node.vy ?? 0) + (center.y - (node.y ?? 0)) * LEAN * alpha
        break
      case '!':
        pushers.push(node)
        break
      default:
        break
    }
  }
  if (!pushers.length || nodes.length > CROWD_LIMIT) return
  for (const pusher of pushers) {
    for (const other of nodes) {
      if (other === pusher || other.fx != null) continue
      const dx = (other.x ?? 0) - (pusher.x ?? 0)
      const dy = (other.y ?? 0) - (pusher.y ?? 0)
      const distance = Math.hypot(dx, dy)
      const room = ROOM + (pusher.r ?? 0) + (other.r ?? 0)
      if (!distance || distance >= room) continue
      const push = ((room - distance) / room) * PUSH * alpha
      other.vx = (other.vx ?? 0) + (dx / distance) * push * room * 0.05
      other.vy = (other.vy ?? 0) + (dy / distance) * push * room * 0.05
    }
  }
}

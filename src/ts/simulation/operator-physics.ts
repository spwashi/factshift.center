// Each operator moves as it reads, gently, on a node that is not pinned (the
// mark is the first character of the node's name):
//   .  ground         settles: a pull down
//   ^  ascension      lifts: a pull up
//   *  value          heavier: slower to move, so it holds its place among others
//   ~  potential      loosely held: half its anchor's pull is let go, so it drifts
//   @  perspective    looks from the middle: a lean toward the stage's center
//   ?  wonder         opens away from center, keeping elbow room around questions
//   !  action         makes room: near neighbours are nudged away
//   #  vibration      harmonic angular detent around center (ring lattice)
//   &  subject        cohesion toward the shared `&` cluster centroid
//   =  configuration  reinforces the node's anchor seat
//   %  measure        aligns vertically toward the measured baseline
//   $  substrate      heavy grounding mass + downward floor bias
import type { FactshiftSimulationNode } from '../types/global'

const SETTLE = 2.4
const LIFT = 2.4
const HEAVY = 0.86
const LOOSE = 0.5
const LEAN = 0.012
const WONDER = 0.008
const ROOM = 64
const PUSH = 0.6
const COHESION = 0.035
const DETENT = 0.02
const LEVEL = 0.06
const CROWD_LIMIT = 300

function applyAnchorShare(node: FactshiftSimulationNode, alpha: number, share: number): void {
  const anchor = node.anchor
  if (!anchor) return
  node.vx = (node.vx ?? 0) + (anchor.x - (node.x ?? 0)) * anchor.strength * alpha * share
  node.vy = (node.vy ?? 0) + (anchor.y - (node.y ?? 0)) * anchor.strength * alpha * share
}

function applyCenterPull(node: FactshiftSimulationNode, center: { x: number; y: number }, alpha: number, pull: number): void {
  node.vx = (node.vx ?? 0) + (center.x - (node.x ?? 0)) * pull * alpha
  node.vy = (node.vy ?? 0) + (center.y - (node.y ?? 0)) * pull * alpha
}

function applyRingDetent(node: FactshiftSimulationNode, center: { x: number; y: number }, alpha: number): void {
  const dx = (node.x ?? center.x) - center.x
  const dy = (node.y ?? center.y) - center.y
  const quant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
  const r = Math.max(48, Math.hypot(dx, dy))
  node.vx = (node.vx ?? 0) + (center.x + r * Math.cos(quant) - (node.x ?? center.x)) * DETENT * alpha
  node.vy = (node.vy ?? 0) + (center.y + r * Math.sin(quant) - (node.y ?? center.y)) * DETENT * alpha
}

function applyCentroidCohesion(subjects: FactshiftSimulationNode[], alpha: number): void {
  if (subjects.length < 2) return
  const sx = subjects.reduce((sum, n) => sum + (n.x ?? 0), 0) / subjects.length
  const sy = subjects.reduce((sum, n) => sum + (n.y ?? 0), 0) / subjects.length
  for (const node of subjects) {
    node.vx = (node.vx ?? 0) + (sx - (node.x ?? 0)) * COHESION * alpha
    node.vy = (node.vy ?? 0) + (sy - (node.y ?? 0)) * COHESION * alpha
  }
}

function applyBaselineLevel(measured: FactshiftSimulationNode[], alpha: number): void {
  if (measured.length < 2) return
  const baseline = measured.reduce((sum, n) => sum + (n.y ?? 0), 0) / measured.length
  for (const node of measured) {
    node.vy = (node.vy ?? 0) + (baseline - (node.y ?? 0)) * LEVEL * alpha
  }
}

function applyActionRoom(pushers: FactshiftSimulationNode[], nodes: FactshiftSimulationNode[], alpha: number): void {
  if (!pushers.length || nodes.length > CROWD_LIMIT) return
  for (const pusher of pushers) {
    for (const other of nodes) {
      if (other === pusher || other.fx != null) continue
      const dx = (other.x ?? 0) - (pusher.x ?? 0)
      const dy = (other.y ?? 0) - (pusher.y ?? 0)
      const distance = Math.hypot(dx, dy)
      const room = ROOM + (pusher.r ?? 0) + (other.r ?? 0)
      if (!distance || distance >= room) continue
      const push = ((room - distance) / room) * PUSH * alpha * room * 0.05
      other.vx = (other.vx ?? 0) + (dx / distance) * push
      other.vy = (other.vy ?? 0) + (dy / distance) * push
    }
  }
}

export function operatorForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  center: { x: number; y: number },
): void {
  const pushers: FactshiftSimulationNode[] = []
  const subjects: FactshiftSimulationNode[] = []
  const measured: FactshiftSimulationNode[] = []

  for (const node of nodes) {
    if (node.fx != null || node.fy != null) continue
    switch ((node.mark ?? String(node.name ?? '')).charAt(0)) {
      case '.': node.vy = (node.vy ?? 0) + SETTLE * alpha; break
      case '^': node.vy = (node.vy ?? 0) - LIFT * alpha; break
      case '*':
        node.vx = (node.vx ?? 0) * HEAVY
        node.vy = (node.vy ?? 0) * HEAVY
        break
      case '$':
        node.vx = (node.vx ?? 0) * 0.82
        node.vy = (node.vy ?? 0) * 0.82 + SETTLE * 0.55 * alpha
        break
      case '~': applyAnchorShare(node, alpha, -LOOSE); break
      case '=': applyAnchorShare(node, alpha, 1); break
      case '@': applyCenterPull(node, center, alpha, LEAN); break
      case '?': applyCenterPull(node, center, alpha, -WONDER); break
      case '#': applyRingDetent(node, center, alpha); break
      case '&': subjects.push(node); break
      case '%': measured.push(node); break
      case '!': pushers.push(node); break
      default: break
    }
  }

  applyCentroidCohesion(subjects, alpha)
  applyBaselineLevel(measured, alpha)
  applyActionRoom(pushers, nodes, alpha)
}

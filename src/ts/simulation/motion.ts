// What a hand leaves behind it. Two small forces, read only with the lively
// hand (hand-feel.ts):
//   flight  a thrown node keeps going, slowing, and comes off the stage's edge
//           before it turns for home. Without it, friction ate a throw in a
//           few ticks: about ten pixels, so its direction meant nothing.
//   carry   the rest of a selection follows the node in hand, each a little
//           later than the one before it, instead of moving as one rigid sheet.
import type { FactshiftSimulationNode } from '../types/global'
import type { Box } from './view/framing'

const FLIGHT_DECAY = 0.9
const FLIGHT_END = 1.2
const FLIGHT_MAX = 26
const BOUNCE = 0.7
const MARGIN = 20

/** Launch a node at this speed, in canvas units a tick. */
export function launch(node: FactshiftSimulationNode, vx: number, vy: number): void {
  const speed = Math.hypot(vx, vy) || 1
  const scale = Math.min(1, FLIGHT_MAX / speed)
  // Not enumerable, so a node saved mid-flight does not take off again on the next visit.
  Object.defineProperty(node, 'flight', { value: { vx: vx * scale, vy: vy * scale }, enumerable: false, writable: true, configurable: true })
}

export function flightForce(nodes: FactshiftSimulationNode[], stage: Box, velocityDecay: number): void {
  const carry = 1 - velocityDecay
  for (const node of nodes) {
    const flight = node.flight
    if (!flight) continue
    if (node.fx != null) {
      delete node.flight
      continue
    }
    const r = node.r ?? 10
    const x = (node.x ?? 0) - stage.x
    const y = (node.y ?? 0) - stage.y
    if ((x < MARGIN + r && flight.vx < 0) || (x > stage.width - MARGIN - r && flight.vx > 0)) flight.vx *= -BOUNCE
    if ((y < MARGIN + r && flight.vy < 0) || (y > stage.height - MARGIN - r && flight.vy > 0)) flight.vy *= -BOUNCE
    // d3 multiplies by (1 - decay) before it moves the node, so this is the speed it lands at.
    node.vx = flight.vx / carry
    node.vy = flight.vy / carry
    flight.vx *= FLIGHT_DECAY
    flight.vy *= FLIGHT_DECAY
    if (Math.hypot(flight.vx, flight.vy) < FLIGHT_END) delete node.flight
  }
}

export function carryForce(nodes: FactshiftSimulationNode[]): void {
  for (const node of nodes) {
    const carry = node.carry
    if (!carry) continue
    const x = (node.fx ?? node.x ?? carry.x) + (carry.x - (node.fx ?? node.x ?? carry.x)) * carry.k
    const y = (node.fy ?? node.y ?? carry.y) + (carry.y - (node.fy ?? node.y ?? carry.y)) * carry.k
    node.fx = node.x = x
    node.fy = node.y = y
  }
}

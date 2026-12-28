// Each expression moves its own body by the operator its word leads with, and
// only its own: the parts it holds and the words of the expressions it holds,
// never their insides, since each inner body has its own word. Two siblings
// on one canvas can feel different, ~soup{beans, salt} loose beside
// .bread{flour, water} settling, and neither reaches the other.
//
// The packet is the operator table's, not a list a line writes for itself
// (.spw/caches/concept-route-physics-2026-11.spw#wonder_concept_route_packet):
// the same marks that move a node by its own name (operator-physics.ts) move
// a body's members here, measured from the body rather than the stage.
//
//   .  ground         the members settle toward the body's floor
//   ^  ascension      the members lift toward its title
//   *  value          the members are heavier, and hold their places
//   ~  potential      the members' seats let go by half: they drift
//   =  configuration  the members' seats hold twice as firmly: kept here
//   @  perspective    the members lean toward the body's middle: seen from it
//   ?  wonder         the members open away from the body's middle
//   !  action         the members make room among themselves
//   %  measure        the members level toward one row
// The others (# & $) keep the field's physics.
//
// Every push is multiplied by heat, as every force here is, so a body's law
// is a short transient that rests as an offset from the seats the line gave.
// A nested body's heat is scaled by its depth's share (reading.ts, nested
// forces): alike at every depth, or softer for each body inside a body.
import type { FactshiftRegion, FactshiftSimulationNode } from '../types/global'
import { ALONG } from './anchors.ts'
import { LOCAL_LAW_PROFILES } from './brace-physics-profile.ts'

const SETTLE = 2.4
const LIFT = 2.4
const HEAVY = 0.86
const LOOSE = 0.5
const KEEP = 1
const GATHER = 0.04
const OPEN = 0.03
const ROOM = 64
const PUSH = 0.6
const LEVEL = 0.1

/** The marks a body's law is written by. */
export const LOCAL_MARKS = new Set(LOCAL_LAW_PROFILES.map(law => law.mark))

/** The mark a body takes from its word: its first character, when that is one of the laws. */
export function localMarkOf(word: string): string {
  const mark = word.charAt(0)
  return LOCAL_MARKS.has(mark) ? mark : ''
}

const loose = (node: FactshiftSimulationNode) => node.fx == null && node.fy == null

export function localForce(
  regions: FactshiftRegion[],
  byId: Map<string, FactshiftSimulationNode>,
  heat: number,
  shareAt: (depth: number) => number = () => 1,
): void {
  for (const region of regions) {
    const law = region.local
    if (!law?.mark) continue
    // A body inside a body keeps its share of the heat (reading.ts, nested forces).
    const alpha = heat * shareAt(law.depth)
    const members: FactshiftSimulationNode[] = []
    for (const id of law.members) {
      const node = byId.get(id)
      if (node && loose(node)) members.push(node)
    }
    if (!members.length) continue
    const cx = region.x + region.width / 2
    const cy = region.y + region.height / 2

    switch (law.mark) {
      case '.':
        for (const node of members) node.vy = (node.vy ?? 0) + SETTLE * alpha
        break
      case '^':
        for (const node of members) node.vy = (node.vy ?? 0) - LIFT * alpha
        break
      case '*':
        for (const node of members) {
          node.vx = (node.vx ?? 0) * HEAVY
          node.vy = (node.vy ?? 0) * HEAVY
        }
        break
      case '~':
      case '=': {
        // A seat's pull, let go by half (~) or given again (=).
        const share = law.mark === '~' ? -LOOSE : KEEP
        for (const node of members) {
          const anchor = node.anchor
          if (!anchor) continue
          node.vx = (node.vx ?? 0) + (anchor.x - (node.x ?? 0)) * anchor.strength * alpha * share
          node.vy = (node.vy ?? 0) + (anchor.y - (node.y ?? 0)) * anchor.strength * alpha * share
        }
        break
      }
      case '@':
      case '&':
      case '?': {
        // Toward the body's middle (@, &), or away from it (?).
        const pull = law.mark === '?' ? -OPEN : GATHER
        for (const node of members) {
          node.vx = (node.vx ?? 0) + (cx - (node.x ?? 0)) * pull * (node.anchor ? ALONG : 1) * alpha
          node.vy = (node.vy ?? 0) + (cy - (node.y ?? 0)) * pull * alpha
        }
        break
      }
      case '!':
        for (let i = 0; i < members.length; i++) {
          for (let j = i + 1; j < members.length; j++) {
            const a = members[i]
            const b = members[j]
            const dx = (b.x ?? 0) - (a.x ?? 0)
            const dy = (b.y ?? 0) - (a.y ?? 0)
            const distance = Math.hypot(dx, dy)
            const room = ROOM + (a.r ?? 0) + (b.r ?? 0)
            if (!distance || distance >= room) continue
            const push = ((room - distance) / room) * PUSH * alpha * room * 0.05
            a.vx = (a.vx ?? 0) - (dx / distance) * push
            a.vy = (a.vy ?? 0) - (dy / distance) * push
            b.vx = (b.vx ?? 0) + (dx / distance) * push
            b.vy = (b.vy ?? 0) + (dy / distance) * push
          }
        }
        break
      case '%': {
        const level = members.reduce((sum, node) => sum + (node.y ?? 0), 0) / members.length
        for (const node of members) node.vy = (node.vy ?? 0) + (level - (node.y ?? 0)) * LEVEL * alpha
        break
      }
      case '#': {
        // Resonance ring: members level onto their mean radius around the body's middle.
        const meanR = members.reduce((sum, n) => sum + Math.hypot((n.x ?? cx) - cx, (n.y ?? cy) - cy), 0) / members.length
        for (const node of members) {
          const dx = (node.x ?? cx) - cx
          const dy = (node.y ?? cy) - cy
          const r = Math.hypot(dx, dy) || 1
          const delta = (meanR - r) * 0.04 * alpha
          node.vx = (node.vx ?? 0) + (dx / r) * delta
          node.vy = (node.vy ?? 0) + (dy / r) * delta
        }
        break
      }
      case '$':
        for (const node of members) {
          node.vx = (node.vx ?? 0) * HEAVY
          node.vy = (node.vy ?? 0) * HEAVY + SETTLE * 0.45 * alpha
        }
        break
      default:
        break
    }
  }
}

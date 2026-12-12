// Physical orientation along Spw's semantic contour: operational particles
// (#>, #!, #:, ~#, and bare operational marks) orient with distinct relational
// geometry against the labeled nodes they connect to, rather than acting as
// symmetric peer nouns in a plain spring graph:
//
//   #>  anchor   poles upstream/above its linked labeled nodes, grounding them
//                in a legible reading band below it
//   #!  focus    pulls saliently centerward while fanning its linked labeled
//                targets radially outward so focus leads and targets open
//   #:  lens     frames its linked labeled node laterally (to its left), leaving
//                the labeled node's own vertical flow undisturbed
//   ~#  stance   orbits as a close tangential gloss beside its host labeled node,
//                moving with its noun rather than competing for its center
//   act-particle (a bare mark such as ^, ~, !, ?, = with no word) acts as a
//                directional bridge seated between its linked labeled endpoints
//
// Unlinked particles feel nothing here, preserving standalone operator-physics
// invariants (operator-mark.test.mjs).

import { glyphsOfClass } from '../../js/vendor/spw-reader/reader.min.js'
import type { FactshiftSimulationLink, FactshiftSimulationNode } from '../types/global'
import type { SceneTune } from './scene-tune'

/** Where an operational mark sits relative to the noun it serves. A lens sits beside; it does not frame. */
export type MarkSeat = 'above' | 'center' | 'beside' | 'gloss' | 'bridge'

export function markSeat(role: string): MarkSeat | null {
  if (role === 'anchor-particle') return 'above'
  if (role === 'focus-particle') return 'center'
  if (role === 'lens-particle') return 'beside'
  if (role === 'stance-particle') return 'gloss'
  if (role === 'act-particle') return 'bridge'
  return null
}

export type PhysicalNodeRole =
  | 'anchor-particle'
  | 'focus-particle'
  | 'lens-particle'
  | 'stance-particle'
  | 'act-particle'
  | 'labeled'

const FIELD: SceneTune = { settle: 1, lift: 1, wonder: 1, heavy: 1, push: 1, cohesion: 1, heat: 1 }

/** Distance/strength constants for particle-to-labeled relational geometry. */
const ANCHOR_SPAN_Y = 72
const ANCHOR_PULL = 0.045
const FOCUS_FAN_R = 88
const FOCUS_FAN_PULL = 0.032
const LENS_SIDE_X = -68
const LENS_PULL = 0.05
const STANCE_OFFSET_X = 52
const STANCE_OFFSET_Y = -20
const STANCE_PULL = 0.075
const BRIDGE_PULL = 0.08

const BARE_WORD = /[A-Za-z0-9_]/
const ACTS = new Set<string>(glyphsOfClass('act'))
const PARTICLES = glyphsOfClass('particle')

function readParticleLead(node: Pick<FactshiftSimulationNode, 'mark' | 'name'>): { acts: string[]; particle?: string } {
  const text = node.mark ?? String(node.name ?? '')
  const acts: string[] = []
  for (let at = 0; at < text.length; at++) {
    const particle = PARTICLES.find(p => text.startsWith(p, at))
    if (particle) return { acts, particle }
    if (!ACTS.has(text[at]!) || acts.length === 3) break
    acts.push(text[at]!)
  }
  return { acts }
}

/**
 * Classify a canvas node into an operational particle role vs a labeled concept
 * node, using the workbench's leading particle and act tables.
 */
export function nodePhysicalRole(node: Pick<FactshiftSimulationNode, 'mark' | 'name' | 'particle'>): PhysicalNodeRole {
  const { acts, particle } = readParticleLead(node)
  if (particle === '#>') return 'anchor-particle'
  if (particle === '#!') return 'focus-particle'
  if (particle === '#:') return 'lens-particle'
  if (particle === '~#') return 'stance-particle'
  const rawName = String(node.name ?? '').trim()
  if (acts.length > 0 && !BARE_WORD.test(rawName)) return 'act-particle'
  return 'labeled'
}

export const isOperationalParticle = (node: Pick<FactshiftSimulationNode, 'mark' | 'name' | 'particle'>): boolean =>
  nodePhysicalRole(node) !== 'labeled'

function endpointOf(
  ref: FactshiftSimulationLink['source'] | FactshiftSimulationLink['target'],
  byId: Map<string, FactshiftSimulationNode>,
): FactshiftSimulationNode | undefined {
  if (ref && typeof ref === 'object') return ref as FactshiftSimulationNode
  if (ref == null) return undefined
  return byId.get(String(ref))
}

function nudge(node: FactshiftSimulationNode, dx: number, dy: number, strength: number): void {
  if (node.fx == null) node.vx = (node.vx ?? 0) + dx * strength
  if (node.fy == null) node.vy = (node.vy ?? 0) + dy * strength
}

/**
 * Orient operational particles with asymmetric relational forces relative to
 * their linked labeled nodes.
 */
export function orientOperationalParticles(
  nodes: FactshiftSimulationNode[],
  links: readonly FactshiftSimulationLink[],
  alpha: number,
  center: { x: number; y: number },
  tune: SceneTune = FIELD,
): void {
  if (!links.length || !nodes.length) return
  const byId = new Map<string, FactshiftSimulationNode>()
  const roles = new Map<FactshiftSimulationNode, PhysicalNodeRole>()
  for (const node of nodes) {
    if (node.id != null) byId.set(String(node.id), node)
    roles.set(node, nodePhysicalRole(node))
  }

  // Collect labeled neighbors per bare act-particle so it can bridge between them.
  const bridgePeers = new Map<FactshiftSimulationNode, FactshiftSimulationNode[]>()

  for (const link of links) {
    const a = endpointOf(link.source, byId)
    const b = endpointOf(link.target, byId)
    if (!a || !b || a === b) continue
    const roleA = roles.get(a) ?? 'labeled'
    const roleB = roles.get(b) ?? 'labeled'
    if (roleA === 'labeled' && roleB === 'labeled') continue
    if (roleA !== 'labeled' && roleB !== 'labeled') continue

    const particleNode = roleA !== 'labeled' ? a : b
    const labeledNode = roleA === 'labeled' ? a : b
    const role = roleA !== 'labeled' ? roleA : roleB
    const seat = markSeat(role)

    const px = particleNode.x ?? center.x
    const py = particleNode.y ?? center.y
    const lx = labeledNode.x ?? center.x
    const ly = labeledNode.y ?? center.y

    switch (seat) {
      case 'above': {
        // #> holds an upstream pole above its linked labeled nodes; labeled nodes
        // settle into a band below the anchor rather than collapsing onto it.
        const targetY = py + ANCHOR_SPAN_Y
        const pull = ANCHOR_PULL * tune.settle * alpha
        nudge(labeledNode, (px - lx) * 0.25, targetY - ly, pull)
        // Gentle counter-lift keeps the anchor heading above its group.
        if (py > ly - ANCHOR_SPAN_Y * 0.5) nudge(particleNode, 0, -(ANCHOR_SPAN_Y * 0.35), pull * 0.4)
        break
      }
      case 'center': {
        // #! stays salient near center while fanning linked labeled nodes outward
        // along their radial direction from the focus.
        const dx = lx - px
        const dy = ly - py
        const dist = Math.hypot(dx, dy) || 1
        const ux = dist > 0.001 ? dx / dist : 1
        const uy = dist > 0.001 ? dy / dist : 0
        const targetX = px + ux * FOCUS_FAN_R
        const targetY = py + uy * FOCUS_FAN_R
        const pull = FOCUS_FAN_PULL * tune.wonder * alpha
        nudge(labeledNode, targetX - lx, targetY - ly, pull)
        break
      }
      case 'beside': {
        // #: sits to the left of its noun. It does not frame it. Only the lens
        // moves, so the noun keeps its own vertical rhythm.
        const targetX = lx + LENS_SIDE_X
        const pull = LENS_PULL * tune.cohesion * alpha
        nudge(particleNode, targetX - px, ly - py, pull)
        break
      }
      case 'gloss': {
        // ~# orbits intimately beside its host noun as a gloss satellite;
        // only the stance moves, never displacing the noun it glosses.
        const targetX = lx + STANCE_OFFSET_X
        const targetY = ly + STANCE_OFFSET_Y
        const pull = STANCE_PULL * tune.cohesion * alpha
        nudge(particleNode, targetX - px, targetY - py, pull)
        break
      }
      case 'bridge': {
        const list = bridgePeers.get(particleNode)
        if (list) list.push(labeledNode)
        else bridgePeers.set(particleNode, [labeledNode])
        break
      }
      default:
        break
    }
  }

  for (const [bridge, peers] of bridgePeers) {
    if (peers.length < 2) continue
    let sx = 0
    let sy = 0
    for (const peer of peers) {
      sx += peer.x ?? center.x
      sy += peer.y ?? center.y
    }
    const mx = sx / peers.length
    const my = sy / peers.length
    nudge(bridge, mx - (bridge.x ?? center.x), my - (bridge.y ?? center.y), BRIDGE_PULL * tune.cohesion * alpha)
  }
}

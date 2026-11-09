import { operatorForce } from './operator-physics'
import { localForce } from './local-forces'
import { pairForce } from './particles'
import { depthShare } from '../../js/modes/spw/reading'
import {
  forceCollide,
  forceLink,
  forceManyBody,
} from 'd3'

import { isForceEnabled } from '../../js/simulation/active-forces'
import { getSpwashiState } from '../spwashi/state'
import {
  FORCE_DEFAULTS,
  FORCE_INTERACTION_DEFAULTS,
} from './force-config'
import { applyDimensionalForces } from './dimensional-forces'
import { regionForce } from './regions'
import { anchorForce } from './anchors'
import { pullOf, relationOf } from '../../js/simulation/edges/relations'
import { homeOf, type Home } from './homes'

import type {
  FactshiftAppState,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from '../types/global'

type ForceName =
  | 'boundingBox'
  | 'center'
  | 'center-x'
  | 'center-y'
  | 'charge'
  | 'collide'
  | 'dimensional'
  | 'drawn'
  | 'link'

const DEFAULT_ALPHA = FORCE_DEFAULTS.alpha
const DEFAULT_ALPHA_TARGET = FORCE_DEFAULTS.alphaTarget
const DEFAULT_ALPHA_DECAY = FORCE_DEFAULTS.alphaDecay
const DEFAULT_VELOCITY_DECAY = FORCE_DEFAULTS.velocityDecay
const DEFAULT_CHARGE = FORCE_DEFAULTS.charge
const DEFAULT_CENTER_STRENGTH = FORCE_DEFAULTS.centerStrength
const DEFAULT_NODE_RADIUS = 20
const DEFAULT_BOUNDING_VELOCITY_MULTIPLIER = 0.8
const DEFAULT_BOUNDING_ALPHA_MULTIPLIER = FORCE_INTERACTION_DEFAULTS.boundingBoxStrength
const DEFAULT_GRAVITY_STRENGTH = FORCE_INTERACTION_DEFAULTS.gravityStrength
const MIN_GRAVITY_DISTANCE = 30

export interface ResolvedForceParameters {
  alpha: number
  alphaTarget: number
  alphaDecay: number
  velocityDecay: number
  charge: number
  centerStrength: number
}

function getAppState(): FactshiftAppState {
  return getSpwashiState()
}

function getSimulation() {
  const simulation = getAppState().simulationState.instance

  if (!simulation) {
    throw new Error('window.spwashi.simulation is not initialized')
  }

  return simulation
}

function clearForce(name: ForceName): void {
  getSimulation().force(name, null)
}

function getAlpha(state: FactshiftAppState): number {
  return state.parameters.forces.alpha ?? FORCE_DEFAULTS.alpha
}

function getAlphaTarget(state: FactshiftAppState): number {
  return state.parameters.forces.alphaTarget ?? DEFAULT_ALPHA_TARGET
}

function getDecay(state: FactshiftAppState): number {
  return state.parameters.forces.alphaDecay ?? DEFAULT_ALPHA_DECAY
}

function getVelocityDecay(state: FactshiftAppState): number {
  return state.parameters.forces.velocityDecay ?? DEFAULT_VELOCITY_DECAY
}

function getCenterPosition(state: FactshiftAppState): [number, number] {
  return [
    state.parameters.forces.centerPos?.x ?? window.innerWidth / 2,
    state.parameters.forces.centerPos?.y ?? window.innerHeight / 2,
  ]
}

function getCenterStrength(state: FactshiftAppState): number {
  return state.parameters.forces.centerStrength ?? DEFAULT_CENTER_STRENGTH
}

// The nodes in hand (a drag, with its selection): they neither repel nor
// collide while carried, so a target does not back away or get shoved as one
// is brought to it. Both return when it is let go.
const carried = new Set<string>()

function getChargeStrength(
  state: FactshiftAppState
): (node: FactshiftSimulationNode) => number {
  return node => (carried.has(String(node.id)) ? 0 : node.charge ?? state.parameters.forces.charge ?? DEFAULT_CHARGE)
}

function refreshCarried(): void {
  const simulation = getAppState().simulationState.instance
  if (!simulation) return
  ;(simulation.force('collide') as ReturnType<typeof forceCollide<FactshiftSimulationNode>> | undefined)?.radius(getCollisionRadius)
  ;(simulation.force('charge') as ReturnType<typeof forceManyBody<FactshiftSimulationNode>> | undefined)?.strength(getChargeStrength(getAppState()))
}

/** Take these nodes in hand: no charge, no collision, until let go. */
export function setCarried(nodes: FactshiftSimulationNode[]): void {
  carried.clear()
  for (const node of nodes) carried.add(String(node.id))
  refreshCarried()
}

export function clearCarried(): void {
  if (!carried.size) return
  carried.clear()
  refreshCarried()
}

export function getResolvedForceParameters(
  state: FactshiftAppState = getAppState(),
): ResolvedForceParameters {
  return {
    alpha: getAlpha(state),
    alphaTarget: getAlphaTarget(state),
    alphaDecay: getDecay(state),
    velocityDecay: getVelocityDecay(state),
    charge: state.parameters.forces.charge ?? DEFAULT_CHARGE,
    centerStrength: getCenterStrength(state),
  }
}

function getCollisionRadius(node: FactshiftSimulationNode): number {
  return carried.has(String(node.id)) ? 0 : node.collisionRadius ?? node.r ?? DEFAULT_NODE_RADIUS
}

function boundingBoxForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  state: FactshiftAppState
): void {
  const width = state.parameters.width ?? window.innerWidth
  const height = state.parameters.height ?? window.innerHeight
  const margin = 20
  const strength = DEFAULT_BOUNDING_ALPHA_MULTIPLIER
    * Math.max(alpha, FORCE_INTERACTION_DEFAULTS.boundingAlphaFloor)

  for (const node of nodes) {
    const r = node.r ?? 5
    const x = node.x ?? 0
    const y = node.y ?? 0
    const mass = node.mass ?? 1

    // A placed node stays where a hand put it, but inside the stage: a pin
    // past an edge (let go there, or kept from a larger window) comes back in,
    // so no node is locked where no hand can reach it.
    if (node.fx != null) node.fx = Math.max(margin + r, Math.min(width - margin - r, node.fx))
    if (node.fy != null) node.fy = Math.max(margin + r, Math.min(height - margin - r, node.fy))

    // soft repulsion near edges — pushes nodes inward proportional to overshoot
    if (x < margin + r) {
      node.vx = (node.vx ?? 0) + (margin + r - x) * strength / mass
    } else if (x > width - margin - r) {
      node.vx = (node.vx ?? 0) - (x - (width - margin - r)) * strength / mass
    }

    if (y < margin + r) {
      node.vy = (node.vy ?? 0) + (margin + r - y) * strength / mass
    } else if (y > height - margin - r) {
      node.vy = (node.vy ?? 0) - (y - (height - margin - r)) * strength / mass
    }

    // hard clamp for extreme overshoot (elastic bounce)
    if (x < -r || x > width + r) {
      node.x = Math.max(r, Math.min(width - r, x))
      node.vx = (node.vx ?? 0) * -DEFAULT_BOUNDING_VELOCITY_MULTIPLIER
    }
    if (y < -r || y > height + r) {
      node.y = Math.max(r, Math.min(height - r, y))
      node.vy = (node.vy ?? 0) * -DEFAULT_BOUNDING_VELOCITY_MULTIPLIER
    }
  }
}

// ── gravity well cache ───────────────────────────────────────────
let cachedWellIndices: number[] | null = null

export function invalidateWellCache(): void {
  cachedWellIndices = null
}

/**
 * Gravity wells: massive nodes attract lighter ones (m1·m2 / d²).
 * Only nodes with mass > 2 act as attractors — self-gating, zero cost when absent.
 * O(n·w) where w = well count (typically ≪ n).
 * Uses distSq instead of sqrt for the distance check; only sqrt for direction.
 */
function gravityWellForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
): void {
  // build well index cache on first call per reinit cycle
  if (cachedWellIndices === null) {
    cachedWellIndices = []
    for (let i = 0; i < nodes.length; i++) {
      if ((nodes[i].mass ?? 1) > 2) cachedWellIndices.push(i)
    }
  }
  if (cachedWellIndices.length === 0) return

  const strength = DEFAULT_GRAVITY_STRENGTH * alpha
  const minDistSq = MIN_GRAVITY_DISTANCE * MIN_GRAVITY_DISTANCE

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const nm = node.mass ?? 1
    if (nm > 2) continue // wells don't self-attract

    let dvx = 0
    let dvy = 0

    for (let wi = 0; wi < cachedWellIndices.length; wi++) {
      const well = nodes[cachedWellIndices[wi]]
      const wm = well.mass ?? 1

      const dx = (well.x ?? 0) - (node.x ?? 0)
      const dy = (well.y ?? 0) - (node.y ?? 0)
      const distSq = dx * dx + dy * dy || 1
      const effectiveDistSq = distSq < minDistSq ? minDistSq : distSq
      const dist = Math.sqrt(distSq)

      // a = F/m = strength·wm / d² (nm cancels: F = s·nm·wm/d², a = F/nm)
      const accel = strength * wm / effectiveDistSq
      dvx += (dx / dist) * accel
      dvy += (dy / dist) * accel
    }

    node.vx = (node.vx ?? 0) + dvx
    node.vy = (node.vy ?? 0) + dvy
  }
}

/**
 * Spin integration: update rotation angle from angular velocity.
 * Single-pass, skips nodes with zero spin.
 */
function spinForce(
  nodes: FactshiftSimulationNode[],
  _alpha: number,
): void {
  const RAD_TO_DEG = 180 / Math.PI
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const spin = node.spin
    if (!spin) continue
    node.angle = ((node.angle ?? 0) + spin * RAD_TO_DEG) % 360
    // angular friction: 2% decay per tick
    node.spin = Math.abs(spin) < 0.001 ? 0 : spin * 0.98
  }
}

const LINK_GAP = 24
const radiusOf = (end: unknown): number =>
  (end && typeof end === 'object' ? (end as FactshiftSimulationNode).r : undefined) ?? DEFAULT_NODE_RADIUS

// What a drawn link may not move: a node in its slot in the held line, or one
// placed by hand (homes.ts). The link still shows the relation.
const isHeld = (node: FactshiftSimulationNode): boolean => node.fx != null || Boolean(node.anchor)

/**
 * A link drawn by hand pulls loose nodes, never held ones: between two loose
 * nodes it shares the pull, between a loose node and a held one only the
 * loose node moves, and between two held nodes it only shows the relation.
 * d3's link force moves both ends by their counts, so a drawn link between
 * two nodes in their slots fought their anchors, and they drifted to
 * wherever the heat ran out.
 */
function drawnLinkForce(links: FactshiftSimulationLink[], alpha: number): void {
  const scale = getAppState().parameters.forces.linkScale ?? 1
  for (const link of links) {
    const a = link.source as FactshiftSimulationNode
    const b = link.target as FactshiftSimulationNode
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) continue
    const aHeld = isHeld(a)
    const bHeld = isHeld(b)
    if (aHeld && bHeld) continue
    const dx = ((b.x ?? 0) + (b.vx ?? 0)) - ((a.x ?? 0) + (a.vx ?? 0)) || 1e-6
    const dy = ((b.y ?? 0) + (b.vy ?? 0)) - ((a.y ?? 0) + (a.vy ?? 0)) || 1e-6
    const length = Math.hypot(dx, dy)
    const distance = Math.max(pullOf(link).distance, radiusOf(a) + radiusOf(b) + LINK_GAP)
    const pull = ((length - distance) / length) * alpha * pullOf(link).strength * scale
    const [aShare, bShare] = aHeld ? [0, 1] : bHeld ? [1, 0] : [0.5, 0.5]
    b.vx = (b.vx ?? 0) - dx * pull * bShare
    b.vy = (b.vy ?? 0) - dy * pull * bShare
    a.vx = (a.vx ?? 0) + dx * pull * aShare
    a.vy = (a.vy ?? 0) + dy * pull * aShare
  }
}

function setLinkForce(
  enabled: boolean,
  links: FactshiftSimulationLink[],
  nodes: FactshiftSimulationNode[] = [],
): void {
  const simulation = getSimulation()

  if (!enabled) {
    clearForce('link')
    clearForce('drawn')
    return
  }

  // A link's ends are resolved to the live nodes on every setup: a reinit
  // rebuilds node objects, and an end left holding an old one would draw from
  // nowhere and pull nothing. d3 resolves an id; it keeps an object as given.
  for (const link of links) {
    if (link.source && typeof link.source === 'object') link.source = (link.source as FactshiftSimulationNode).id ?? link.source
    if (link.target && typeof link.target === 'object') link.target = (link.target as FactshiftSimulationNode).id ?? link.target
  }

  // Drawn links have their own force (drawnLinkForce), with their ends
  // resolved here to the live nodes, as d3 resolves the rest.
  const byId = new Map(nodes.map(node => [String(node.id), node]))
  const drawn = links.filter(link => relationOf(link) === 'drawn')
  for (const link of drawn) {
    link.source = byId.get(String(link.source)) ?? link.source
    link.target = byId.get(String(link.target)) ?? link.target
  }
  simulation.force('drawn', alpha => drawnLinkForce(drawn, alpha))

  simulation.force(
    'link',
    forceLink<FactshiftSimulationNode, FactshiftSimulationLink>(links.filter(link => relationOf(link) !== 'drawn'))
      .id(node => node.id ?? '')
      // Each relation has its own length and pull (edges/relations.ts). A
      // link is never shorter than its ends' radii and a gap, so a node grown
      // by a pinch or the ring pushes what it is linked to outward instead of
      // swallowing it; at the usual sizes the relation's length holds.
      .distance(link => Math.max(pullOf(link).distance, radiusOf(link.source) + radiusOf(link.target) + LINK_GAP))
      // The motion card's link pull scales every relation's (physics-params.ts).
      .strength(link => pullOf(link).strength * (getAppState().parameters.forces.linkScale ?? 1))
  )
}

function setCollideForce(
  enabled: boolean,
  nodes: FactshiftSimulationNode[]
): void {
  const simulation = getSimulation()

  if (!enabled || nodes.length === 0) {
    clearForce('collide')
    return
  }

  simulation.force(
    'collide',
    forceCollide<FactshiftSimulationNode>().radius(getCollisionRadius)
  )
}

function setChargeForce(enabled: boolean, state: FactshiftAppState): void {
  const simulation = getSimulation()

  if (!enabled) {
    clearForce('charge')
    return
  }

  simulation.force(
    'charge',
    forceManyBody<FactshiftSimulationNode>().strength(getChargeStrength(state))
  )
}

/** The simulation's origin: the point centering pulls toward (the stage's middle unless set). */
export function stageOrigin(): [number, number] {
  return getCenterPosition(getAppState())
}

/** A node's home and its reason (homes.ts), read from the live state. */
export function homeOfNode(node: FactshiftSimulationNode, options?: { placed?: boolean }): Home {
  const state = getAppState()
  return homeOf(node, state.regions ?? [], getCenterPosition(state), options)
}

function setCenterForce(enabled: boolean, state: FactshiftAppState, nodes: FactshiftSimulationNode[]): void {
  const simulation = getSimulation()

  clearForce('center-x')
  clearForce('center-y')

  if (!enabled) {
    clearForce('center')
    return
  }

  // Centering pulls only the nodes whose home is the stage: a node placed, in
  // its slot, or in a region with a pull is held by that instead (homes.ts).
  // Read each tick, so a node carried into a region stops being centered.
  const strength = getCenterStrength(state)
  simulation.force('center', alpha => {
    for (const node of nodes) {
      const home = homeOfNode(node)
      if (home.reason !== 'stage') continue
      node.vx = (node.vx ?? 0) + (home.x - (node.x ?? 0)) * strength * alpha
      node.vy = (node.vy ?? 0) + (home.y - (node.y ?? 0)) * strength * alpha
    }
  })
}

function setBoundingBoxForce(
  enabled: boolean,
  nodes: FactshiftSimulationNode[],
  state: FactshiftAppState
): void {
  const simulation = getSimulation()

  if (!enabled || nodes.length === 0) {
    clearForce('boundingBox')
    return
  }

  simulation.force('boundingBox', alpha => boundingBoxForce(nodes, alpha, state))
}

export function initializeForces(): void {
  const state = getAppState()
  const simulation = getSimulation()
  const nodes = (state.nodes ?? []) as FactshiftSimulationNode[]
  const links = (state.links ?? []) as FactshiftSimulationLink[]
  const resolved = getResolvedForceParameters(state)

  // The first setup lays the canvas out from scratch, at full heat. A later
  // one (a link drawn, a node renamed, resized or moved in the line) only
  // warms it, and keeps it warm until the parts are home: what changed eases
  // into place and the rest does not jump.
  const firstLayout = !laidOut
  laidOut = true
  simulation.alpha(firstLayout ? resolved.alpha : Math.max(simulation.alpha(), FORCE_INTERACTION_DEFAULTS.reinitAlpha))
  simulation.alphaTarget(resolved.alphaTarget)
  simulation.alphaDecay(resolved.alphaDecay)
  simulation.velocityDecay(resolved.velocityDecay)

  setLinkForce(isForceEnabled('link'), links, nodes)
  setCollideForce(isForceEnabled('collide'), nodes)
  setChargeForce(isForceEnabled('charge'), state)
  setCenterForce(isForceEnabled('center'), state, nodes)
  setBoundingBoxForce(isForceEnabled('boundingBox'), nodes, state)

  simulation.force('dimensional', alpha => applyDimensionalForces(nodes, alpha))

  // particle physics forces — always active, self-gating
  cachedWellIndices = null
  simulation.force('gravity', alpha => gravityWellForce(nodes, alpha))
  simulation.force('spin', alpha => spinForce(nodes, alpha))
  simulation.force('anchor', alpha => anchorForce(nodes, alpha))
  // Each operator moves as it reads: ground settles, ascension lifts, value is heavy (operator-physics.ts).
  simulation.force('operators', alpha => {
    const [x, y] = stageOrigin()
    operatorForce(nodes, alpha, { x, y })
  })

  // region physics — apply spatial zone effects
  const regions = state.regions ?? []
  if (regions.length > 0) {
    simulation.force('regions', alpha => regionForce(nodes, regions, alpha))
  } else {
    simulation.force('regions', null)
  }
  // Each body moves its own members by its word's mark, and only its own (local-forces.ts).
  const byId = new Map(nodes.map(node => [String(node.id), node]))
  const lawful = regions.filter(region => region.local?.mark)
  if (lawful.length > 0) {
    simulation.force('local', alpha => {
      if (isForceEnabled('local')) localForce(lawful, byId, alpha, depthShare)
    })
  } else {
    simulation.force('local', null)
  }
  // Braces read as particles draw toward their partners by charge (particles.ts).
  const charged = nodes.filter(node => node.particle)
  if (charged.length > 0) {
    simulation.force('pairs', alpha => pairForce(charged, byId, alpha, depthShare))
  } else {
    simulation.force('pairs', null)
  }

  simulation.restart()
  if (!firstLayout) {
    warmUntilHome(nodes.filter(node => node.anchor && node.fx == null), {
      alpha: FORCE_INTERACTION_DEFAULTS.reinitAlpha,
      alphaTarget: FORCE_INTERACTION_DEFAULTS.reinitAlphaTarget,
      within: FORCE_INTERACTION_DEFAULTS.reinitHomeWithin,
      ms: FORCE_INTERACTION_DEFAULTS.reinitMs,
      orStill: true,
    })
  }
}

let laidOut = false

/**
 * Keep the simulation warm, at a steady low heat rather than a spike, until
 * these nodes are home (homes.ts) or a while has passed; then let it cool. A
 * home pulls in proportion to the heat, so without this a moved part stops
 * short of its slot when the heat fades. With `orStill`, nodes that have
 * stopped moving count as home: charge holds a part a little off its slot,
 * and warmth past that point is only drift.
 */
function warmUntilHome(
  nodes: FactshiftSimulationNode[],
  { alpha, alphaTarget, within, ms, orStill = false }: { alpha: number; alphaTarget: number; within: number; ms: number; orStill?: boolean },
): void {
  const simulation = getSimulation()
  const started = performance.now()
  simulation.alpha(Math.max(simulation.alpha(), alpha)).alphaTarget(alphaTarget).restart()
  simulation.on('tick.homing', () => {
    const elapsed = performance.now() - started
    const away = nodes.some(node => {
      const home = homeOfNode(node, { placed: false })
      if (Math.hypot(home.x - (node.x ?? 0), home.y - (node.y ?? 0)) <= within) return false
      return !(orStill && elapsed > FORCE_INTERACTION_DEFAULTS.stillAfterMs && Math.hypot(node.vx ?? 0, node.vy ?? 0) < FORCE_INTERACTION_DEFAULTS.stillSpeed)
    })
    if (away && elapsed < ms) return
    simulation.on('tick.homing', null)
    simulation.alphaTarget(getResolvedForceParameters().alphaTarget)
  })
}

export function reheatSimulationForInteraction(): void {
  const simulation = getSimulation()
  const resolved = getResolvedForceParameters()
  const nextAlpha = Math.max(
    simulation.alpha(),
    resolved.alpha,
    FORCE_INTERACTION_DEFAULTS.dragAlpha,
  )

  simulation
    .alpha(nextAlpha)
    .alphaTarget(Math.max(resolved.alphaTarget, FORCE_INTERACTION_DEFAULTS.dragAlphaTarget))
    .restart()
}

export function restoreSimulationAfterInteraction(): void {
  const simulation = getSimulation()
  const resolved = getResolvedForceParameters()

  simulation.alphaTarget(resolved.alphaTarget)
}

/** A thrown node goes home: warmer than a reinit, for the trip. */
export function reheatForThrow(thrown: FactshiftSimulationNode[]): void {
  warmUntilHome(thrown, {
    alpha: FORCE_INTERACTION_DEFAULTS.throwAlpha,
    alphaTarget: FORCE_INTERACTION_DEFAULTS.throwAlphaTarget,
    within: FORCE_INTERACTION_DEFAULTS.homeWithin,
    ms: FORCE_INTERACTION_DEFAULTS.homingMs,
  })
}

export function settleSimulation(): void {
  const simulation = getSimulation()
  const resolved = getResolvedForceParameters()

  simulation
    .alpha(Math.min(simulation.alpha(), FORCE_INTERACTION_DEFAULTS.settleAlpha))
    .alphaTarget(resolved.alphaTarget)
    .restart()
}

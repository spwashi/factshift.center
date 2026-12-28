import { operatorForce } from './operator-physics'
import { orientOperationalParticles } from './particle-orientation'
import { tuneFrom } from './scene-tune'
import { getSpwashiItem } from '../../js/spwashi/storage'
import { localForce } from './local-forces'
import { clusterForce } from './cluster-physics'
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
import { linkRestLength, pullOf, relationOf } from '../../js/simulation/edges/relations'
import { homeOf, type Home } from './homes'
import { currentMark, stageChanged, type StageMark } from './stage-mark'
import { carryForce, flightForce } from './motion'
import { groundOf, wallOf, stageOf } from './stage'
import type { Box } from './view/framing'
import { inertiaForce, isInertiaMode } from './inertia'
import { stageExtent } from './node-extent'
import { paperOn } from '../../js/simulation/nodes/attr/paper'
import { isHandLively } from '../../js/simulation/nodes/hand-feel'
import { getSelectedNodes } from '../../js/simulation/selection'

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
const DEFAULT_BOUNDING_VELOCITY_MULTIPLIER = 0.38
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

const screenOf = (state: FactshiftAppState): { width: number; height: number } => ({
  width: state.parameters.width ?? window.innerWidth,
  height: state.parameters.height ?? window.innerHeight,
})

/** The canvas's own size, as it is laid out. */
export const screenSize = (): { width: number; height: number } => screenOf(getAppState())

/** The stage as home shows it (stage.ts). */
export function stageNow(): Box {
  const { width, height } = screenOf(getAppState())
  return stageOf(width, height)
}

const namesCenter = (): boolean => new URLSearchParams(window.location.search).has('center')

/** The point an address names (?center=), or the middle of the stage. */
function getCenterPosition(state: FactshiftAppState): [number, number] {
  const named = state.parameters.forces.centerPos
  const { width, height } = screenOf(state)
  if (named?.x != null && named.y != null && namesCenter()) return [named.x, named.y]
  const stage = stageOf(width, height)
  return [stage.x + stage.width / 2, stage.y + stage.height / 2]
}

function getCenterStrength(state: FactshiftAppState): number {
  return state.parameters.forces.centerStrength ?? DEFAULT_CENTER_STRENGTH
}

// The nodes in hand (a drag, with its selection): they neither repel nor
// collide while carried, so a target does not back away or get shoved as one
// is brought to it. Both return when it is let go.
const carried = new Set<string>()

// A word in its line has been given its room by the layout, so it pushes nothing
// off a line of type unless a rule gave it room of its own (%room).
const isSeated = (node: FactshiftSimulationNode): boolean => Boolean(node.anchor || node.rides || (node.fx != null && !node.placed && !node.wordPin && node.span))
const isFieldNode = (node: FactshiftSimulationNode): boolean => String(node.id ?? '').startsWith('field:')
const isFieldLink = (link: FactshiftSimulationLink): boolean => String(link.kind ?? '').includes('field')

function getChargeStrength(
  state: FactshiftAppState
): (node: FactshiftSimulationNode) => number {
  return node => (carried.has(String(node.id)) || (!isFieldNode(node) && isSeated(node) && node.room === undefined && !node.particle) ? 0 : node.charge ?? state.parameters.forces.charge ?? DEFAULT_CHARGE)
}

/**
 * How hard a relation pulls. Two words that both have a seat are drawn joined
 * and stay on their lines; tighter ties than the middle word (Feel) pull them
 * off by as much as they are tighter. A reference read near always pulls, and
 * interpretive document-field links honor their derived spring tension.
 */
function linkStrength(link: FactshiftSimulationLink): number {
  const scale = getAppState().parameters.forces.linkScale ?? 1
  if (isFieldLink(link)) return (link.strength ?? pullOf(link).strength) * scale
  const both = [link.source, link.target].every(end => typeof end === 'object' && isSeated(end as FactshiftSimulationNode))
  const { strength } = pullOf(link)
  return strength * (both && relationOf(link) !== 'refers' ? Math.max(0, scale - 1) : scale)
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

/** How near the wall a node may come. */
const OFF_WALL = 4

/** The wall is solid: what a hand or a throw takes to it stops there, all of its paper inside, and a thrown node turns back. */
function holdInside(node: FactshiftSimulationNode, wall: Box): void {
  const { w, h } = paperOn(node)
  for (const [at, pin, speed, from, length, half] of [
    ['x', 'fx', 'vx', wall.x, wall.width, w / 2],
    ['y', 'fy', 'vy', wall.y, wall.height, h / 2],
  ] as const) {
    const least = from + half + OFF_WALL
    const most = Math.max(least, from + length - half - OFF_WALL)
    if (node[pin] != null) node[pin] = Math.max(least, Math.min(most, node[pin]!))
    const now = node[at] ?? least
    if (now >= least && now <= most) continue
    node[at] = Math.max(least, Math.min(most, now))
    node[speed] = Math.abs(node[speed] ?? 0) * (now < least ? 1 : -1) * DEFAULT_BOUNDING_VELOCITY_MULTIPLIER
  }
}

function boundingBoxForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  state: FactshiftAppState
): void {
  const { width, height } = screenOf(state)
  const stage = stageOf(width, height)
  const ground = groundOf(width, height)
  const wall = wallOf(width, height)
  const margin = 20
  const strength = DEFAULT_BOUNDING_ALPHA_MULTIPLIER
    * Math.max(alpha, FORCE_INTERACTION_DEFAULTS.boundingAlphaFloor)

  for (const node of nodes) {
    // Document cells extend beyond the viewport. Their anchors live in map coordinates.
    if (String(node.id).startsWith("world:L")) continue
    const r = stageExtent(node)
    const x = node.x ?? 0
    const y = node.y ?? 0
    const mass = node.mass ?? 1

    if (wall) {
      if (!node.rides) holdInside(node, wall)
      continue
    }

    // What a hand placed, or a line seated, has the whole ground, and is never kept from its own seat; what is loose keeps to the stage.
    const field = node.fx != null || node.anchor || node.rides ? ground : stage
    const seat = node.anchor
    const within = (sides: number, foot = sides) => ({
      left: Math.min(field.x + sides, seat?.x ?? Infinity),
      top: Math.min(field.y + sides, seat?.y ?? Infinity),
      right: Math.max(field.x + field.width - sides, seat?.x ?? -Infinity),
      bottom: Math.max(field.y + field.height - foot, seat?.y ?? -Infinity),
    })
    const { left, top, right, bottom } = within(margin + r)

    // A placed node stays where a hand put it, but in reach: a pin past an edge
    // (let go there, or kept from a larger window) comes back in, so no node is
    // locked where no hand can reach it.
    if (node.fx != null) node.fx = Math.max(left, Math.min(right, node.fx))
    if (node.fy != null) node.fy = Math.max(top, Math.min(bottom, node.fy))

    // soft repulsion near edges — pushes nodes inward proportional to overshoot
    if (x < left) node.vx = (node.vx ?? 0) + (left - x) * strength / mass
    else if (x > right) node.vx = (node.vx ?? 0) - (x - right) * strength / mass

    if (y < top) node.vy = (node.vy ?? 0) + (top - y) * strength / mass
    else if (y > bottom) node.vy = (node.vy ?? 0) - (y - bottom) * strength / mass

    // The painted circle and the collision body stay inside. A label wider than that body can still hang past the frame.
    const edge = within(r + 6, r + 18)
    if (x < edge.left || x > edge.right) {
      node.x = Math.max(edge.left, Math.min(edge.right, x))
      node.vx = (node.vx ?? 0) * -DEFAULT_BOUNDING_VELOCITY_MULTIPLIER
    }
    if (y < edge.top || y > edge.bottom) {
      node.y = Math.max(edge.top, Math.min(edge.bottom, y))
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
    const distance = linkRestLength(link)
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
      .distance(link => (isFieldLink(link) && typeof link.distance === 'number' ? Math.max(linkRestLength(link), link.distance) : linkRestLength(link)))
      // The motion card's link pull scales every relation's (physics-params.ts).
      .strength(linkStrength)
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

/** Where the stage's loose nodes rest now (stage-mark.ts). An address's ?center= names the place and wins. */
export function stageMarkNow(): StageMark {
  const state = getAppState()
  const center = getCenterPosition(state)
  if (namesCenter()) return { x: center[0], y: center[1], name: 'center' }
  const screen = screenOf(state)
  return currentMark(state.regions ?? [], stageOf(screen.width, screen.height), center, screen)
}

/** The stage's own middle, which @ leans toward: not the mark, which is where loose nodes wait. */
export function stageOrigin(): [number, number] {
  return getCenterPosition(getAppState())
}

/** With a lively hand and two or more chosen: the node chosen last. It holds still under the finger and the others lean toward it. */
function gatherPoint(): FactshiftSimulationNode | undefined {
  const selected = getSelectedNodes()
  if (selected.length < 2 || !isHandLively()) return undefined
  return selected[selected.length - 1]
}

/** A node's home and its reason (homes.ts), read from the live state. */
export function homeOfNode(node: FactshiftSimulationNode, options?: { placed?: boolean }): Home {
  const state = getAppState()
  const mark = stageMarkNow()
  const toward = gatherPoint()
  const gather = toward && toward !== node ? { x: toward.x ?? 0, y: toward.y ?? 0 } : undefined
  return homeOf(node, state.regions ?? [], [mark.x, mark.y], { ...options, gather, stageName: mark.name })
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
      if (home.reason !== 'stage' && home.reason !== 'gather') continue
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

  simulation.force('dimensional', alpha => {
    const [x, y] = getCenterPosition(state)
    applyDimensionalForces(nodes, alpha, { x, y })
  })

  // particle physics forces — always active, self-gating
  cachedWellIndices = null
  simulation.force('gravity', alpha => gravityWellForce(nodes, alpha))
  simulation.force('spin', alpha => spinForce(nodes, alpha))
  simulation.force('anchor', alpha => anchorForce(nodes, alpha))
  // What a hand leaves behind it: a throw's flight, and a selection trailing the node in hand (motion.ts).
  simulation.force('motion', () => {
    carryForce(nodes)
    flightForce(nodes, stageNow(), getVelocityDecay(state))
  })
  // Each operator moves as it reads. The feel card’s scene word and the held
  // line scale that reading (scene-tune.ts, the pie’s handle leans).
  // Read once per layout: a new line or a new scene word lays the stage out
  // again (held-line.ts, physics-params.ts), so the tick never reads storage.
  const query = new URLSearchParams(window.location.search)
  const stored = getSpwashiItem('parameters.spw-parse-field')
  const tune = tuneFrom(typeof stored === 'string' && stored ? stored : (query.get('spw') || ''), query.get('scene'))
  // Set as type, a word keeps to its edge: its mark says what it does, and does not push it off.
  const acting = nodes.filter(node => !node.set)
  simulation.force('operators', alpha => {
    const [x, y] = stageOrigin()
    operatorForce(acting, alpha, { x, y }, tune)
    orientOperationalParticles(nodes, state.links ?? [], alpha, { x, y }, tune)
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
  // Loose nodes sharing a color register or leading operator form calm clusters (cluster-physics.ts).
  simulation.force('cluster', alpha => {
    if (isForceEnabled('cluster')) clusterForce(nodes, alpha, { cohesion: tune.cohesion })
  })
  // Braces read as particles draw toward their partners by charge (particles.ts).
  const charged = nodes.filter(node => node.particle)
  if (charged.length > 0) {
    simulation.force('pairs', alpha => pairForce(charged, byId, alpha, depthShare))
  } else {
    simulation.force('pairs', null)
  }

  // Inertia by axis divides what every other force did this tick, so it is
  // set again here, last, whichever forces came and went above (inertia.ts).
  simulation.force('inertia', null)
  const inertia = state.parameters.forces.inertia
  if (isInertiaMode(inertia) && inertia !== 'off') {
    const keep = 1 - getVelocityDecay(state)
    simulation.force('inertia', alpha => inertiaForce(nodes, alpha, inertia, keep))
  }

  simulation.restart()
  stageChanged()
  if (!firstLayout) {
    const anchored = nodes.filter(node => node.anchor && node.fx == null)
    if (anchored.length > 0) {
      const { reinitAlpha, reinitFar, reinitFarAlpha } = FORCE_INTERACTION_DEFAULTS
      const farthest = Math.max(...anchored.map(node => Math.hypot(node.anchor!.x - (node.x ?? 0), node.anchor!.y - (node.y ?? 0))))
      const heat = reinitAlpha + (reinitFarAlpha - reinitAlpha) * Math.min(1, farthest / reinitFar)
      warmUntilHome(anchored, {
        alpha: heat,
        alphaTarget: Math.max(FORCE_INTERACTION_DEFAULTS.reinitAlphaTarget, heat),
        within: FORCE_INTERACTION_DEFAULTS.reinitHomeWithin,
        ms: FORCE_INTERACTION_DEFAULTS.reinitMs,
        orStill: true,
        then: restLine,
      })
    } else if (nodes.length > 0) {
      // Loose nodes have no anchor, so warm them briefly to separate overlaps and apply effect changes immediately.
      simulation.on('tick.homing', null)
      simulation.alpha(Math.max(simulation.alpha(), FORCE_INTERACTION_DEFAULTS.reinitAlpha)).alphaTarget(resolved.alphaTarget).restart()
    }
  }
}

/** Heat goes back to the field's own only when no warming is still running. */
function coolUnlessWarming(): void {
  const simulation = getSimulation()
  if (simulation.on('tick.homing') || simulation.on('tick.resting')) return
  simulation.alphaTarget(getResolvedForceParameters().alphaTarget)
}

/**
 * Every picture has a rest state (spw-workbench depiction-frames.spw). A home
 * pulls in proportion to the heat, so a part a visitor pushed stops short when
 * the heat fades, and stays a few pixels off after the visitor has gone. A low,
 * steady warmth until the line's parts stop brings them back to the rest the
 * line gave them: the same balance of seat and charge they left.
 *
 * Only when a part is still on its way: a release that disturbed nothing in
 * the line warms nothing, since one heat is felt by every frame on the stage.
 * A ~ body's parts are not watched: its law halves their pull, so they would
 * hold every warm to its 3s cap (2026-11-11: warmed 3s, salt went from 9.6px
 * short of balance to 2.1px; unwatched, it nears balance only while a sibling
 * warms). Whether to watch them is the creator's call.
 */
export function restLine(): void {
  const simulation = getSimulation()
  const drifting = new Set((getAppState().regions ?? []).filter(region => region.local?.mark === '~').flatMap(region => region.local?.members ?? []))
  const { restStillSpeed } = FORCE_INTERACTION_DEFAULTS
  const moving = (node: FactshiftSimulationNode) => Boolean(node.flight) || Math.hypot(node.vx ?? 0, node.vy ?? 0) > restStillSpeed
  const parts = (simulation.nodes() as FactshiftSimulationNode[])
    .filter(node => node.anchor && node.fx == null && !drifting.has(String(node.id)))
  if (!parts.some(moving)) return
  const started = performance.now()
  const { restAlphaTarget, restMs, stillAfterMs } = FORCE_INTERACTION_DEFAULTS
  // Never cooler than a warming already running (a throw's trip home holds more).
  simulation
    .alpha(Math.max(simulation.alpha(), restAlphaTarget))
    .alphaTarget(Math.max(simulation.alphaTarget(), restAlphaTarget))
    .restart()
  simulation.on('tick.resting', () => {
    const elapsed = performance.now() - started
    if (elapsed < restMs && (parts.some(moving) || elapsed < stillAfterMs)) return
    simulation.on('tick.resting', null)
    coolUnlessWarming()
  })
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
  { alpha, alphaTarget, within, ms, orStill = false, then }: { alpha: number; alphaTarget: number; within: number; ms: number; orStill?: boolean; then?: () => void },
): void {
  const simulation = getSimulation()
  const started = performance.now()
  simulation.alpha(Math.max(simulation.alpha(), alpha)).alphaTarget(alphaTarget).restart()
  simulation.on('tick.homing', () => {
    const elapsed = performance.now() - started
    const away = nodes.some(node => {
      if (node.flight) return true
      const home = homeOfNode(node, { placed: false })
      if (Math.hypot(home.x - (node.x ?? 0), home.y - (node.y ?? 0)) <= within) return false
      return !(orStill && elapsed > FORCE_INTERACTION_DEFAULTS.stillAfterMs && Math.hypot(node.vx ?? 0, node.vy ?? 0) < FORCE_INTERACTION_DEFAULTS.stillSpeed)
    })
    if (away && elapsed < ms) return
    simulation.on('tick.homing', null)
    coolUnlessWarming()
    then?.()
  })
}

export function reheatSimulationForInteraction(): void {
  const simulation = getSimulation()
  const resolved = getResolvedForceParameters()
  // A hand is down again: its own heat holds, and the next release asks for rest.
  simulation.on('tick.resting', null)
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

/** A hand let go: the field's own heat again, unless a trip home or a rest is still warming (a tap keeps them). */
export function restoreSimulationAfterInteraction(): void {
  coolUnlessWarming()
}

/** A thrown node goes home: warmer than a reinit, for the trip; then, if asked, the line comes to rest. */
export function reheatForThrow(thrown: FactshiftSimulationNode[], then?: () => void): void {
  warmUntilHome(thrown, {
    alpha: FORCE_INTERACTION_DEFAULTS.throwAlpha,
    alphaTarget: FORCE_INTERACTION_DEFAULTS.throwAlphaTarget,
    within: FORCE_INTERACTION_DEFAULTS.homeWithin,
    ms: FORCE_INTERACTION_DEFAULTS.homingMs,
    then,
  })
}

/** A selection drew in or let go: a short breath of warmth, so those it moves can move, and no more. */
export function warmForSelection(): void {
  if (!isHandLively()) return
  const simulation = getSimulation()
  simulation.alpha(Math.max(simulation.alpha(), FORCE_INTERACTION_DEFAULTS.breathAlpha)).restart()
}

export function settleSimulation(): void {
  const simulation = getSimulation()
  const resolved = getResolvedForceParameters()

  simulation
    .alpha(Math.min(simulation.alpha(), FORCE_INTERACTION_DEFAULTS.settleAlpha))
    .alphaTarget(resolved.alphaTarget)
    .restart()
}

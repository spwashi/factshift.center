import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceX,
  forceY,
} from 'd3'

import { isForceEnabled } from '../../js/simulation/active-forces.js'
import { getSpwashiState } from '../spwashi/state'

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
  | 'link'

const DEFAULT_ALPHA = 1
const DEFAULT_ALPHA_TARGET = 0
const DEFAULT_ALPHA_DECAY = 0.0228
const DEFAULT_VELOCITY_DECAY = 0.4
const DEFAULT_CHARGE = -30
const DEFAULT_NODE_RADIUS = 30
const DEFAULT_BOUNDING_VELOCITY_MULTIPLIER = 0.9
const DEFAULT_BOUNDING_ALPHA_MULTIPLIER = 0.1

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
  return state.parameters.forces.alpha ?? DEFAULT_ALPHA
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
  return state.parameters.forces.centerStrength ?? 1
}

function getChargeStrength(
  state: FactshiftAppState
): (node: FactshiftSimulationNode) => number {
  return node => node.charge ?? state.parameters.forces.charge ?? DEFAULT_CHARGE
}

function getCollisionRadius(node: FactshiftSimulationNode): number {
  return node.collisionRadius ?? node.r ?? DEFAULT_NODE_RADIUS
}

function boundingBoxForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  state: FactshiftAppState
): void {
  const width = state.parameters.width ?? window.innerWidth
  const height = state.parameters.height ?? window.innerHeight
  const velocityMultiplier = DEFAULT_BOUNDING_VELOCITY_MULTIPLIER
  const alphaMultiplier = DEFAULT_BOUNDING_ALPHA_MULTIPLIER
  const scaledAlpha = alpha * alphaMultiplier

  for (const node of nodes) {
    if ((node.x ?? 0) > width) {
      node.x = width
      node.vx = (node.vx ?? 0) * velocityMultiplier * scaledAlpha
    } else if ((node.x ?? 0) < 0) {
      node.x = 0
      node.vx = (node.vx ?? 0) * velocityMultiplier * scaledAlpha
    }

    if ((node.y ?? 0) > height) {
      node.y = height
      node.vy = (node.vy ?? 0) * velocityMultiplier * scaledAlpha
    } else if ((node.y ?? 0) < 0) {
      node.y = 0
      node.vy = (node.vy ?? 0) * velocityMultiplier * scaledAlpha
    }
  }
}

function setLinkForce(
  enabled: boolean,
  links: FactshiftSimulationLink[]
): void {
  const simulation = getSimulation()

  if (!enabled) {
    clearForce('link')
    return
  }

  simulation.force(
    'link',
    forceLink<FactshiftSimulationNode, FactshiftSimulationLink>(links)
      .id(node => node.id ?? '')
      .strength(link => link.strength ?? 1)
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

function setCenterForce(enabled: boolean, state: FactshiftAppState): void {
  const simulation = getSimulation()

  clearForce('center')

  if (!enabled) {
    clearForce('center-x')
    clearForce('center-y')
    return
  }

  const [centerX, centerY] = getCenterPosition(state)
  const strength = getCenterStrength(state)

  simulation.force(
    'center-x',
    forceX<FactshiftSimulationNode>(centerX).strength(strength)
  )
  simulation.force(
    'center-y',
    forceY<FactshiftSimulationNode>(centerY).strength(strength)
  )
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

  simulation.alpha(getAlpha(state))
  simulation.alphaTarget(getAlphaTarget(state))
  simulation.alphaDecay(getDecay(state))
  simulation.velocityDecay(getVelocityDecay(state))

  setLinkForce(isForceEnabled('link'), links)
  setCollideForce(isForceEnabled('collide'), nodes)
  setChargeForce(isForceEnabled('charge'), state)
  setCenterForce(isForceEnabled('center'), state)
  setBoundingBoxForce(isForceEnabled('boundingBox'), nodes, state)
}

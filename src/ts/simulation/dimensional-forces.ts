import type { FactshiftSimulationNode, DimensionKey } from '../types/global'
import type { DimensionName } from '../domains/config'
// DimensionName (from config) and DimensionKey (from node) are identical sets

type StageCenter = { x: number; y: number }

type DimensionalForce = (
  nodes: FactshiftSimulationNode[],
  alpha: number,
  center: StageCenter,
) => void

const SETTLED_ALPHA = 0.02

function defaultCenter(): StageCenter {
  if (typeof window === 'undefined') return { x: 400, y: 300 }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

function creationForce(nodes: FactshiftSimulationNode[], alpha: number, center: StageCenter): void {
  const { x: cx, y: cy } = center
  for (const node of nodes) {
    const val = node.dimensions?.creation ?? 0
    if (val <= 0) continue
    const mass = node.mass ?? 1
    const dx = cx - (node.x ?? 0)
    const dy = cy - (node.y ?? 0)
    const dist = Math.sqrt(dx * dx + dy * dy) || 1
    node.vx = (node.vx ?? 0) + (dx / dist) * alpha * val * 0.3 / mass
    node.vy = (node.vy ?? 0) + (dy / dist) * alpha * val * 0.3 / mass
  }
}

function entropyForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  if (alpha < SETTLED_ALPHA) return
  const decay = alpha * alpha
  for (const node of nodes) {
    const val = node.dimensions?.entropy ?? 0
    if (val <= 0) continue
    const mass = node.mass ?? 1
    node.vx = (node.vx ?? 0) + (Math.random() - 0.5) * decay * val * 2.4 / mass
    node.vy = (node.vy ?? 0) + (Math.random() - 0.5) * decay * val * 2.4 / mass
  }
}

function structureForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  for (const node of nodes) {
    const val = node.dimensions?.structure ?? 0
    if (val <= 0) continue
    const mass = node.mass ?? 1
    const dampFactor = alpha * val * 0.1 / mass
    node.vx = (node.vx ?? 0) * (1 - Math.min(dampFactor, 0.99))
    node.vy = (node.vy ?? 0) * (1 - Math.min(dampFactor, 0.99))
  }
}

function forceForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  if (alpha < SETTLED_ALPHA) return
  const decay = alpha * alpha
  for (const node of nodes) {
    const val = node.dimensions?.force ?? 0
    if (val <= 0) continue
    const mass = node.mass ?? 1
    const angle = Math.random() * Math.PI * 2
    const impulse = decay * val * 5 / mass
    node.vx = (node.vx ?? 0) + Math.cos(angle) * impulse
    node.vy = (node.vy ?? 0) + Math.sin(angle) * impulse
  }
}

function signalForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  if (alpha < SETTLED_ALPHA) return
  const env = alpha * Math.min(1, alpha * 4)
  for (const node of nodes) {
    const val = node.dimensions?.signal ?? 0
    if (val <= 0) continue
    const mass = node.mass ?? 1
    const time = Date.now() * 0.001
    const freq = val * 0.5
    node.vx = (node.vx ?? 0) + Math.sin(time * freq) * env * 0.5 / mass
    node.vy = (node.vy ?? 0) + Math.cos(time * freq) * env * 0.5 / mass
  }
}

function absorptionForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  const absorbers = nodes.filter(n => (n.dimensions?.absorption ?? 0) > 0)
  if (absorbers.length < 2) return

  const cx = absorbers.reduce((s, n) => s + (n.x ?? 0), 0) / absorbers.length
  const cy = absorbers.reduce((s, n) => s + (n.y ?? 0), 0) / absorbers.length

  for (const node of absorbers) {
    const val = node.dimensions!.absorption!
    const mass = node.mass ?? 1
    const dx = cx - (node.x ?? 0)
    const dy = cy - (node.y ?? 0)
    node.vx = (node.vx ?? 0) + dx * alpha * val * 0.05 / mass
    node.vy = (node.vy ?? 0) + dy * alpha * val * 0.05 / mass
  }
}

function narrativeForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  const narrated = nodes.filter(n => (n.dimensions?.narrative ?? 0) > 0)
  if (narrated.length < 2) return

  narrated.sort((a, b) => (a.dimensions!.narrative ?? 0) - (b.dimensions!.narrative ?? 0))

  for (let i = 1; i < narrated.length; i++) {
    const prev = narrated[i - 1]
    const curr = narrated[i]
    const targetX = (prev.x ?? 0) + 60
    const mass = curr.mass ?? 1
    const dx = targetX - (curr.x ?? 0)
    curr.vx = (curr.vx ?? 0) + dx * alpha * 0.1 / mass
  }
}

const DIMENSIONAL_FORCES: Record<DimensionName, DimensionalForce> = {
  creation: creationForce,
  entropy: entropyForce,
  structure: structureForce,
  force: forceForce,
  signal: signalForce,
  absorption: absorptionForce,
  narrative: narrativeForce,
}

const dimensionalStrengths = new Map<DimensionName, number>()

export function setDimensionalForceStrength(dimension: DimensionName, strength: number): void {
  dimensionalStrengths.set(dimension, strength)
}

export function getDimensionalForceStrength(dimension: DimensionName): number {
  return dimensionalStrengths.get(dimension) ?? 0
}

export function applyDimensionalForces(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  center: StageCenter = defaultCenter(),
): void {
  for (const [dimension, force] of Object.entries(DIMENSIONAL_FORCES)) {
    const strength = getDimensionalForceStrength(dimension as DimensionName)
    if (strength > 0) {
      force(nodes, alpha * strength, center)
    }
  }
}

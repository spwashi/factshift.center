// Kinship clustering force for loose canvas nodes.
//
// Loose nodes that share a color register (`colorindex`) or a leading Spw
// operator mark (`?`, `!`, `~`, `@`, `^`, `.`, `*`, `$`, `%`, `#`, `=`, `&`)
// gather gently into calm spatial constellations while distinct clusters keep
// breathable architectural gutters between them.
//
// Strictly respects authored geometry: pinned (`fx`/`fy`), anchored
// (`node.anchor`, i.e., slots of a held Spw line), and in-flight nodes are
// never pulled by kinship clustering.
import type { FactshiftSimulationNode } from '../types/global'

export interface ClusterForceOptions {
  /** Multiplier from scene tune (scene-tune.ts): parlour tighter, carnival looser. */
  cohesion?: number
  /** Multiplier for separation between distinct cluster centroids. */
  separation?: number
}

const LEAD_SIGILS = new Set(['.', '^', '*', '~', '=', '@', '?', '!', '%', '#', '&', '$'])
const CROWD_LIMIT = 240
const COHESION_GAIN = 0.022
const SEPARATION_GAIN = 0.028
const DAMP_RADIAL = 0.08
const MAX_STEP = 4

function clampStep(v: number): number {
  return Math.max(-MAX_STEP, Math.min(MAX_STEP, v))
}

function isClusterable(node: FactshiftSimulationNode): boolean {
  if (node.fx != null || node.fy != null) return false
  if (node.anchor || node.flight) return false
  if (String(node.id ?? '').startsWith('world:L')) return false
  return true
}

/**
 * Determine the kinship cluster key for a loose node.
 * Explicit color register (`colorindex`) wins; otherwise a leading Spw
 * operator mark groups sibling expressions.
 */
export function clusterKeyOf(node: Pick<FactshiftSimulationNode, 'colorindex' | 'mark' | 'name'>): string | null {
  if (node.colorindex != null && String(node.colorindex).trim() !== '') {
    return `color:${String(node.colorindex).trim()}`
  }
  const text = String(node.mark ?? node.name ?? '').trim()
  if (!text) return null
  const first = text.charAt(0)
  if (LEAD_SIGILS.has(first)) return `op:${first}`
  return null
}

export interface NodeCluster {
  key: string
  members: FactshiftSimulationNode[]
  cx: number
  cy: number
  idealRadius: number
}

/** Group clusterable loose nodes into clusters of size >= 2 with centroids. */
export function groupClusters(nodes: FactshiftSimulationNode[]): NodeCluster[] {
  const buckets = new Map<string, FactshiftSimulationNode[]>()
  for (const node of nodes) {
    if (!isClusterable(node)) continue
    const key = clusterKeyOf(node)
    if (!key) continue
    let list = buckets.get(key)
    if (!list) {
      list = []
      buckets.set(key, list)
    }
    list.push(node)
  }

  const clusters: NodeCluster[] = []
  for (const [key, members] of buckets) {
    if (members.length < 2) continue
    let weightSum = 0
    let sx = 0
    let sy = 0
    for (const node of members) {
      const w = Math.max(0.5, node.mass ?? 1)
      sx += (node.x ?? 0) * w
      sy += (node.y ?? 0) * w
      weightSum += w
    }
    clusters.push({
      key,
      members,
      cx: sx / weightSum,
      cy: sy / weightSum,
      idealRadius: 36 + 12 * Math.sqrt(members.length),
    })
  }
  return clusters
}

/**
 * Soft kinship clustering: intra-cluster cohesion beyond the ideal constellation
 * radius, plus gentle centroid separation between distinct clusters so families
 * remain visually legible without collapsing or oscillating.
 */
export function clusterForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  options: ClusterForceOptions = {},
): void {
  if (alpha <= 0 || nodes.length < 2 || nodes.length > CROWD_LIMIT) return

  const clusters = groupClusters(nodes)
  if (clusters.length === 0) return

  const cohesion = Math.max(0.25, Math.min(2.2, options.cohesion ?? 1))
  const separation = Math.max(0.25, Math.min(2.2, options.separation ?? 1))

  // 1. Intra-cluster constellation cohesion: pull distant kin softly inward
  //    while leaving the interior comfortable for collision and labels.
  for (const cluster of clusters) {
    const { cx, cy, idealRadius, members } = cluster
    for (const node of members) {
      const dx = cx - (node.x ?? 0)
      const dy = cy - (node.y ?? 0)
      const dist = Math.hypot(dx, dy)
      if (dist <= idealRadius || dist === 0) continue
      const excess = (dist - idealRadius) / dist
      const mass = Math.max(0.5, node.mass ?? 1)
      const pull = COHESION_GAIN * cohesion * alpha / mass
      node.vx = (node.vx ?? 0) + clampStep(dx * excess * pull)
      node.vy = (node.vy ?? 0) + clampStep(dy * excess * pull)
      // Gentle radial settling prevents orbiting around the cluster centroid.
      node.vx *= 1 - DAMP_RADIAL * alpha
      node.vy *= 1 - DAMP_RADIAL * alpha
    }
  }

  // 2. Inter-cluster gutter separation: keep distinct families visually distinct.
  for (let i = 0; i < clusters.length; i++) {
    for (let j = i + 1; j < clusters.length; j++) {
      const a = clusters[i]
      const b = clusters[j]
      const dx = b.cx - a.cx
      const dy = b.cy - a.cy
      const dist = Math.hypot(dx, dy) || 1
      const minGap = 96 + a.idealRadius + b.idealRadius
      if (dist >= minGap) continue

      const overlap = (minGap - dist) / minGap
      const push = clampStep(overlap * SEPARATION_GAIN * separation * alpha * minGap * 0.14)
      const ux = dx / dist
      const uy = dy / dist

      for (const node of a.members) {
        const mass = Math.max(0.5, node.mass ?? 1)
        node.vx = (node.vx ?? 0) - (ux * push) / mass
        node.vy = (node.vy ?? 0) - (uy * push) / mass
      }
      for (const node of b.members) {
        const mass = Math.max(0.5, node.mass ?? 1)
        node.vx = (node.vx ?? 0) + (ux * push) / mass
        node.vy = (node.vy ?? 0) + (uy * push) / mass
      }
    }
  }
}

import type { FactshiftRegion, FactshiftSimulationNode } from '../types/global'

/**
 * Why a node is where it is. Each node is drawn toward one home, and the home
 * has a reason, taken in this order:
 *
 *   placed  where a hand let it go: it stays (fx, fy)
 *   slot    its slot in the held line (its anchor), inside its container
 *   region  the middle of the innermost region it is in, by that region's pull
 *   stage   the middle of the stage: a node nothing else holds
 *
 * One reason a node, so what moves it can be said: the centering force pulls
 * only stage nodes, a region pulls only the loose nodes in it, and an anchor
 * pulls only its own part. Charge, collision and links still act on all.
 */
export type HomeReason = 'placed' | 'slot' | 'region' | 'stage'

export interface Home {
  x: number
  y: number
  reason: HomeReason
  /** What the home is, in the canvas's words ("{ } definition, slot 2"). */
  label: string
}

const inside = (region: FactshiftRegion, x: number, y: number) =>
  x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height

/** The innermost region with a pull that holds this point. */
export function regionPulling(regions: FactshiftRegion[], x: number, y: number): FactshiftRegion | undefined {
  let best: FactshiftRegion | undefined
  for (const region of regions) {
    if (!(region.effects?.gravityStrength && region.effects.gravityStrength > 0)) continue
    if (!inside(region, x, y)) continue
    if (!best || region.width * region.height < best.width * best.height) best = region
  }
  return best
}

const regionName = (region: FactshiftRegion | undefined) => region?.title || region?.id || ''

/**
 * The node's home. With `placed: false` its own placing is set aside, which is
 * where it would go if it were thrown (a drag holds every node it carries).
 */
export function homeOf(
  node: FactshiftSimulationNode,
  regions: FactshiftRegion[],
  stage: [number, number],
  { placed = true }: { placed?: boolean } = {},
): Home {
  if (placed && node.fx != null && node.fy != null) {
    return { x: node.fx, y: node.fy, reason: 'placed', label: node.placed ? 'where it was put' : 'fixed in place' }
  }
  if (node.anchor) {
    const { x, y } = node.anchor
    const part = /:part(\d+)$/.exec(String(node.id ?? ''))
    const where = regionName(regions.filter(region => inside(region, x, y)).sort((a, b) => a.width * a.height - b.width * b.height)[0])
    const label = part ? `${where ? `${where}, ` : ''}slot ${Number(part[1]) + 1}` : where || 'its place in the line'
    return { x, y, reason: 'slot', label }
  }
  const region = regionPulling(regions, node.x ?? 0, node.y ?? 0)
  if (region) {
    return { x: region.x + region.width / 2, y: region.y + region.height / 2, reason: 'region', label: regionName(region) }
  }
  return { x: stage[0], y: stage[1], reason: 'stage', label: 'the stage' }
}

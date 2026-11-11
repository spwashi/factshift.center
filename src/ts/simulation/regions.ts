import type { FactshiftSimulationNode, FactshiftRegion } from '../types/global'
import { regionPulling } from './homes'

export function regionForce(
  nodes: FactshiftSimulationNode[],
  regions: FactshiftRegion[],
  alpha: number
): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const nx = node.x ?? 0
    const ny = node.y ?? 0
    // A region pulls only the loose nodes in it, and only the innermost one
    // with a pull does: a part has its slot, a placed node its place (homes.ts).
    const pulling = node.anchor || node.fx != null || node.flight ? undefined : regionPulling(regions, nx, ny)

    for (let r = 0; r < regions.length; r++) {
      const region = regions[r]
      const { effects } = region

      // AABB containment check
      if (nx < region.x || nx > region.x + region.width) continue
      if (ny < region.y || ny > region.y + region.height) continue

      // friction: velocity multiplier
      if (effects.friction != null && effects.friction !== 1) {
        node.vx = (node.vx ?? 0) * effects.friction
        node.vy = (node.vy ?? 0) * effects.friction
      }

      // velocity cap
      if (effects.velocityCap != null) {
        const cap = effects.velocityCap
        if (Math.abs(node.vx ?? 0) > cap) node.vx = Math.sign(node.vx ?? 0) * cap
        if (Math.abs(node.vy ?? 0) > cap) node.vy = Math.sign(node.vy ?? 0) * cap
      }

      // gravity toward region center
      if (region === pulling && effects.gravityStrength != null && effects.gravityStrength > 0) {
        const cx = region.x + region.width / 2
        const cy = region.y + region.height / 2
        node.vx = (node.vx ?? 0) + (cx - nx) * effects.gravityStrength * alpha
        node.vy = (node.vy ?? 0) + (cy - ny) * effects.gravityStrength * alpha
      }

      // charge override
      if (effects.chargeOverride != null) {
        node.charge = effects.chargeOverride
      }

      // spin injection
      if (effects.spin != null) {
        node.spin = (node.spin ?? 0) + effects.spin * alpha
      }

      // colorindex override
      if (effects.colorindex != null) {
        node.colorindex = effects.colorindex
      }
    }
  }
}

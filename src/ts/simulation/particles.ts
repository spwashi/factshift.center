// A pair of braces read as two particles. The opener accumulates the charge
// of what it holds and the closer discharges it (lore.land's README: "Left
// brace = accumulate charge; right brace = discharge."), so { carries +q and
// } carries −q, q being how many things sit between them. Opposite charges
// draw together, and what the pair holds keeps them apart: its parts' own
// charge and their collision push the braces back out. A pair rests snug
// around its contents, pressed harder the more it holds.
//
// The canvas is a plane, and in a plane a charge's field falls off as 1/d,
// not 1/d² (Gauss's law in two dimensions). The canvas's own charge already
// acts that way (d3's many-body force), so the pair's pull is k·q·q / d too.
// Pulled as 1/d², a pair lost to its contents' 1/d push at any distance past
// a few dozen pixels, and stayed at its body's edges.
//
// A particle is seated in height only. Across, its seat follows it, so only
// its partner and what sits between them decide where it rests: the pair
// closes on its contents the way a hand closes on what it holds. The layout
// starts each pair snug at its contents' edges (line-anatomy.ts), since heat
// is gone in about two seconds and a brace pulled from its body's edge would
// cool before it arrived; the charge keeps the pair closed as parts move.
//
// Only a pair's own two particles feel each other. A closed pair is neutral,
// so from outside it barely pulls (a dipole's field falls off faster than a
// charge's), and nested pairs leave their parents alone: the force is local
// to its expression, as a body's law is (local-forces.ts). An unclosed opener
// would be an ion, a line still owing its closer; the reader keeps those as
// text, so the canvas draws none.
import type { FactshiftSimulationNode } from '../types/global'
import { braceProfileOf } from './brace-physics-profile.ts'

const K = 600
const MOST = 3

export function pairForce(
  nodes: FactshiftSimulationNode[],
  byId: Map<string, FactshiftSimulationNode>,
  alpha: number,
  shareAt: (depth: number) => number,
): void {
  for (const opener of nodes) {
    const particle = opener.particle
    // Each pair once, from its opener's side.
    if (!particle || particle.q <= 0) continue
    const closer = byId.get(particle.pair)
    if (!closer?.particle) continue
    if (opener.anchor) opener.anchor.x = opener.x ?? opener.anchor.x
    if (closer.anchor) closer.anchor.x = closer.x ?? closer.anchor.x
    const dx = (closer.x ?? 0) - (opener.x ?? 0)
    const dy = (closer.y ?? 0) - (opener.y ?? 0)
    const distance = Math.hypot(dx, dy) || 1
    // Each brace pair carries its own tactile stiffness ([ ] collar > { } well > ( ) sleeve > < > rim).
    const profile = braceProfileOf(opener.name)
    const pull = Math.min(MOST * profile.stiffness, (K * profile.stiffness * particle.q * -closer.particle.q) / Math.max(distance, profile.nearestPx)) * alpha * shareAt(particle.depth)
    if (pull <= 0) continue
    const ux = dx / distance
    const uy = dy / distance
    if (opener.fx == null) {
      opener.vx = (opener.vx ?? 0) + ux * pull
      opener.vy = (opener.vy ?? 0) + uy * pull
    }
    if (closer.fx == null) {
      closer.vx = (closer.vx ?? 0) - ux * pull
      closer.vy = (closer.vy ?? 0) - uy * pull
    }
  }
}

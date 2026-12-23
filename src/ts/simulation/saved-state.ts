// What a node takes from the one saved under its id (nodes/data/store.ts).
//
// A node a hand made keeps its id for life, so what was saved is the node. In a
// drawn line an id is a place: part 2 is whichever word stands second, and its
// seat, its color and what it rides are the layout's to say each time. Of a
// drawn node only what a hand did to that very word is kept.
import type { FactshiftSimulationNode } from '../types/global'

type Saved = Partial<FactshiftSimulationNode>

const DRAWN = /^(?:anatomy|reading|world|map|pin):/
export const isDrawn = (node: Pick<FactshiftSimulationNode, 'id'>): boolean => DRAWN.test(String(node.id ?? ''))

/** Whose saved state this is: a node's by its id, a drawn word's by its place, its part in the line, and itself. */
export const savedKeyOf = (node: FactshiftSimulationNode): string =>
  isDrawn(node) ? [node.id, node.kind, node.name].join('\u0001') : String(node.id)

export function savedStateFor(node: FactshiftSimulationNode, saved: Saved | undefined): Saved {
  if (!saved) return {}
  if (!isDrawn(node)) return saved
  if (savedKeyOf(saved as FactshiftSimulationNode) !== savedKeyOf(node)) return {}
  const { placed, fx, fy, color } = saved
  return {
    ...(placed && fx != null && fy != null ? { placed, fx, fy, x: fx, y: fy } : {}),
    ...(color ? { color } : {}),
  }
}

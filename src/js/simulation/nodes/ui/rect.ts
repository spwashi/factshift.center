import type { NodeGroupSelection } from "./selection";

export function makeRect(g: NodeGroupSelection) {
  return g
    .append('rect')
}

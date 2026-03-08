import type { FactshiftSimulationNode } from "../../../../ts/types/global";

// Image hrefs remain disabled in the current runtime; keep the accessor stable.
export function getNodeImageHref(
  _node: FactshiftSimulationNode,
): string | undefined {
  return undefined;
}

import type { FactshiftSimulationNode } from "../../../../ts/types/global";

import { isSafeLocalImageHref, pictureOf } from "../../../../ts/simulation/view/picture.ts";

export { isSafeLocalImageHref };

/** Return the node's local image href when present and safe to render. */
export function getNodeImageHref(
  node: FactshiftSimulationNode,
): string | undefined {
  return pictureOf(node)?.href;
}

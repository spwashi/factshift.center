// A node whose word names a site (spwashi.com, spw.quest, factshift.center) is
// a link: a tap selects it and says it can be opened, and a tap on it while
// it is the only node selected opens the site in a new tab, as a tap on a
// selected node of the line otherwise enters it as a page (frame-page.ts).
import { getSelectedNodes, isNodeSelected } from "../selection";
import { sayNearHandle } from "../../ui/handle-said";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const SITE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,12}$/i;

/** The site a node's word names, without a mark in front, or "". */
export function siteOf(node: FactshiftSimulationNode): string {
  const name = String(node.name ?? "").replace(/^[~?!*.^#@&=%$]+/, "");
  return SITE.test(name) ? name : "";
}

/** Open the site when its node is already the only one in hand; false otherwise. */
export function openSiteOnTap(node: FactshiftSimulationNode): boolean {
  const site = siteOf(node);
  if (!site || !isNodeSelected(node) || getSelectedNodes().length !== 1) return false;
  window.open(`https://${site}`, "_blank", "noopener");
  sayNearHandle(`opened ${site}`);
  return true;
}

/** Selected, a site's node says a second tap opens it. */
export function sayTapToOpen(node: FactshiftSimulationNode): void {
  const site = siteOf(node);
  if (site && isNodeSelected(node) && getSelectedNodes().length === 1) sayNearHandle(`tap again to open ${site}`);
}

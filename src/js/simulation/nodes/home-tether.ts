// While a node is held or carried, a faint line runs from it to its home and
// names it (homes.ts): its slot, the region it is in, or the stage. Let go
// slowly and the node stays where it was put; throw it and it goes home along
// this line. The line lights while a release would be a throw.
import { homeOfNode } from "../../../ts/simulation/forces";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const SVG = "http://www.w3.org/2000/svg";
let tether: SVGGElement | null = null;

function ensureTether(): SVGGElement | null {
  if (tether?.isConnected) return tether;
  const layer = document.querySelector<SVGGElement>(".simulation-edges")?.parentElement;
  if (!layer) return null;
  tether = document.createElementNS(SVG, "g");
  tether.id = "home-tether";
  tether.setAttribute("aria-hidden", "true");
  tether.append(document.createElementNS(SVG, "line"), document.createElementNS(SVG, "circle"), document.createElementNS(SVG, "text"));
  layer.append(tether);
  return tether;
}

/** Draw the line from the node to its home; `throwing` lights it. */
export function showTether(node: FactshiftSimulationNode, throwing = false): void {
  const g = ensureTether();
  if (!g) return;
  const home = homeOfNode(node, { placed: false });
  const [line, mark, text] = g.children as unknown as [SVGLineElement, SVGCircleElement, SVGTextElement];
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  line.setAttribute("x1", String(x));
  line.setAttribute("y1", String(y));
  line.setAttribute("x2", String(home.x));
  line.setAttribute("y2", String(home.y));
  mark.setAttribute("cx", String(home.x));
  mark.setAttribute("cy", String(home.y));
  mark.setAttribute("r", "5");
  text.setAttribute("x", String(home.x + 9));
  text.setAttribute("y", String(home.y - 9));
  text.textContent = home.label;
  g.dataset.reason = home.reason;
  g.toggleAttribute("data-throw", throwing);
  g.style.display = "";
}

export function hideTether(): void {
  if (tether) tether.style.display = "none";
}

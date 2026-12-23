// While a node is held or carried, a faint line runs from it to its home and
// names it (homes.ts): its slot, the region it is in, or the stage. Let go
// slowly and the node stays where it was put; throw it and it goes home along
// this line. The line lights while a release would be a throw.
import { homeOfNode } from "../../../ts/simulation/forces";
import { seatOnWord } from "./riding";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const SVG = "http://www.w3.org/2000/svg";

/** The tether's group and the three parts drawn in it, kept by name as they are made. */
type Tether = { g: SVGGElement; line: SVGLineElement; mark: SVGCircleElement; text: SVGTextElement };
let tether: Tether | null = null;

function ensureTether(): Tether | null {
  if (tether?.g.isConnected) return tether;
  const layer = document.querySelector<SVGGElement>(".simulation-edges")?.parentElement;
  if (!layer) return null;
  const g = document.createElementNS(SVG, "g");
  g.id = "home-tether";
  g.setAttribute("aria-hidden", "true");
  const line = document.createElementNS(SVG, "line");
  const mark = document.createElementNS(SVG, "circle");
  mark.setAttribute("r", "5");
  const text = document.createElementNS(SVG, "text");
  g.append(line, mark, text);
  layer.append(g);
  tether = { g, line, mark, text };
  return tether;
}

/** Draw the line from the node to its home; `throwing` lights it. */
export function showTether(node: FactshiftSimulationNode, throwing = false): void {
  const parts = ensureTether();
  if (!parts) return;
  const { g, line, mark, text } = parts;
  const seat = seatOnWord(node);
  const home = seat ? { ...seat, reason: "slot" } : homeOfNode(node, { placed: false });
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  line.setAttribute("x1", String(x));
  line.setAttribute("y1", String(y));
  line.setAttribute("x2", String(home.x));
  line.setAttribute("y2", String(home.y));
  mark.setAttribute("cx", String(home.x));
  mark.setAttribute("cy", String(home.y));
  text.setAttribute("x", String(home.x + 9));
  text.setAttribute("y", String(home.y - 9));
  if (text.textContent !== home.label) text.textContent = home.label;
  if (g.dataset.reason !== home.reason) g.dataset.reason = home.reason;
  g.toggleAttribute("data-throw", throwing);
  g.style.display = "";
}

export function hideTether(): void {
  if (tether) tether.g.style.display = "none";
}

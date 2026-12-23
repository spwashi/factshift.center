// While a node is held or carried, a faint line runs from it to its home and
// names it (homes.ts): its slot, the region it is in, or the stage. Let go
// slowly and the node stays where it was put; throw it and it goes home along
// this line. The line lights while a release would be a throw.
import { homeOfNode } from "../../../ts/simulation/forces";
import { seatOnWord } from "./riding";
import { paperOn } from "./attr/paper";
import { clearRuns } from "../../../ts/simulation/view/gaps";
import { lookOf } from "../../../ts/simulation/view/slip";
import { getNodeCollection } from "./management/collection";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const SVG = "http://www.w3.org/2000/svg";

/** The tether's group and the three parts drawn in it, kept by name as they are made. */
type Tether = { g: SVGGElement; line: SVGPathElement; mark: SVGCircleElement; text: SVGTextElement };
let tether: Tether | null = null;

function ensureTether(): Tether | null {
  if (tether?.g.isConnected) return tether;
  const nodes = document.querySelector<SVGGElement>(".simulation-nodes");
  if (!nodes) return null;
  const g = document.createElementNS(SVG, "g");
  g.id = "home-tether";
  g.setAttribute("aria-hidden", "true");
  const line = document.createElementNS(SVG, "path");
  const mark = document.createElementNS(SVG, "circle");
  mark.setAttribute("r", "5");
  const text = document.createElementNS(SVG, "text");
  g.append(line, mark, text);
  nodes.before(g);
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
  // Broken where it would strike a word, as every line here is (view/gaps.ts).
  const words = getNodeCollection().filter(each => each !== node && lookOf(each) !== "disc").map(each => {
    const { w, h } = paperOn(each);
    return { x: (each.x ?? 0) - w / 2, y: (each.y ?? 0) - h / 2, width: w, height: h };
  });
  const f = (value: number) => Math.round(value * 10) / 10;
  line.setAttribute("d", clearRuns({ x, y }, home, words).map(([a, b]) => `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`).join(""));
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

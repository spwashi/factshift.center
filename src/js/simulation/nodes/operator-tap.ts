// A node whose word carries an operator answers a tap with that operator's
// motion, once (stylesheets/interaction/operator-play.scss): a wonder tilts,
// an action beats, a perspective looks outward. A tap that selects it also
// does what the operator says, with a receipt (TOOLS.md, nodes by operator):
//   .  ground         back to its home (let loose)
//   =  configuration  kept where it is, or let loose
//   @  perspective    brought to the center of the stage
//   *  value          a step heavier
//   #  vibration      the page kept as a frame named for it
//   &  subject        selected with everything tied to it
//   %  measure        its size, ties and charge, said
//   $  substrate      what it is made of, said
// ? opens the card and stays on the page. ! writes a held tie, or keeps the
// node where it is. ~ lets it loose. ^ writes a gather into the held line.
import { OPERATORS } from "../../modes/spw/operators";
import { actPending, liftPending } from "./link-confirm";
import { openRuntimeCard } from "../../modes/spw/runtime-card";
import { getLinkCollection } from "../edges/management/collection";
import { isNodeSelected, toggleNodeSelection } from "../selection";
import { deriveMass } from "./data/normalize";
import { reheatSimulationForInteraction } from "../forces";
import { stageOrigin } from "../../../ts/simulation/forces";
import { saveFrame } from "../../../ts/stage/frame";
import { nodeLandmark, sayNearHandle } from "../../ui/handle-said";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const BY_SIGIL = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));
const PLAY_MS = 900;
const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

export function playOperatorOnce(node: FactshiftSimulationNode): void {
  const name = BY_SIGIL.get((node.mark ?? String(node.name ?? "")).charAt(0));
  if (!name || node.id === undefined || node.id === null) return;
  const group = document.querySelector<SVGGElement>(`g.node-group[data-node-id="${CSS.escape(String(node.id))}"]`);
  if (!group) return;
  clearTimeout(timers.get(group));
  group.dataset.operatorPlay = name;
  timers.set(group, setTimeout(() => {
    delete group.dataset.operatorPlay;
  }, PLAY_MS));
}

const endId = (end: unknown): string => String(typeof end === "object" && end ? (end as FactshiftSimulationNode).id : end);

/** Do what the node's operator says, once, and say what was done. */
export function actOperatorOnce(node: FactshiftSimulationNode): void {
  const sigil = (node.mark ?? String(node.name ?? "")).charAt(0);
  const name = BY_SIGIL.get(sigil);
  if (!name) return;
  // The receipt names the word without its mark, which the receipt leads with.
  const word = String(node.name).replace(/^[~?!*.^#@&=%$]+/, "") || String(node.name);
  // The node acts where it is seen, so it is the landmark that answers (handle-said.ts).
  const here = { at: nodeLandmark(node.id), kind: "node" };
  const ties = getLinkCollection().filter(link => endId(link.source) === String(node.id) || endId(link.target) === String(node.id));
  switch (sigil) {
    case ".":
      node.placed = false;
      node.fx = undefined;
      node.fy = undefined;
      reheatSimulationForInteraction();
      sayNearHandle(`. ${word} back to ground`, here);
      break;
    case "=":
      node.placed = !node.placed;
      node.fx = node.placed ? node.x : undefined;
      node.fy = node.placed ? node.y : undefined;
      sayNearHandle(`= ${word} ${node.placed ? "kept here" : "let loose"}`, here);
      break;
    case "@": {
      const [x, y] = stageOrigin();
      node.placed = true;
      node.fx = x;
      node.fy = y;
      reheatSimulationForInteraction();
      sayNearHandle(`@ ${word} at the center`, here);
      break;
    }
    case "*":
      node.r = Math.min(160, (node.r ?? 20) * 1.15);
      node.mass = deriveMass(node.r);
      reheatSimulationForInteraction();
      sayNearHandle(`* ${word} heavier · r ${Math.round(node.r)}`, here);
      break;
    case "#":
      saveFrame(word);
      sayNearHandle(`# kept as ${word}`, here);
      break;
    case "&": {
      const tied = ties.map(link => endId(link.source) === String(node.id) ? link.target : link.source)
        .filter((end): end is FactshiftSimulationNode => typeof end === "object" && end !== null);
      for (const each of [node, ...tied]) if (!isNodeSelected(each)) toggleNodeSelection(each);
      sayNearHandle(`& ${word} with ${tied.length} tied`, here);
      break;
    }
    case "%":
      sayNearHandle(`% ${word} · r ${Math.round(node.r ?? 0)} · ${ties.length} tie${ties.length === 1 ? "" : "s"} · charge ${Math.round(Number(node.charge ?? 0))}`, here);
      break;
    case "$":
      sayNearHandle(`$ ${word} · ${String(node.kind ?? "a node")} · ${String(node.id)}`, here);
      break;
    case "~":
      node.placed = false;
      node.fx = undefined;
      node.fy = undefined;
      reheatSimulationForInteraction();
      sayNearHandle(`~ ${word}`, here);
      break;
    case "?": {
      const box = document.querySelector(`g.node-group[data-node-id="${CSS.escape(String(node.id))}"]`)?.getBoundingClientRect();
      if (box) openRuntimeCard(node, { x: box.left + box.width / 2, y: box.top });
      sayNearHandle(`? ${word}`, here);
      break;
    }
    case "!":
      if (!actPending()) {
        node.placed = true;
        node.fx = node.x;
        node.fy = node.y;
        sayNearHandle(`! ${word}`, here);
      }
      break;
    case "^":
      if (!liftPending(node)) sayNearHandle(`^ ${word}`, here);
      break;
    default:
      break;
  }
}

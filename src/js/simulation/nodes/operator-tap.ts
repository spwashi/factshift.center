// A node whose word carries an operator answers a tap with that operator's
// motion, once (stylesheets/interaction/operator-play.scss): a wonder tilts,
// an action beats, a perspective looks outward. What each operator then does
// to the canvas is the creator's to choose (TOOLS.md, the canvas's ground).
import { OPERATORS } from "../../modes/spw/operators";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const BY_SIGIL = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));
const PLAY_MS = 900;
const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

export function playOperatorOnce(node: FactshiftSimulationNode): void {
  const name = BY_SIGIL.get(String(node.name ?? "").charAt(0));
  if (!name || node.id === undefined || node.id === null) return;
  const group = document.querySelector<SVGGElement>(`g.node-group[data-node-id="${CSS.escape(String(node.id))}"]`);
  if (!group) return;
  clearTimeout(timers.get(group));
  group.dataset.operatorPlay = name;
  timers.set(group, setTimeout(() => {
    delete group.dataset.operatorPlay;
  }, PLAY_MS));
}

import type { FactshiftSimulationNode } from "../../../../ts/types/global";
import { pictureOf } from "../../../../ts/simulation/view/picture";
import { isLooseWord } from "../../../../ts/simulation/view/slip";

/** A node's name, with its place in a line's anatomy, its frame and its picture, when it has them. */
export function nodeLabel(d: FactshiftSimulationNode): string {
  const has = Boolean(pictureOf(d));
  if (has && !d.kind && !isLooseWord(d)) return 'a picture with no word yet';
  const parts = [String(d.name ?? d.identity ?? 'node')];
  const role = String(d.kind ?? '').split(' + ').slice(1).join(' ');
  if (role) parts.push(role);
  if (d.frame) parts.push(`[${d.frame}]`);
  if (has) parts.push('with a picture');
  return parts.join(', ');
}

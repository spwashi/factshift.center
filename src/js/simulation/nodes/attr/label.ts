import type { FactshiftSimulationNode } from "../../../../ts/types/global";

/** A node's name, with its place in a line's anatomy and its frame, when it has them. */
export function nodeLabel(d: FactshiftSimulationNode): string {
  const parts = [String(d.name ?? d.identity ?? 'node')];
  const role = String(d.kind ?? '').split(' + ').slice(1).join(' ');
  if (role) parts.push(role);
  if (d.frame) parts.push(`[${d.frame}]`);
  return parts.join(', ');
}

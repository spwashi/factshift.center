import type { FactshiftSimulationNode } from "../../ts/types/global";

type Placed = Pick<FactshiftSimulationNode, "id" | "span">;

const lineOf = (id: string): number => Number(/(?:^|:)L(\d+):/.exec(id)?.[1] ?? 0);

/**
 * The nodes in the order their line is written, for walking its parts one at
 * a time (a swipe across the frame, the frame's ← → with a node in hand). A
 * node's place is its line (`L<k>` in a file's map) and where its span starts.
 * A mark written beside a word (`~` before `jar`) has no span of its own and
 * sits just before or after that word. A node the line does not place, such as
 * one made on the canvas, follows the line's nodes in the order it arrived.
 */
export function writtenOrder<T extends Placed>(nodes: readonly T[]): T[] {
  const starts = new Map<string, number>();
  for (const node of nodes) {
    if (typeof node.span?.start === "number") starts.set(String(node.id), node.span.start);
  }
  const placeOf = (node: T): [number, number] | null => {
    const id = String(node.id);
    const own = starts.get(id);
    if (own !== undefined) return [lineOf(id), own];
    const beside = /^(.*):(before|after)(\d+)$/.exec(id);
    const word = beside ? starts.get(beside[1]) : undefined;
    if (!beside || word === undefined) return null;
    const nth = Number(beside[3]) / 100;
    return [lineOf(id), beside[2] === "before" ? word - 0.5 + nth : word + 0.5 + nth];
  };
  const placed = nodes.map((node, arrived) => ({ node, arrived, place: placeOf(node) }));
  return placed
    .sort((a, b) => {
      if (a.place && b.place) return a.place[0] - b.place[0] || a.place[1] - b.place[1] || a.arrived - b.arrived;
      if (a.place) return -1;
      if (b.place) return 1;
      return a.arrived - b.arrived;
    })
    .map(each => each.node);
}

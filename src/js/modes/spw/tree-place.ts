import type { FactshiftRegion } from "../../../ts/types/global";

// Which body the camera frames, so the trail can say where in the line's tree
// a reader is. camera.ts writes it, since every way of framing goes through
// zoomToBox and every way of leaving through resetStageView.
let framed = "";
const listeners = new Set<() => void>();

export const framedRegionId = (): string => framed;

export function setFramedRegion(id: string): void {
  if (id === framed) return;
  framed = id;
  listeners.forEach(listener => listener());
}

/** Follow a change of which region the camera frames. The return drops that listener. */
export function onFramedRegion(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const redrawn = new Set<() => void>();

/** Follow each drawing of the line, apart from a change of what is framed. */
export function onTreeRedrawn(listener: () => void): void {
  redrawn.add(listener);
}

/** The line was drawn again: its bodies are new, so the trail reads them again. */
export function treeRedrawn(): void {
  redrawn.forEach(listener => listener());
  listeners.forEach(listener => listener());
}

/** The nearest drawn body whose AST path encloses this body. */
export function enclosingBody(region: FactshiftRegion, byId: ReadonlyMap<string, FactshiftRegion>): FactshiftRegion | undefined {
  const path = region.id.split(":").slice(0, -1);
  while (path.length > 1) {
    path.pop();
    const parent = byId.get(path.join(":") + ":definition");
    if (parent?.fold && !parent.empty) return parent;
  }
}

/** The empty id is the whole line. A visit follows the reader, even across siblings. */
export class BodyVisits {
  private line = "";
  private stops = [""];
  private cursor = 0;

  observe(line: string, id: string, bodies: ReadonlySet<string>): void {
    if (line !== this.line || (id && !bodies.has(id)) || !bodies.size) {
      this.line = line;
      this.stops = [""];
      this.cursor = 0;
    }
    if (id && !bodies.has(id)) return;
    const keep = (stop: string) => !stop || bodies.has(stop);
    const previous = this.stops[this.cursor];
    const before = this.stops.slice(0, this.cursor).filter(keep);
    const after = this.stops.slice(this.cursor + 1).filter(keep);
    if (id !== previous) {
      if (keep(previous)) before.push(previous);
      after.length = 0;
    }
    const past = before.filter((stop, i) => stop !== (before[i + 1] ?? id)).slice(-32);
    this.stops = [...past, id, ...after.filter((stop, i) => stop !== (after[i - 1] ?? id))];
    this.cursor = past.length;
  }

  peek(by: -1 | 1): string | undefined {
    return this.stops[this.cursor + by];
  }

  step(by: -1 | 1): string | undefined {
    const target = this.peek(by);
    if (target !== undefined) this.cursor += by;
    return target;
  }
}

// Which body the camera frames, so the trail can say where in the line's tree
// a reader is. pinch.ts writes it, since every way of framing goes through
// zoomToBox and every way of leaving through resetStageView.
let framed = "";
const listeners = new Set<() => void>();

export const framedRegionId = (): string => framed;

export function setFramedRegion(id: string): void {
  if (id === framed) return;
  framed = id;
  listeners.forEach(listener => listener());
}

export function onFramedRegion(listener: () => void): void {
  listeners.add(listener);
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

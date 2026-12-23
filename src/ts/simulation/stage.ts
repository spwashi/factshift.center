// The stage in the canvas's own units: the part of the canvas home shows
// (simulation/camera.ts). Loose nodes rest on it, the nine marks divide it, and
// a thrown node turns back at its edges, so all of them stay in sight however
// near a line is shown.
import type { Box } from './view/framing'

let seen: Box | null = null

/** Home shows this much of the canvas now; null while there is no camera. */
export const setStage = (box: Box | null): void => { seen = box }

/** The stage: what home shows, or a canvas of this size as it was laid out. */
export const stageOf = (width: number, height: number): Box => seen ?? { x: 0, y: 0, width, height }

/** Everywhere a hand may leave a node: the stage, and the canvas a line is laid out on. A pin is never moved by the camera. */
export function groundOf(width: number, height: number): Box {
  const stage = stageOf(width, height)
  const x = Math.min(0, stage.x)
  const y = Math.min(0, stage.y)
  return { x, y, width: Math.max(width, stage.x + stage.width) - x, height: Math.max(height, stage.y + stage.height) - y }
}

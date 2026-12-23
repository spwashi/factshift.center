// What a patch is cut from. Each cloth is one of the creator's own renders
// (images/cloth.spw), dyed twice: dark for a table of night and pale for one of
// day, so the ink that reads on the table reads on it. What holds a word picks
// its cloth, one for each pair of braces, so a quilt is read the way its line
// is.
import { shareOf, type Holder } from './patchwork.ts'

/** How a line lies on its quilt: on none, on printed cloth, or on plain. */
export const PATCHWORK_LOOKS = ['none', 'print', 'plain'] as const
export type PatchworkLook = typeof PATCHWORK_LOOKS[number]

export const CLOTHS = ['silk', 'honeycomb', 'tile', 'rings', 'roots'] as const
export type Cloth = typeof CLOTHS[number]
/** Dyed for a dark table, or for a pale one. */
export type Dye = 'night' | 'day'

/** Its color from too far off to see what is printed on it, and how much canvas one repeat of the print covers. */
export const CLOTH: Readonly<Record<Cloth, Readonly<Record<Dye, string>> & { repeat: number }>> = {
  silk: { night: '#2c261d', day: '#e8dcc2', repeat: 340 },
  honeycomb: { night: '#342113', day: '#f2d7b0', repeat: 230 },
  tile: { night: '#30291f', day: '#e6dfce', repeat: 200 },
  rings: { night: '#2c2b23', day: '#e2e1d1', repeat: 300 },
  roots: { night: '#18271d', day: '#cedfd3', repeat: 260 },
}

/** The cloth of what is held: cells for what a body has, tiles to choose among, rings laid down year on year for a scene, roots for what a line draws from. */
export const CLOTH_OF: Readonly<Record<Holder, Cloth>> = { line: 'silk', body: 'honeycomb', mode: 'tile', scene: 'rings', concept: 'roots' }

/** The ways a print may be turned, so two patches of one cloth can be told apart: a quarter at a time, either face up. */
export const GRAINS = 8
export const grainOf = (id: string): number => Math.floor(shareOf(id) * GRAINS)
export const grainTransform = (grain: number): string => `rotate(${(grain % 4) * 90 + 7})${grain > 3 ? ' scale(-1 1)' : ''}`

/** A color some of the way to black (below 0) or to white. */
export function toned(hex: string, by: number): string {
  const to = by < 0 ? 0 : 255
  const at = (from: number): string => Math.round(parseInt(hex.slice(from, from + 2), 16) * (1 - Math.abs(by)) + to * Math.abs(by)).toString(16).padStart(2, '0')
  return `#${at(1)}${at(3)}${at(5)}`
}

/** Scraps are plain, in the color of the cloth they were cut beside, no two in a row alike. */
const TONES: Readonly<Record<Dye, readonly number[]>> = { night: [-0.32, -0.12, 0.04, 0.12], day: [-0.1, -0.03, 0.2, 0.44] }
export const scrapColor = (id: string, held: Holder, dye: Dye): string => toned(CLOTH[CLOTH_OF[held]][dye], TONES[dye][Math.floor(shareOf(id) * 4)])

// What a patch is cut from. Each cloth is one of the creator's own renders
// (images/cloth.spw), dyed twice: dark for a table of night and pale for one of
// day, so the ink that reads on the table reads on it. What holds a word picks
// its cloth, one for each pair of braces, so a quilt is read the way its line
// is. A rule can say otherwise: ^node[~]{ =cloth[violet] } (physics-shader.ts),
// and .spw/shaders/swatches.spw gives each of the twelve marks its own.
import { shareOf, type Holder } from './patchwork.ts'

/** How a line lies on its quilt: on none, on printed cloth, on plain, or on the paper it would be cut from. */
export const PATCHWORK_LOOKS = ['none', 'print', 'plain', 'pattern'] as const
export type PatchworkLook = typeof PATCHWORK_LOOKS[number]

/** In the order of their squares in the strip of swatches (images/cloths.webp). The braces pick from the first five. */
export const CLOTHS = ['silk', 'honeycomb', 'tile', 'rings', 'roots', 'leaf', 'scales', 'lacquer', 'wing', 'amber', 'pearl', 'violet'] as const
export type Cloth = typeof CLOTHS[number]
/** Dyed for a dark table, or for a pale one. */
export type Dye = 'night' | 'day'

/** What it is, its color from too far off to see the print, and how much canvas one repeat of the print covers. */
export const CLOTH: Readonly<Record<Cloth, Readonly<Record<Dye, string>> & { says: string; repeat: number }>> = {
  silk: { says: 'raw silk, not yet woven', night: '#2c271c', day: '#e8ddc4', repeat: 340 },
  honeycomb: { says: 'honeycomb, some cells capped', night: '#3a2109', day: '#f6dcb4', repeat: 230 },
  tile: { says: 'glazed tile, its lines drawn by sound', night: '#0f2d2c', day: '#cae6e5', repeat: 200 },
  rings: { says: 'mineral rings, each farther from the last by the same ratio', night: '#1b2936', day: '#d3e2ef', repeat: 300 },
  roots: { says: 'fungus threads through soil', night: '#122e22', day: '#cbe8d9', repeat: 260 },
  leaf: { says: 'the skin of a leaf, close', night: '#1e2d12', day: '#d7e6c6', repeat: 260 },
  scales: { says: 'butterfly scales, whose color is where you stand', night: '#032c3a', day: '#c3e6f5', repeat: 240 },
  lacquer: { says: 'lacquer sanded back through its layers', night: '#401b18', day: '#fbd6ca', repeat: 320 },
  wing: { says: 'cicada wings, one over another', night: '#2b2814', day: '#e2e2c7', repeat: 300 },
  amber: { says: 'amber, with bubbles held in it', night: '#421b02', day: '#fed8b3', repeat: 280 },
  pearl: { says: 'the inside of an oyster shell', night: '#252926', day: '#dde1dd', repeat: 300 },
  violet: { says: 'pale threads on violet, almost empty', night: '#2f203b', day: '#e9d8f6', repeat: 300 },
}

/** The cloth of what is held: cells for what a body has, tiles to choose among, rings laid down year on year for a scene, roots for what a line draws from. */
export const CLOTH_OF: Readonly<Record<Holder, Cloth>> = { line: 'silk', body: 'honeycomb', mode: 'tile', scene: 'rings', concept: 'roots' }
/** And why, in a few words, for whoever asks a patch. */
export const HELD_SAYS: Readonly<Record<Holder, string>> = { line: 'it stands in the open', body: 'a body holds it', mode: 'it is one of a set', scene: 'it is a scene', concept: 'it is a concept' }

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
export const scrapColor = (id: string, cloth: Cloth, dye: Dye): string => toned(CLOTH[cloth][dye], TONES[dye][Math.floor(shareOf(id) * 4)])
/** The label a container's own words stand on: the same cloth, plain, a step further from their ink. */
export const labelColor = (cloth: Cloth, dye: Dye): string => toned(CLOTH[cloth][dye], dye === 'night' ? -0.22 : 0.3)

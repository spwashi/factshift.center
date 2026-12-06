// Expression- and device-aware coloring for held lines and prompt marks.
//
// Maps canonical Spw operators, operational particle heads (#>, #:, #!, ~#),
// compound bond joins (~ ^ & @), references (@name, ~"..."), and valence
// charges (boon/bane/bone/bonk/honk) onto the canvas's 13-slot `--node-color-*`
// palette without breaking the classic uniform `role` reading.
//
// Palette indices match `src/js/modes/spw/operators.ts` and `workbench-runtime.ts`.
// Pure: imports only `slotHash` from the vendored browser reader.
import { slotHash } from '../../js/vendor/spw-reader/reader.min.js'

export type PaletteMode = 'operator' | 'role' | 'resonance'
export type ContrastMode = 'auto' | 'normal' | 'high'

export const PALETTE_MODES: readonly PaletteMode[] = ['operator', 'role', 'resonance']
export const CONTRAST_MODES: readonly ContrastMode[] = ['auto', 'normal', 'high']

export const isPaletteMode = (value: string): value is PaletteMode =>
  (PALETTE_MODES as readonly string[]).includes(value)

export const isContrastMode = (value: string): value is ContrastMode =>
  (CONTRAST_MODES as readonly string[]).includes(value)

/** Canonical operator sigil → `--node-color-*` index (0–12). */
export const SIGIL_COLORINDEX: Readonly<Record<string, number>> = Object.freeze({
  '~': 12, // potential — slate blue
  '?': 9,  // wonder — violet
  '!': 3,  // action — teal
  '*': 4,  // value — gold
  '.': 0,  // ground — sand
  '^': 6,  // ascension / integration — amber
  '#': 8,  // vibration — olive
  '@': 7,  // perspective — rose
  '&': 11, // subject — ochre
  '=': 2,  // configuration / binding — terracotta
  '%': 10, // measure — chartreuse
  '$': 5,  // substrate — indigo
})

/** Canonical operator sigil → prompt CSS class modifier (`--spw-op-<type>`). */
export const SIGIL_TYPE: Readonly<Record<string, string>> = Object.freeze({
  '~': 'potential',
  '?': 'wonder',
  '!': 'action',
  '*': 'value',
  '.': 'ground',
  '^': 'integration',
  '#': 'vibration',
  '@': 'perspective',
  '&': 'subject',
  '=': 'binding',
  '%': 'normalize',
  '$': 'substrate',
})

/** Operational particle multi-character heads (`#>`, `#:`, `#!`, `~#`). */
export const PARTICLE_HEAD_COLORINDEX: Readonly<Record<string, number>> = Object.freeze({
  '#>': 8,  // anchor / vibration
  '#:': 9,  // lens / facet annotation
  '#!': 3,  // directive / action
  '~#': 12, // quiet claim / potential annotation
  '~>': 12, // relay
  '->': 3,  // flow / arrow
})

/** Valence charge tokens → `--node-color-*` index (aligned with `VALENCE_META`). */
export const VALENCE_COLORINDEX: Readonly<Record<string, number>> = Object.freeze({
  boon: 3,
  bane: 1,
  bone: 6,
  bonk: 10,
  honk: 8,
  boof: 5,
  lore: 4,
})

/** Compound bond names → `--node-color-*` index. */
export const BOND_COLORINDEX: Readonly<Record<string, number>> = Object.freeze({
  potential: 12,
  ascension: 6,
  subject: 11,
  perspective: 7,
})

// Curated subset of high-legibility indices for resonance hashing (skip muted slate 1).
const RESONANCE_SLOTS = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

/** Extract the operational particle prefix (`#>`, `#:`, `#!`, `~#`) or leading sigil of a word. */
export function leadingMarkOf(text: string): string {
  const trimmed = String(text ?? '').trim()
  if (!trimmed) return ''
  for (const head of ['#>','#:','#!','~#']) {
    if (trimmed.startsWith(head)) return head
  }
  const first = trimmed[0]
  return first && first in SIGIL_COLORINDEX ? first : ''
}

/** Palette index for a single operator sigil or operational particle head, or null when bare. */
export function markColorIndex(mark: string): number | null {
  const trimmed = String(mark ?? '').trim()
  if (!trimmed) return null
  if (trimmed in PARTICLE_HEAD_COLORINDEX) return PARTICLE_HEAD_COLORINDEX[trimmed]
  const first = trimmed[0]
  return first in SIGIL_COLORINDEX ? SIGIL_COLORINDEX[first] : null
}

/** Prompt operator-type token for a mark prefix (`potential`, `wonder`, `action`, …), or ''. */
export function markToneType(mark: string): string {
  const trimmed = String(mark ?? '').trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('#>')) return 'vibration'
  if (trimmed.startsWith('#:')) return 'wonder'
  if (trimmed.startsWith('#!')) return 'action'
  if (trimmed.startsWith('~#')) return 'potential'
  return SIGIL_TYPE[trimmed[0]] ?? ''
}

/** Palette index for a valence charge phrase (e.g. `boon`, `bane bone`). */
export function chargeColorIndex(charge: string, mode: PaletteMode = 'operator'): number {
  if (mode === 'role') return 11
  const tokens = String(charge ?? '').toLowerCase().match(/[a-z]+/g) ?? []
  for (const token of tokens) {
    if (token in VALENCE_COLORINDEX) return VALENCE_COLORINDEX[token]
  }
  return 11
}

/** Deterministic palette index derived from a line's structural `slotHash`. */
export function resonanceColorIndex(source: string): number {
  const trimmed = String(source ?? '').trim()
  if (!trimmed) return 4
  const hashed = slotHash(trimmed)
  const head = hashed.vector[0] ?? 0
  const tail = hashed.vector[1] ?? 0
  const mixed = Math.abs(Math.round((head * 11 + tail * 7) * 1000))
  return RESONANCE_SLOTS[mixed % RESONANCE_SLOTS.length]
}

/** Palette index for a line's word node. */
export function wordColorIndex(
  word: string,
  charge = '',
  mode: PaletteMode = 'operator',
  sourceForHash = '',
): number {
  if (mode === 'role') return 4
  if (mode === 'resonance') {
    const byMark = markColorIndex(leadingMarkOf(word))
    if (byMark !== null && !sourceForHash) return byMark
    return resonanceColorIndex(sourceForHash || word)
  }
  const lead = leadingMarkOf(word)
  const byMark = markColorIndex(lead)
  if (byMark !== null) return byMark
  const valence = chargeColorIndex(charge, 'operator')
  if (charge.trim() && valence !== 11) return valence
  const bareValence = VALENCE_COLORINDEX[String(word ?? '').trim().toLowerCase()]
  if (bareValence !== undefined) return bareValence
  return 4
}

/** Palette index for a side-seated mark (`before` / `after`) and its tether. */
export function sideMarkColorIndex(mark: string, mode: PaletteMode = 'operator'): number {
  if (mode === 'role') return 5
  return markColorIndex(mark) ?? 5
}

/** Palette index for a compound bond link (`~`, `^`, `&`, `@`). */
export function bondColorIndex(bond: string, mode: PaletteMode = 'operator'): number {
  if (mode === 'role') return 5
  return BOND_COLORINDEX[bond] ?? 5
}

/** Palette index for a body part or list item. */
export function partColorIndex(partText: string, formKind?: string, mode: PaletteMode = 'operator'): number {
  if (mode === 'role') return formKind === 'reference' ? 8 : 6
  const trimmed = String(partText ?? '').trim()
  if (formKind === 'reference' || /^~["'`]/.test(trimmed) || /^~#/.test(trimmed)) return 12
  if (/^@[\p{L}\p{N}_]/u.test(trimmed)) return 7
  const byMark = markColorIndex(leadingMarkOf(trimmed))
  if (byMark !== null) return byMark
  if (mode === 'resonance' && trimmed) {
    return resonanceColorIndex(trimmed)
  }
  if (formKind === 'entry') return 0
  if (formKind === 'tags') return 8
  if (formKind === 'scalar') return 10
  return 6
}

/** Palette index for a standalone value statement (`reference`, `scalar`, `entry`, `tags`, `prose`). */
export function valueColorIndex(text: string, formKind: string, mode: PaletteMode = 'operator'): number {
  if (mode === 'role') return formKind === 'reference' ? 8 : 4
  if (formKind === 'reference') return text.trim().startsWith('@') ? 7 : 12
  if (formKind === 'scalar') return 10
  if (formKind === 'entry') return 0
  if (formKind === 'tags') return 8
  const byMark = markColorIndex(leadingMarkOf(text))
  if (byMark !== null) return byMark
  return mode === 'resonance' ? resonanceColorIndex(text) : 4
}

/** Subtle CSS stroke/fill tint for a word's `{ }` body region echoing its operator color. */
export function bodyRegionColors(
  word: string,
  mode: PaletteMode = 'operator',
  sourceForHash = '',
): { fill: string; stroke: string } | null {
  if (mode === 'role') return null
  const lead = leadingMarkOf(word)
  if (mode === 'operator' && !lead) return null
  const index = wordColorIndex(word, '', mode, sourceForHash)
  return {
    fill: `color-mix(in oklab, var(--node-color-${index}) 6%, rgba(245, 222, 179, 0.02))`,
    stroke: `color-mix(in oklab, var(--node-color-${index}) 46%, rgba(245, 222, 179, 0.22))`,
  }
}

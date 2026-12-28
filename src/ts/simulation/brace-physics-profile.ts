// Pure brace, local-law, and document-field physics profiles for factshift.center.
//
// Single source of truth connecting Spw notation semantics to d3 simulation
// physics across particles.ts, local-forces.ts, and document-field.ts:
//   - [ ] mode collar: rigid, higher dipole pull (1.25x)
//   - { } body well:   balanced ground pull (1.00x)
//   - ( ) scene sleeve: viscoelastic airy pull (0.78x)
//   - < > concept rim:  open resonant reach (0.68x)
//
// Pure: zero DOM imports, safe for headless Node tests.

export type BracePairKey = '[' | '{' | '(' | '<'

export interface BracePairProfile {
  readonly key: BracePairKey
  readonly pair: '[]' | '{}' | '()' | '<>'
  readonly role: 'mode' | 'body' | 'scene' | 'concept'
  /** Dipole attraction multiplier relative to { } ground well. */
  readonly stiffness: number
  /** Minimum separation clearance (px) between opener and closer particles. */
  readonly nearestPx: number
  /** Derived mass boost contributed to a document-field disc per container. */
  readonly fieldWeight: number
  readonly says: string
}

export const BRACE_PAIR_PROFILES: Readonly<Record<BracePairKey, BracePairProfile>> = Object.freeze({
  '[': { key: '[', pair: '[]', role: 'mode', stiffness: 1.25, nearestPx: 20, fieldWeight: 0.14, says: 'rigid collar bound tightly to its word' },
  '{': { key: '{', pair: '{}', role: 'body', stiffness: 1.0, nearestPx: 24, fieldWeight: 0.24, says: 'balanced well holding its parts' },
  '(': { key: '(', pair: '()', role: 'scene', stiffness: 0.78, nearestPx: 28, fieldWeight: 0.18, says: 'viscoelastic sleeve breathing around the reading' },
  '<': { key: '<', pair: '<>', role: 'concept', stiffness: 0.68, nearestPx: 32, fieldWeight: 0.22, says: 'open resonant rim reaching outward' },
})

/** Resolve a particle opener's brace profile from its glyph or fallback to `{`. */
export function braceProfileOf(name: string | undefined): BracePairProfile {
  const lead = (name ?? '').trim().charAt(0) as BracePairKey
  return BRACE_PAIR_PROFILES[lead] ?? BRACE_PAIR_PROFILES['{']
}

export interface LocalLawProfile {
  readonly mark: string
  readonly name: string
  readonly says: string
}

export const LOCAL_LAW_PROFILES: readonly LocalLawProfile[] = Object.freeze([
  { mark: '.', name: 'ground', says: 'members settle toward the body floor' },
  { mark: '^', name: 'ascension', says: 'members lift toward the title' },
  { mark: '*', name: 'value', says: 'members carry weight and hold place' },
  { mark: '~', name: 'potential', says: 'members loosen their seats and drift' },
  { mark: '=', name: 'config', says: 'members grip their seats twice as firmly' },
  { mark: '@', name: 'perspective', says: 'members gather toward the body middle' },
  { mark: '?', name: 'wonder', says: 'members open away from the body middle' },
  { mark: '!', name: 'action', says: 'members make room among themselves' },
  { mark: '%', name: 'measure', says: 'members level onto one horizontal row' },
  { mark: '#', name: 'resonance', says: 'members settle onto a shared ring radius' },
  { mark: '&', name: 'subject', says: 'members draw together toward shared focus' },
  { mark: '$', name: 'substrate', says: 'members settle softly with dampened weight' },
])

export type FieldLensKey = 'topology' | 'altitude' | 'cadence' | 'resonance'

export interface FieldLensProfile {
  readonly id: FieldLensKey
  readonly sigil: '@'
  readonly label: string
  readonly says: string
}

export const FIELD_LENS_PROFILES: Readonly<Record<FieldLensKey, FieldLensProfile>> = Object.freeze({
  topology: { id: 'topology', sigil: '@', label: '@topology', says: 'citation hubs pull neighbors inward; uncited notes drift to the rim' },
  altitude: { id: 'altitude', sigil: '@', label: '@altitude', says: 'operators stratify vertically: ground/substrate low, wonder/projection aloft' },
  cadence: { id: 'cadence', sigil: '@', label: '@cadence', says: 'soft left-to-right reading spine bent vertically by cross-references' },
  resonance: { id: 'resonance', sigil: '@', label: '@resonance', says: 'shared vocabulary and lenses gather across distant frames' },
})

// Pure Spw-native control grammar, cognitive-arc taxonomy, and posture tables
// for factshift.center (#look-tray, #node-card-feel, #document-nav).
//
// Every control carries one Spw operator sigil matching its role in .spw
// settings documents:
//   ^   holistic posture (multi-axis preset)
//   =   discrete structural or appearance configuration
//   %   continuous or stepped physical magnitude
//   ~   potential / gesture / open-field flow
//   @   perspective / interpretive lens or scene atmosphere
//   {}  brace / container representation and local law
//   .   neutral ground / reset
//
// Pure: zero DOM imports, safe for headless Node tests and all UI panels.
import type { Look } from '../simulation/view/looks.ts'
import type { InertiaMode } from '../simulation/inertia-modes.js'
import type { SceneWord } from '../memory/settings-doc.ts'

export type SpwSigil = '^' | '=' | '%' | '~' | '@' | '!' | '{}' | '.' | '>'
export type ControlArc = 'posture' | 'axis' | 'fine' | 'detour'
export type ControlDomain = 'appearance' | 'brace' | 'layout' | 'physics' | 'document'

export interface SpwControlDescriptor {
  readonly id: string
  readonly sigil: SpwSigil
  readonly key: string
  readonly arc: ControlArc
  readonly domain: ControlDomain
  readonly says: string
}

/** Format a control's Spw-native label (`=frame`, `%spacing`, `@scene`, `{} braces`). */
export function formatSpwLabel(sigil: SpwSigil, key: string): string {
  return sigil === '{}' ? `{} ${key}` : `${sigil}${key}`
}

export const CONTROL_DESCRIPTORS: Readonly<Record<string, SpwControlDescriptor>> = Object.freeze({
  // Appearance & stage
  frame: { id: 'frame', sigil: '=', key: 'frame', arc: 'axis', domain: 'appearance', says: 'Canvas edge and frame bezel' },
  slips: { id: 'slips', sigil: '=', key: 'nodes', arc: 'axis', domain: 'appearance', says: 'Optical disc, veil, film, or paper surface' },
  palette: { id: 'palette', sigil: '=', key: 'palette', arc: 'axis', domain: 'appearance', says: 'Operator, role, or slot-hash resonance color' },
  contrast: { id: 'contrast', sigil: '=', key: 'contrast', arc: 'axis', domain: 'appearance', says: 'Stroke and border contrast emphasis' },
  pinch: { id: 'pinch', sigil: '~', key: 'pinch', arc: 'axis', domain: 'appearance', says: 'Continuous scale vs. octave jump pinch' },
  edges: { id: 'edges', sigil: '=', key: 'edges', arc: 'fine', domain: 'appearance', says: 'Connection ink, brass wire, or stitch' },
  type: { id: 'type', sigil: '=', key: 'type', arc: 'fine', domain: 'appearance', says: 'Monospace notation or book serif' },
  marks: { id: 'marks', sigil: '=', key: 'marks', arc: 'fine', domain: 'appearance', says: 'Sigil letters, engraved figures, or words' },
  patchwork: { id: 'patchwork', sigil: '=', key: 'patchwork', arc: 'detour', domain: 'appearance', says: 'Optional cloth patchwork behind words' },
  lines: { id: 'lines', sigil: '=', key: 'lines', arc: 'detour', domain: 'appearance', says: 'Optional raked table ground lines' },

  // Brace & layout reading
  layout: { id: 'layout', sigil: '=', key: 'layout', arc: 'fine', domain: 'layout', says: 'Auto, typeset, stack, row, or compact geometry' },
  scale: { id: 'scale', sigil: '=', key: 'scale', arc: 'fine', domain: 'layout', says: 'Proportional node and container breathing room' },
  braces: { id: 'braces', sigil: '{}', key: 'braces', arc: 'fine', domain: 'brace', says: 'Container boxes vs. dipole brace particles' },
  depth: { id: 'depth', sigil: '=', key: 'depth', arc: 'fine', domain: 'brace', says: 'How many body levels unfold by default' },
  labels: { id: 'labels', sigil: '=', key: 'labels', arc: 'fine', domain: 'brace', says: 'Show or quiet container rim labels' },
  boxCue: { id: 'boxCue', sigil: '{}', key: 'box-cue', arc: 'fine', domain: 'brace', says: 'How an owner connects to its container box' },

  // Physics & forces
  spacing: { id: 'spacing', sigil: '%', key: 'spacing', arc: 'axis', domain: 'physics', says: 'How strongly nodes push apart (charge)' },
  flow: { id: 'flow', sigil: '%', key: 'flow', arc: 'axis', domain: 'physics', says: 'How quickly motion damps (velocityDecay)' },
  gather: { id: 'gather', sigil: '%', key: 'gather', arc: 'axis', domain: 'physics', says: 'Pull toward stage center (centerStrength)' },
  ties: { id: 'ties', sigil: '%', key: 'ties', arc: 'axis', domain: 'physics', says: 'Spring stiffness along links (linkPull)' },
  scene: { id: 'scene', sigil: '@', key: 'scene', arc: 'axis', domain: 'physics', says: 'Operator atmosphere and cohesion scale' },
  inertia: { id: 'inertia', sigil: '=', key: 'inertia', arc: 'axis', domain: 'physics', says: 'Axis damping for written reading order' },
  nested: { id: 'nested', sigil: '%', key: 'nested', arc: 'fine', domain: 'brace', says: 'Strength kept inside nested bodies' },
  references: { id: 'references', sigil: '~', key: 'refs', arc: 'fine', domain: 'physics', says: 'How @name and ~#anchor ties draw or pull' },

  // Document field
  fieldLens: { id: 'fieldLens', sigil: '@', key: 'lens', arc: 'axis', domain: 'document', says: 'Interpretive d3 physics lens for multi-line files' },
  fieldTension: { id: 'fieldTension', sigil: '%', key: 'tension', arc: 'axis', domain: 'document', says: 'Continuous blend from written order to semantic field' },
})

export interface LookPosture {
  readonly id: 'bench' | 'veil' | 'typeset'
  readonly sigil: SpwSigil
  readonly key: string
  readonly label: string
  readonly title: string
  readonly patch: Partial<Look>
}

export const LOOK_POSTURES: readonly LookPosture[] = Object.freeze([
  {
    id: 'bench',
    sigil: '^',
    key: 'bench',
    label: 'Optical bench',
    title: 'Neutral grey optical bench in an oxblood frame with round translucent lenses',
    patch: { table: 'bench', frame: 'mat', slips: 'disc', edges: 'ink', patchwork: 'none', lines: 'smooth', layout: 'auto', type: 'mono' },
  },
  {
    id: 'veil',
    sigil: '^',
    key: 'veil',
    label: 'Veil',
    title: 'Dim resting labels on the optical bench so brace contours and ties lead',
    patch: { table: 'bench', frame: 'mat', slips: 'veil', edges: 'ink', patchwork: 'none', lines: 'smooth', layout: 'auto' },
  },
  {
    id: 'typeset',
    sigil: '^',
    key: 'typeset',
    label: 'Typeset',
    title: 'Editorial typeset reading on the neutral ground',
    patch: { table: 'bench', frame: 'open', slips: 'film', edges: 'ink', patchwork: 'none', lines: 'smooth', layout: 'typeset', type: 'book' },
  },
])

export interface FeelPosture {
  readonly id: 'field' | 'hush' | 'crisp' | 'lively'
  readonly sigil: SpwSigil
  readonly key: string
  readonly title: string
  readonly charge: number
  readonly velocityDecay: number
  readonly centerStrength: number
  readonly linkScale: number
  readonly scene: SceneWord
  readonly inertia: InertiaMode
}

export const FEEL_POSTURES: readonly FeelPosture[] = Object.freeze([
  {
    id: 'field',
    sigil: '~',
    key: 'field',
    title: 'Balanced optical field — even flow, calm spacing, natural ties',
    charge: -30,
    velocityDecay: 0.52,
    centerStrength: 0.05,
    linkScale: 1,
    scene: 'field',
    inertia: 'role',
  },
  {
    id: 'hush',
    sigil: '.',
    key: 'hush',
    title: 'Quiet & settled — high damping, soft push, gentle hold for close reading',
    charge: -15,
    velocityDecay: 0.7,
    centerStrength: 0.05,
    linkScale: 0.5,
    scene: 'hush',
    inertia: 'rows',
  },
  {
    id: 'crisp',
    sigil: '=',
    key: 'crisp',
    title: 'Crisp & structural — taut springs, firm hold, disciplined axis alignment',
    charge: -30,
    velocityDecay: 0.7,
    centerStrength: 0.2,
    linkScale: 2,
    scene: 'parlour',
    inertia: 'role',
  },
  {
    id: 'lively',
    sigil: '!',
    key: 'lively',
    title: 'Open & kinetic — wide spacing, gliding flow, expressive operator motion',
    charge: -100,
    velocityDecay: 0.35,
    centerStrength: 0.02,
    linkScale: 1,
    scene: 'hall',
    inertia: 'off',
  },
])

// Configurable Spw settings expressions and `.spw` documents for factshift.center.
//
// Backed directly by the workbench reader's `spw.settings-line/1` contract
// (`readSettingsLine`, `writeSettingsLine`), so both single-line settings:
//
//   ^canvas{ =scene[parlour] =spacing[wide] =palette[operator] =layout[auto] }
//   ^canvas{ %charge[-65] %drag[0.42] %maxCells[96] }
//
// and multi-section `.spw` settings documents with device overrides:
//
//   #:settings
//   ^canvas{ =scene[parlour] =spacing[apart] =flow[even] }
//   ^canvas[phone]{ =layout[stack] =spacing[close] }
//   ^palette{ =palette[resonance] =contrast[high] }
//   ^memory{ %maxCells[96] %maxCost[768] }
//
// parse, validate (reporting unknown words, invalid choices, and clamped
// numbers without silent drops), and round-trip cleanly.
//
// Pure: imports the pinned reader and the canvas settings vocabulary.
import {
  readSettingsLine,
  SETTINGS_LINE_SCHEMA,
  writeSettingsLine,
  type SettingsLine,
  type SettingsProblem,
  type SettingsVocabulary,
} from '../../js/vendor/spw-reader/reader.min.js'
import type { DeviceClass, LayoutMode, LayoutScale } from '../simulation/layout-profile'
import type { ContrastMode, PaletteMode } from '../simulation/expression-palette'
import { INERTIA_MODES, isInertiaMode, type InertiaMode } from '../simulation/inertia-modes.js'
import type { DepthWord } from '../simulation/depth-reach'
import type { ReferenceReading } from '../simulation/references'
import type { MarkLook } from '../simulation/view/slip'
import type { Table } from '../simulation/view/tables.ts'
import type { Face } from '../simulation/view/faces.ts'
import { LOOK_CHOICES } from '../simulation/view/looks.ts'

export const SETTINGS_STORAGE_KEY = 'factshift.settings'
export const SETTINGS_SCHEMA = SETTINGS_LINE_SCHEMA

export type SceneWord = 'field' | 'parlour' | 'hall' | 'carnival' | 'hush'
export type NestedWord = 'alike' | 'softer' | 'faint'
export type LabelsWord = 'shown' | 'hidden'
export type ParticlesWord = 'on' | 'off'
export type SlipsWord = typeof LOOK_CHOICES.slips[number]
export type EdgesWord = typeof LOOK_CHOICES.edges[number]
export type PatchworkWord = typeof LOOK_CHOICES.patchwork[number]
export type LinesWord = typeof LOOK_CHOICES.lines[number]
export type FrameWord = 'open' | 'box' | 'mat'

export const SPACING_STOPS: ReadonlyArray<readonly [word: string, value: number]> = [
  ['huddle', -5],
  ['close', -15],
  ['apart', -30],
  ['wide', -100],
  ['spread', -300],
]

export const FLOW_STOPS: ReadonlyArray<readonly [word: string, value: number]> = [
  ['glide', 0.2],
  ['easy', 0.35],
  ['even', 0.52],
  ['thick', 0.7],
  ['stuck', 0.9],
]

export const GATHER_STOPS: ReadonlyArray<readonly [word: string, value: number]> = [
  ['free', 0],
  ['drift', 0.02],
  ['near', 0.05],
  ['hold', 0.2],
  ['pin', 1],
]

export const TIES_STOPS: ReadonlyArray<readonly [word: string, value: number]> = [
  ['slack', 0.25],
  ['loose', 0.5],
  ['drawn', 1],
  ['taut', 2],
  ['tight', 4],
]

export const SCENE_CHOICES: readonly SceneWord[] = ['field', 'parlour', 'hall', 'carnival', 'hush']
export const LAYOUT_CHOICES: readonly LayoutMode[] = LOOK_CHOICES.layout
export const SCALE_CHOICES: readonly LayoutScale[] = ['close', 'room', 'wide']
export const PALETTE_CHOICES: readonly PaletteMode[] = ['operator', 'role', 'resonance']
export const CONTRAST_CHOICES: readonly ContrastMode[] = ['auto', 'normal', 'high']
export const LABELS_CHOICES: readonly LabelsWord[] = ['shown', 'hidden']
export const PARTICLES_CHOICES: readonly ParticlesWord[] = ['on', 'off']
export const NESTED_CHOICES: readonly NestedWord[] = ['alike', 'softer', 'faint']
// The same words as depth-reach.ts DEPTHS and references.ts REFERENCE_READINGS, typed by them.
export const DEPTH_CHOICES: readonly DepthWord[] = ['all', 'two', 'one']
export const REFERENCES_CHOICES: readonly ReferenceReading[] = ['drawn', 'near', 'hidden']
export const MARKS_CHOICES: readonly MarkLook[] = LOOK_CHOICES.marks
export const TABLE_CHOICES: readonly Table[] = LOOK_CHOICES.table
export const TYPE_CHOICES: readonly Face[] = LOOK_CHOICES.type
export const SLIPS_CHOICES: readonly SlipsWord[] = LOOK_CHOICES.slips
export const PATCHWORK_CHOICES: readonly PatchworkWord[] = LOOK_CHOICES.patchwork
export const LINES_CHOICES: readonly LinesWord[] = LOOK_CHOICES.lines
export const FRAME_CHOICES: readonly FrameWord[] = LOOK_CHOICES.frame

export const SETTINGS_HEADS = new Set([
  'canvas',
  'settings',
  'tune',
  'stage',
  'palette',
  'reading',
  'memory',
  'feel',
])

const DEVICE_SELECTORS = new Set([
  'phone',
  'compact',
  'tablet',
  'mobile',
  'landscape-short',
  'landscape',
  'short',
  'desktop',
  'wide',
  'coarse',
  'touch',
  'fine',
  'pointer',
])

const GENERAL_MODES = new Set(['', 'settings', 'default', 'all', 'base', 'shared'])

/** Canonical host vocabulary for `factshift.center` settings lines & documents. */
export const FACTSHIFT_SETTINGS_VOCAB: SettingsVocabulary = Object.freeze({
  scene: { kind: 'choice', choices: SCENE_CHOICES, marks: ['='], says: 'operator force scene' },
  spacing: { kind: 'choice', choices: SPACING_STOPS.map(s => s[0]), marks: ['='], says: 'repulsion in words' },
  charge: { kind: 'number', range: [-600, 0], marks: ['%'], says: 'node charge force' },
  flow: { kind: 'choice', choices: FLOW_STOPS.map(s => s[0]), marks: ['='], says: 'velocity decay in words' },
  drag: { kind: 'number', range: [0.05, 0.98], marks: ['%'], says: 'velocity decay factor' },
  gather: { kind: 'choice', choices: GATHER_STOPS.map(s => s[0]), marks: ['='], says: 'centering in words' },
  centering: { kind: 'number', range: [0, 1], marks: ['%'], says: 'center pull strength' },
  ties: { kind: 'choice', choices: TIES_STOPS.map(s => s[0]), marks: ['='], says: 'link pull scale in words' },
  linkPull: { kind: 'number', range: [0.1, 6], marks: ['%'], says: 'link pull multiplier' },
  inertia: { kind: 'choice', choices: INERTIA_MODES, marks: ['='], says: 'axis inertia for a held line' },
  labels: { kind: 'choice', choices: LABELS_CHOICES, marks: ['='], says: 'container labels' },
  particles: { kind: 'choice', choices: PARTICLES_CHOICES, marks: ['='], says: 'braces as particles' },
  nested: { kind: 'choice', choices: NESTED_CHOICES, marks: ['='], says: 'nested body force falloff' },
  depth: { kind: 'choice', choices: DEPTH_CHOICES, marks: ['='], says: 'levels of bodies drawn by their parts' },
  references: { kind: 'choice', choices: REFERENCES_CHOICES, marks: ['='], says: 'written references drawn, near or hidden' },
  layout: { kind: 'choice', choices: LAYOUT_CHOICES, marks: ['='], says: 'held line geometry mode' },
  scale: { kind: 'choice', choices: SCALE_CHOICES, marks: ['='], says: 'preferred scale of the layout' },
  palette: { kind: 'choice', choices: PALETTE_CHOICES, marks: ['='], says: 'expression color scheme' },
  contrast: { kind: 'choice', choices: CONTRAST_CHOICES, marks: ['='], says: 'stroke contrast boost' },
  marks: { kind: 'choice', choices: MARKS_CHOICES, marks: ['='], says: 'a mark as its character, its figure or its name' },
  table: { kind: 'choice', choices: TABLE_CHOICES, marks: ['='], says: 'what the line is laid on' },
  type: { kind: 'choice', choices: TYPE_CHOICES, marks: ['='], says: 'the face words are set in' },
  slips: { kind: 'choice', choices: SLIPS_CHOICES, marks: ['='], says: 'round optical discs, structural veil, or rectangular slips' },
  patchwork: { kind: 'choice', choices: PATCHWORK_CHOICES, marks: ['='], says: 'the cloth under the line: none, printed, plain, or the pattern for it' },
  edges: { kind: 'choice', choices: LOOK_CHOICES.edges, marks: ['='], says: 'the material of a connection' },
  lines: { kind: 'choice', choices: LINES_CHOICES, marks: ['='], says: 'the table smooth, or raked with lines that bend around the words' },
  frame: { kind: 'choice', choices: FRAME_CHOICES, marks: ['='], says: 'the edge of the canvas' },
  maxCells: { kind: 'number', range: [8, 256], integer: true, marks: ['%'], says: 'visit register cell cap' },
  maxCost: { kind: 'number', range: [64, 4096], integer: true, marks: ['%'], says: 'visit register cost budget' },
})

export interface CanvasSettings {
  scene: SceneWord
  charge: number
  drag: number
  centering: number
  linkPull: number
  inertia: InertiaMode
  labels: boolean
  particles: boolean
  nested: NestedWord
  depth: DepthWord
  references: ReferenceReading
  layout: LayoutMode
  scale: LayoutScale
  palette: PaletteMode
  contrast: ContrastMode
  marks: MarkLook
  table: Table
  type: Face
  slips: SlipsWord
  patchwork: PatchworkWord
  edges: EdgesWord
  lines: LinesWord
  frame: FrameWord
  maxCells: number
  maxCost: number
}

export const DEFAULT_CANVAS_SETTINGS: Readonly<CanvasSettings> = Object.freeze({
  scene: 'field',
  charge: -30,
  drag: 0.52,
  centering: 0.05,
  linkPull: 1,
  inertia: 'off',
  labels: true,
  particles: false,
  nested: 'alike',
  depth: 'all',
  references: 'drawn',
  layout: 'auto',
  scale: 'room',
  palette: 'operator',
  contrast: 'auto',
  marks: 'letters',
  table: 'bench',
  type: 'mono',
  slips: 'disc',
  patchwork: 'none',
  edges: 'ink',
  lines: 'smooth',
  frame: 'mat',
  maxCells: 64,
  maxCost: 512,
})

export interface SettingsDeviceContext {
  device?: DeviceClass
  coarse?: boolean
}

export interface ParsedSettingsBlock {
  source: string
  head: string
  mode: string
  selector: 'base' | 'device'
  matched: boolean
  parsed: SettingsLine
}

export interface SettingsBlockProblem extends SettingsProblem {
  block: string
}

export interface ParsedSettingsDocument {
  schema: typeof SETTINGS_SCHEMA
  isSettings: boolean
  blocks: ParsedSettingsBlock[]
  appliedBlocks: number
  skippedBlocks: string[]
  patch: Partial<CanvasSettings>
  changedKeys: Array<keyof CanvasSettings>
  problems: SettingsBlockProblem[]
}

const stopValue = (stops: ReadonlyArray<readonly [string, number]>, word: string): number | undefined =>
  stops.find(entry => entry[0] === word)?.[1]

/** Nearest named stop word for a numeric feel value. */
export function nearestStopWord(
  stops: ReadonlyArray<readonly [string, number]>,
  value: number,
): string {
  return stops.reduce((best, stop) =>
    Math.abs(stop[1] - value) < Math.abs(best[1] - value) ? stop : best,
  )[0]
}

const matchesDeviceToken = (mode: string, ctx?: SettingsDeviceContext): boolean => {
  if (!ctx?.device) return false
  const device = ctx.device
  const coarse = Boolean(ctx.coarse)
  const parts = mode.toLowerCase().split(/[|,/\s]+/).map(part => part.trim()).filter(Boolean)
  if (!parts.length) return true
  return parts.some(token => {
    if (token === device) return true
    if (token === 'mobile') return device === 'phone' || device === 'compact'
    if (token === 'tablet') return device === 'compact'
    if (token === 'short' || token === 'landscape') return device === 'landscape-short'
    if (token === 'coarse' || token === 'touch') return coarse
    if (token === 'fine' || token === 'pointer') return !coarse
    return false
  })
}

const isDeviceMode = (mode: string): boolean => {
  const trimmed = mode.trim().toLowerCase()
  if (!trimmed || GENERAL_MODES.has(trimmed)) return false
  const parts = trimmed.split(/[|,/\s]+/).map(part => part.trim()).filter(Boolean)
  return parts.length > 0 && parts.every(part => DEVICE_SELECTORS.has(part))
}

/** Strip line comments (`// ...`) outside quoted strings. */
function stripComments(source: string): string {
  return source
    .split(/\r?\n/)
    .map(raw => {
      const trimmed = raw.trim()
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#>') || trimmed.startsWith('#:')) {
        return ''
      }
      let quote: string | null = null
      for (let i = 0; i < raw.length; i += 1) {
        const ch = raw[i]
        if (quote) {
          if (ch === '\\') i += 1
          else if (ch === quote) quote = null
          continue
        }
        if (ch === '"' || ch === "'" || ch === '`') quote = ch
        else if (ch === '/' && raw[i + 1] === '/') return raw.slice(0, i)
      }
      return raw
    })
    .join('\n')
}

/** Extract top-level braced blocks (`^head[mode]{ ... }`) from a single line or multi-line `.spw` document. */
export function splitSettingsBlocks(source: string): string[] {
  const cleaned = stripComments(source)
  const blocks: string[] = []
  let start = -1
  let depth = 0
  let quote: string | null = null

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]
    if (start < 0) {
      if (/\s/.test(ch)) continue
      start = i
    }
    if (quote) {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{') {
      depth += 1
      continue
    }
    if (ch === '}') {
      depth = Math.max(0, depth - 1)
      if (depth === 0 && start >= 0) {
        const slice = cleaned.slice(start, i + 1).trim()
        if (slice) blocks.push(slice)
        start = -1
      }
      continue
    }
    if (depth === 0 && ch === '\n') {
      const slice = cleaned.slice(start, i).trim()
      if (slice) blocks.push(slice)
      start = -1
    }
  }
  if (start >= 0) {
    const tail = cleaned.slice(start).trim()
    if (tail) blocks.push(tail)
  }
  return blocks
}

const HEAD_RE = /^(?:<>|[.=%@&~^#$*!?])?([a-zA-Z][\w-]*)(?:\[([^\]]*)\])?\s*\{/

/**
 * True when `source` is a settings expression (`^canvas{ ... }`, `^palette{ ... }`, …)
 * or a `.spw` settings document (`#:settings` header or every top-level block is a settings head).
 */
export function isSettingsSource(source: string): boolean {
  const trimmed = String(source ?? '').trim()
  if (!trimmed) return false
  if (/^#:\s*settings\b/im.test(trimmed)) return true
  const blocks = splitSettingsBlocks(trimmed)
  if (!blocks.length) return false
  return blocks.every(block => {
    const match = HEAD_RE.exec(block)
    if (!match) return false
    const head = match[1].toLowerCase()
    if (!SETTINGS_HEADS.has(head)) return false
    // Plain ordinary words like `stage{ seed, water }` without a leading sigil stay
    // ordinary canvas expressions unless marked (^ / = / ~ / %) or containing `=key[val]`.
    const hasMark = /^[.=%@&~^#$*!?]/.test(block)
    const hasSettingTerm = /[=%][a-zA-Z][\w-]*\[/.test(block)
    return hasMark || hasSettingTerm
  })
}

function applyParsedBlock(parsed: SettingsLine, patch: Partial<CanvasSettings>): void {
  // Walk terms in written order so `%charge[-80]` overrides an earlier `=spacing[wide]`
  // and `=spacing[wide]` overrides an earlier `%charge[-80]`.
  for (const term of parsed.terms) {
    const key = term.word
    if (!(key in parsed.values)) continue
    const val = parsed.values[key]
    switch (key) {
      case 'scene':
        patch.scene = val as SceneWord
        break
      case 'spacing': {
        const n = stopValue(SPACING_STOPS, String(val))
        if (n !== undefined) patch.charge = n
        break
      }
      case 'charge':
        if (typeof val === 'number') patch.charge = val
        break
      case 'flow': {
        const n = stopValue(FLOW_STOPS, String(val))
        if (n !== undefined) patch.drag = n
        break
      }
      case 'drag':
        if (typeof val === 'number') patch.drag = val
        break
      case 'gather': {
        const n = stopValue(GATHER_STOPS, String(val))
        if (n !== undefined) patch.centering = n
        break
      }
      case 'centering':
        if (typeof val === 'number') patch.centering = val
        break
      case 'ties': {
        const n = stopValue(TIES_STOPS, String(val))
        if (n !== undefined) patch.linkPull = n
        break
      }
      case 'linkPull':
        if (typeof val === 'number') patch.linkPull = val
        break
      case 'inertia':
        if (isInertiaMode(val)) patch.inertia = val
        break
      case 'labels':
        patch.labels = val === 'shown'
        break
      case 'particles':
        patch.particles = val === 'on'
        break
      case 'nested':
        patch.nested = val as NestedWord
        break
      case 'depth':
        patch.depth = val as DepthWord
        break
      case 'references':
        patch.references = val as ReferenceReading
        break
      case 'layout':
        patch.layout = val as LayoutMode
        break
      case 'scale':
        patch.scale = val as LayoutScale
        break
      case 'palette':
        patch.palette = val as PaletteMode
        break
      case 'contrast':
        patch.contrast = val as ContrastMode
        break
      case 'marks':
        patch.marks = val as MarkLook
        break
      case 'table':
        patch.table = val as Table
        break
      case 'type':
        patch.type = val as Face
        break
      case 'slips':
        patch.slips = val as SlipsWord
        break
      case 'patchwork':
        patch.patchwork = val as PatchworkWord
        break
      case 'edges':
        patch.edges = val as EdgesWord
        break
      case 'lines':
        patch.lines = val as LinesWord
        break
      case 'frame':
        patch.frame = val as FrameWord
        break
      case 'maxCells':
        if (typeof val === 'number') patch.maxCells = Math.round(val)
        break
      case 'maxCost':
        if (typeof val === 'number') patch.maxCost = Math.round(val)
        break
    }
  }
}

/**
 * Parse a single settings expression or multi-section `.spw` settings document.
 * Base blocks apply first; matching device-scoped blocks (e.g. `^canvas[phone]{ ... }`)
 * layer on top. All blocks are validated so problems in inactive device sections
 * are still surfaced honestly.
 */
export function parseSettingsDocument(
  source: string,
  device?: SettingsDeviceContext,
): ParsedSettingsDocument {
  const flagged = isSettingsSource(source)
  const rawBlocks = splitSettingsBlocks(source)
  const blocks: ParsedSettingsBlock[] = []
  const problems: SettingsBlockProblem[] = []
  const skippedBlocks: string[] = []

  for (const raw of rawBlocks) {
    const parsed = readSettingsLine(raw, FACTSHIFT_SETTINGS_VOCAB)
    const headWord = (parsed.head?.word ?? '').toLowerCase()
    const mode = (parsed.head?.mode ?? '').trim()
    const label = parsed.head
      ? `${parsed.head.mark}${parsed.head.word}${mode ? `[${mode}]` : ''}`
      : raw.slice(0, 20)

    const deviceScoped = isDeviceMode(mode)
    const matched = !deviceScoped || matchesDeviceToken(mode, device)
    blocks.push({
      source: raw,
      head: headWord,
      mode,
      selector: deviceScoped ? 'device' : 'base',
      matched,
      parsed,
    })
    for (const problem of parsed.problems) {
      // Ignore `other_mark` noise when someone writes plain `key: value` bindings cleanly.
      if (problem.problem === 'other_mark' && !parsed.terms.find(t => t.start === problem.at)?.mark) continue
      problems.push({ ...problem, block: label })
    }
    if (deviceScoped && !matched) skippedBlocks.push(label)
  }

  const patch: Partial<CanvasSettings> = {}
  const baseBlocks = blocks.filter(block => block.selector === 'base' && block.parsed.head)
  const deviceBlocks = blocks.filter(block => block.selector === 'device' && block.matched && block.parsed.head)
  for (const block of [...baseBlocks, ...deviceBlocks]) {
    applyParsedBlock(block.parsed, patch)
  }
  // An inertia override that loses its device match gives way to the default
  // when the document has no matching or base value for that setting.
  if (patch.inertia === undefined && blocks.some(block => block.parsed.head && isInertiaMode(block.parsed.values.inertia))) {
    patch.inertia = DEFAULT_CANVAS_SETTINGS.inertia
  }

  return {
    schema: SETTINGS_SCHEMA,
    isSettings: flagged,
    blocks,
    appliedBlocks: baseBlocks.length + deviceBlocks.length,
    skippedBlocks,
    patch,
    changedKeys: Object.keys(patch) as Array<keyof CanvasSettings>,
    problems,
  }
}

/** Merge a patch onto a base settings snapshot. */
export function mergeCanvasSettings(
  base: CanvasSettings,
  patch: Partial<CanvasSettings>,
): CanvasSettings {
  return { ...base, ...patch }
}

const exactStop = (stops: ReadonlyArray<readonly [string, number]>, value: number): string | null =>
  stops.find(entry => Math.abs(entry[1] - value) < 1e-6)?.[0] ?? null

/** Format live canvas settings as one canonical `^canvas{ ... }` line via `writeSettingsLine`. */
export function formatCanvasSettingsLine(
  settings: CanvasSettings,
  options: { numeric?: boolean; compact?: boolean; head?: string } = {},
): string {
  const head = options.head ?? '^canvas'
  const numeric = Boolean(options.numeric)
  const compact = Boolean(options.compact)
  const values: Record<string, number | string> = {}

  const add = <K extends keyof CanvasSettings>(key: K, field: string, value: number | string) => {
    if (compact && settings[key] === DEFAULT_CANVAS_SETTINGS[key]) return
    values[field] = value
  }

  add('scene', 'scene', settings.scene)

  const spacing = !numeric ? exactStop(SPACING_STOPS, settings.charge) : null
  if (spacing) add('charge', 'spacing', spacing)
  else add('charge', 'charge', settings.charge)

  const flow = !numeric ? exactStop(FLOW_STOPS, settings.drag) : null
  if (flow) add('drag', 'flow', flow)
  else add('drag', 'drag', settings.drag)

  const gather = !numeric ? exactStop(GATHER_STOPS, settings.centering) : null
  if (gather) add('centering', 'gather', gather)
  else add('centering', 'centering', settings.centering)

  const ties = !numeric ? exactStop(TIES_STOPS, settings.linkPull) : null
  if (ties) add('linkPull', 'ties', ties)
  else add('linkPull', 'linkPull', settings.linkPull)
  add('inertia', 'inertia', settings.inertia)

  add('labels', 'labels', settings.labels ? 'shown' : 'hidden')
  add('particles', 'particles', settings.particles ? 'on' : 'off')
  add('nested', 'nested', settings.nested)
  add('depth', 'depth', settings.depth)
  add('references', 'references', settings.references)
  add('layout', 'layout', settings.layout)
  add('scale', 'scale', settings.scale)
  add('palette', 'palette', settings.palette)
  add('contrast', 'contrast', settings.contrast)
  add('marks', 'marks', settings.marks)
  add('table', 'table', settings.table)
  add('type', 'type', settings.type)
  add('slips', 'slips', settings.slips)
  add('patchwork', 'patchwork', settings.patchwork)
  add('edges', 'edges', settings.edges)
  add('lines', 'lines', settings.lines)
  add('frame', 'frame', settings.frame)
  add('maxCells', 'maxCells', settings.maxCells)
  add('maxCost', 'maxCost', settings.maxCost)

  if (compact && Object.keys(values).length === 0) {
    return writeSettingsLine(head, {
      scene: settings.scene,
      palette: settings.palette,
      layout: settings.layout,
    }, FACTSHIFT_SETTINGS_VOCAB)
  }
  return writeSettingsLine(head, values, FACTSHIFT_SETTINGS_VOCAB)
}

/** Format live canvas settings as a multi-section `.spw` settings document. */
export function formatCanvasSettingsDoc(
  settings: CanvasSettings,
  options: { numeric?: boolean; includeDeviceSample?: boolean } = {},
): string {
  const numeric = Boolean(options.numeric)
  const physics: Record<string, number | string> = { scene: settings.scene }
  const spacing = !numeric ? exactStop(SPACING_STOPS, settings.charge) : null
  physics[spacing ? 'spacing' : 'charge'] = spacing ?? settings.charge
  const flow = !numeric ? exactStop(FLOW_STOPS, settings.drag) : null
  physics[flow ? 'flow' : 'drag'] = flow ?? settings.drag
  const gather = !numeric ? exactStop(GATHER_STOPS, settings.centering) : null
  physics[gather ? 'gather' : 'centering'] = gather ?? settings.centering
  const ties = !numeric ? exactStop(TIES_STOPS, settings.linkPull) : null
  physics[ties ? 'ties' : 'linkPull'] = ties ?? settings.linkPull
  physics.inertia = settings.inertia

  const lines = [
    '#:settings',
    writeSettingsLine('^canvas', physics, FACTSHIFT_SETTINGS_VOCAB),
    writeSettingsLine('^reading', {
      labels: settings.labels ? 'shown' : 'hidden',
      particles: settings.particles ? 'on' : 'off',
      nested: settings.nested,
      depth: settings.depth,
      references: settings.references,
      marks: settings.marks,
      slips: settings.slips,
      frame: settings.frame,
    }, FACTSHIFT_SETTINGS_VOCAB),
    writeSettingsLine('^palette', {
      table: settings.table,
      patchwork: settings.patchwork,
      edges: settings.edges,
      lines: settings.lines,
      type: settings.type,
      palette: settings.palette,
      layout: settings.layout,
      scale: settings.scale,
      contrast: settings.contrast,
    }, FACTSHIFT_SETTINGS_VOCAB),
    writeSettingsLine('^memory', {
      maxCells: settings.maxCells,
      maxCost: settings.maxCost,
    }, FACTSHIFT_SETTINGS_VOCAB),
  ]
  if (options.includeDeviceSample) {
    lines.push('^canvas[phone]{ =layout[stack] =spacing[close] }')
  }
  return lines.join('\n')
}

/** Concise human-readable description of `spw.settings-line/1` problems. */
export function formatSettingsProblems(problems: readonly SettingsBlockProblem[], limit = 3): string {
  if (!problems.length) return ''
  const parts = problems.slice(0, limit).map(issue => {
    switch (issue.problem) {
      case 'unknown_word': return `unknown ${issue.word}`
      case 'not_a_choice': return `${issue.word}: invalid "${issue.written ?? ''}"`
      case 'not_a_number': return `${issue.word}: not a number`
      case 'clamped': return `${issue.word} clamped → ${issue.used}`
      case 'repeated': return `${issue.word} repeated`
      case 'unread': return `unread "${issue.word}"`
      case 'no_line': return `missing { } body`
      default: return `${issue.word}: ${issue.problem}`
    }
  })
  const extra = problems.length > limit ? ` +${problems.length - limit}` : ''
  return `${parts.join(', ')}${extra}`
}

/** Compact receipt listing applied settings fields. */
export function formatSettingsPatch(patch: Partial<CanvasSettings>): string {
  const parts: string[] = []
  if (patch.scene !== undefined) parts.push(`scene ${patch.scene}`)
  if (patch.charge !== undefined) {
    const word = exactStop(SPACING_STOPS, patch.charge)
    parts.push(word ? `spacing ${word}` : `charge ${patch.charge}`)
  }
  if (patch.drag !== undefined) {
    const word = exactStop(FLOW_STOPS, patch.drag)
    parts.push(word ? `flow ${word}` : `drag ${patch.drag}`)
  }
  if (patch.centering !== undefined) {
    const word = exactStop(GATHER_STOPS, patch.centering)
    parts.push(word ? `gather ${word}` : `centering ${patch.centering}`)
  }
  if (patch.linkPull !== undefined) {
    const word = exactStop(TIES_STOPS, patch.linkPull)
    parts.push(word ? `ties ${word}` : `linkPull ${patch.linkPull}`)
  }
  if (patch.inertia !== undefined) parts.push(`inertia ${patch.inertia}`)
  if (patch.labels !== undefined) parts.push(`labels ${patch.labels ? 'shown' : 'hidden'}`)
  if (patch.particles !== undefined) parts.push(`particles ${patch.particles ? 'on' : 'off'}`)
  if (patch.nested !== undefined) parts.push(`nested ${patch.nested}`)
  if (patch.depth !== undefined) parts.push(`depth ${patch.depth}`)
  if (patch.references !== undefined) parts.push(`references ${patch.references}`)
  if (patch.layout !== undefined) parts.push(`layout ${patch.layout}`)
  if (patch.scale !== undefined) parts.push(`scale ${patch.scale}`)
  if (patch.palette !== undefined) parts.push(`palette ${patch.palette}`)
  if (patch.contrast !== undefined) parts.push(`contrast ${patch.contrast}`)
  if (patch.maxCells !== undefined) parts.push(`maxCells ${patch.maxCells}`)
  if (patch.maxCost !== undefined) parts.push(`maxCost ${patch.maxCost}`)
  return parts.join(' · ')
}

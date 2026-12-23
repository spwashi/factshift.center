import type {
  Simulation,
  SimulationLinkDatum,
  SimulationNodeDatum,
} from 'd3'
import type { SourceNormalizeProduct } from '@spwashi/spw-seed'
import type {
  AnyPrecipitate,
  RegisterEvent,
  Resonance,
  RuntimeValence,
  RunSpwOptions,
  RunSpwResult,
} from 'spw-workbench/runtime'

// ── sub-types for FactshiftSimulationNode ────────────────────────

/** Text label rendering configuration */
export interface NodeTextStyle {
  fontSize?: number
  /** Fixed x-offset for label positioning */
  fx?: number
  /** Fixed y-offset for label positioning */
  fy?: number
  color?: string
}

/** Image attachment configuration */
export interface NodeImageConfig {
  href?: string | null
  /** Width over height, of the whole picture */
  ratio?: number
  /** How tall a hand has made it (view/picture.ts) */
  side?: number
}

/** Per-dimension weight vector — the 7 axes of the Factshift model.
 *  Each value is a 0–1 weight controlling that dimension's force influence.
 *
 *  | Index | Key        | Domain   | Action |
 *  |-------|------------|----------|--------|
 *  |   0   | creation   | boon.land| boon   |
 *  |   1   | entropy    | bane.land| bane   |
 *  |   2   | structure  | bone.land| bone   |
 *  |   3   | force      | —        | bonk   |
 *  |   4   | signal     | —        | honk   |
 *  |   5   | absorption | —        | boof   |
 *  |   6   | narrative  | lore.land| lore   |
 */
export interface NodeDimensions {
  creation?: number
  entropy?: number
  structure?: number
  force?: number
  signal?: number
  absorption?: number
  narrative?: number
}

/** Dimensional weight keys */
export type DimensionKey = keyof NodeDimensions

/** Spw structural decomposition — head/body/tail triplet from parser.
 *  Each part can be a single identity string, an object with identity, or an array. */
export interface SpwParts {
  head?: SpwPartItem | SpwPartItem[]
  body?: SpwPartItem | SpwPartItem[]
  tail?: SpwPartItem | SpwPartItem[]
}
export type SpwPartItem = string | { identity?: string } | null | undefined

/** Node interaction callbacks */
export interface NodeCallbacks {
  click?: (event: unknown, node: FactshiftSimulationNode) => unknown
  ondrag?: (event: unknown, node: FactshiftSimulationNode) => unknown
  [key: string]: unknown
}

/** Internal mutable state cached on nodes during rendering/interaction */
export interface NodePrivateState {
  /** Original radius before zoom transform */
  _r?: number
  /** Computed z-depth opacity (0–1) */
  _zOpacity?: number
  /** Computed z-depth scale factor */
  _zScale?: number
  /** Cached private name */
  name?: string
  [key: string]: unknown
}

// ── main node interface ──────────────────────────────────────────

/**
 * A node in the Factshift force simulation.
 *
 * Nodes carry identity, visual presentation, dimensional weights,
 * and interaction state. The 7D `dimensions` object maps to the
 * Factshift domain model (boon/bane/bone/bonk/honk/boof/lore).
 */
export interface FactshiftSimulationNode extends SimulationNodeDatum {
  // ── identity ──────────────────────────────────────────────────
  /** Stable identifier — persisted across reinit cycles */
  id?: string | number
  /** Spw identity string (e.g. "@foo") */
  identity?: string
  /** Display name rendered in the node label */
  name?: string
  /** A [ ] mode drawn as a frame around the node, labelled with the mode */
  frame?: string
  /** The frame's label when not the mode in brackets ("" draws the frame unlabelled) */
  frameTitle?: string
  /** What the node is called on the canvas when not its name: a sentence unquoted, a field's name over its value (line-forms.ts) */
  caption?: string
  /** Wrap the title at spaces, this many characters a line, up to this many lines (attr/title-lines.ts) */
  wrap?: { chars: number; lines: number }
  /** The statement form the node draws when not a line: binding, prose, scalar, set, path, entry, reference, header, tags */
  form?: string
  /** A place the node is drawn back to, wherever it is: a syntax slot's home on the canvas */
  anchor?: { x: number; y: number; strength: number; rise?: number }
  /** The size it is set in, on a page of type (modes/spw/line-typeset.ts) */
  set?: number
  /** A mark's tab: the word it stands against, which edge, and how many tabs are nearer (view/slip.ts) */
  rides?: { on: string; edge: 'before' | 'after'; index: number }
  /** One of a pair of braces read as particles: its partner, its signed charge (+ opens, − closes), its depth (particles.ts) */
  particle?: { pair: string; q: number; depth: number }
  /** Placed by a hand: it stays where it was let go (fx, fy) until thrown or loosened */
  placed?: boolean
  /** Character span [start, end) in the held source line for edit continuity (identity-pins.ts). */
  span?: { start: number; end: number }
  /** Its place in the batch it was sown in, for the moment it appears. */
  sown?: number
  /** Thrown and still travelling (motion.ts). */
  flight?: { vx: number; vy: number }
  /** Following the node in hand, a little behind it (motion.ts). */
  carry?: { x: number; y: number; k: number }
  /** Held by a pin on its word (identity-pins.ts), not by a hand on this node. */
  wordPin?: boolean
  /** A pinned word this line does not say: a faint mark in its place. */
  absent?: boolean
  /**
   * The operator marks that lead a word whose name is shown bare, its marks
   * seated beside it (line-anatomy.ts). Physics and the ring read the mark here.
   * A seat itself is '' so it carries no operator of its own.
   */
  mark?: string
  /** Semantic kind — space-delimited classifier chain
   *  (e.g. "operator + delimiter + conceptual.open", "nominal", "phrasal") */
  kind?: string
  /** MD5 hash of the node's identity for dedup / linking */
  md5?: string

  // ── geometry ──────────────────────────────────────────────────
  /** Circle radius in simulation units */
  r?: number
  /** The factor a physics shader scaled r by, so the next reading starts from the size before it (physics-shader.ts) */
  shaded?: number
  /** How much a physics shader has it show: its title grows with it and below 1 it fades (text.ts, join.ts) */
  salience?: number
  /** How much it weighs in its line, 0 to 1: what it holds, how often it is said (view/weight.ts); the more, the more solid its slip */
  weight?: number
  /** How hard the operators it leads with act on it; 1 is the field (operator-physics.ts) */
  act?: number
  /** How much colour a physics shader has it show, when not its own: 0 grey, 2 twice as vivid (join.ts, shine.scss) */
  vivid?: number
  /** Warm (near) or cool (far), when a physics shader lights it (join.ts, shine.scss) */
  light?: 'warm' | 'cool'
  /** How long it keeps moving while the field is warm (operator-physics.ts) */
  heat?: number
  /** Z-order depth (higher = in front, 0 = default plane) */
  z?: number
  /** How much more or less room a rule has it keep (%room, physics-shader.ts): a word in its line pushes only by a rule */
  room?: number
  /** Per-node charge override for force layout */
  charge?: number
  /** Collision detection radius (defaults to r * 1.3) */
  collisionRadius?: number
  /** Mass — defaults to r² / 400 (area-proportional). Affects F=ma response. */
  mass?: number
  /** Angular velocity in radians/tick — visualized as rotation */
  spin?: number
  /** Accumulated rotation angle in degrees (updated each frame from spin) */
  angle?: number

  // ── visual presentation ───────────────────────────────────────
  /** Direct CSS color override (bypasses colorindex palette) */
  color?: string
  /** Index into the 13-slot color palette (0–12) */
  colorindex?: number
  /** Stroke color for the circle outline */
  stroke?: string
  /** Stroke width in px */
  strokeWidth?: number
  /** Hyperlink URL — makes the node label clickable */
  url?: string

  // ── state ─────────────────────────────────────────────────────
  /** Timestamp of processing pass (0/undefined = unprocessed) */
  processed?: number
  /** Whether this node is in the active selection */
  selected?: boolean

  // ── callbacks ─────────────────────────────────────────────────
  callbacks?: NodeCallbacks
  ondrag?: (event: unknown, node: FactshiftSimulationNode) => unknown
  getUrl?: () => string | undefined

  // ── sub-element config ────────────────────────────────────────
  text?: NodeTextStyle
  image?: NodeImageConfig

  // ── dimensional model ─────────────────────────────────────────
  dimensions?: NodeDimensions

  /** Layer membership tags for multi-layer scene composition */
  layer?: string[]

  // ── spw structure ─────────────────────────────────────────────
  /** Spw head/body/tail decomposition (populated by parser, moved from top-level) */
  parts?: SpwParts

  // ── internal ──────────────────────────────────────────────────
  /** Mutable cache for rendering/interaction state — not serialized */
  private?: NodePrivateState

  [key: string]: unknown
}

/** An edge connecting two simulation nodes */
export interface FactshiftSimulationLink
  extends SimulationLinkDatum<FactshiftSimulationNode> {
  source: string | number | FactshiftSimulationNode
  target: string | number | FactshiftSimulationNode
  /** Link force strength multiplier */
  strength?: number
  /** Color palette index for the edge stroke */
  colorindex?: string | number
  [key: string]: unknown
}

export interface FactshiftRegionEffects {
  /** Velocity multiplier per tick (0 = frozen, 0.5 = heavy drag, 1 = no effect) */
  friction?: number
  /** Override node charge while inside */
  chargeOverride?: number
  /** Max speed (px/tick) while inside */
  velocityCap?: number
  /** Pull strength toward region center (0–1) */
  gravityStrength?: number
  /** Override colorindex for visual zoning */
  colorindex?: number
  /** Angular velocity applied to nodes inside (spin injection) */
  spin?: number
}

export interface FactshiftRegion {
  id: string
  title: string
  x: number
  y: number
  width: number
  height: number
  fill?: string
  stroke?: string
  /** Laid out by the map, not by a hand: no resize corner, no drag (file-map.ts). */
  fixed?: boolean
  effects: FactshiftRegionEffects
  /** The node this region belongs to (a word's { } definition): one line ties them */
  heldBy?: string
  /** A slot its line has not filled: drawn only while a drag could fill it */
  empty?: boolean
  /** Drawn only, to show what a tie reaches: not moved, resized or dropped into */
  outline?: boolean
  /** The relation its tie to heldBy draws (defines when unset) */
  tie?: 'defines' | 'applies' | 'refers'
  /** What the tie's card calls this region (its title when unset) */
  tieName?: string
  /** Its expression's own law: the mark its word leads with, felt only by these members (local-forces.ts) */
  local?: { mark: string; members: string[]; depth: number }
  /** A body that can fold to its braces as written, and whether it is (brace-folds.ts) */
  fold?: { word: string; folded: boolean; members?: string[] }
  /** What its parts are joined by: , ; ~> . */
  join?: string
}

export interface FactshiftRect {
  title: string
  x: number
  y: number
  width?: number
  height?: number
  fill?: string
  calc: (rect: FactshiftRect) => unknown
  [key: string]: unknown
}

/** A complete scene state — snapshot of all renderable elements */
export interface FactshiftRenderScene {
  nodes: FactshiftSimulationNode[]
  edges: FactshiftSimulationLink[]
  rects: FactshiftRect[]
}

export interface FactshiftParameters {
  width?: number
  height?: number
  canzoom?: boolean
  canpan?: boolean
  mode?: string | null
  dataIndex?: number | null
  defaultName?: string
  initialStory?: string
  startPos?: {
    x?: number
    y?: number
  }
  nodes: {
    count?: number
    radiusMultiplier?: number
    [key: string]: unknown
  }
  links: {
    strength?: number
    [key: string]: unknown
  }
  forces: {
    alpha?: number
    alphaTarget?: number
    alphaDecay?: number
    velocityDecay?: number
    /** Which axis each node of the held line holds (simulation/inertia.ts): off, role, rows, columns */
    inertia?: string
    centerStrength?: number
    centerPos?: {
      x?: number
      y?: number
    }
    charge?: number
    _charge?: number
    /** A multiplier on every relation's link pull (1 = each relation's own) */
    linkScale?: number
    boundingBox?: boolean
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface FactshiftValues {
  fx?: Array<number | undefined>
  fy?: Array<number | undefined>
  r?: Array<number | undefined>
  text?: {
    fontSize?: Array<number | undefined>
  }
  [key: string]: unknown
}

export interface FactshiftSuperpower {
  name: string
  intent: number
}

export interface FactshiftCallbacks {
  acknowledgeLonging: (message: string) => void
  arrowRight: () => void
  arrowLeft: () => void
  arrowUp: () => void
  arrowDown: () => void
  onMapMode?: () => void
  onFilterMode?: () => void
  onQueryMode?: () => void
  onDebugMode?: () => void
  [key: string]: unknown
}

/** The 7 dimensional action verbs — one per domain axis.
 *  Each action transforms nodes along its corresponding dimension. */
export interface FactshiftActionSurface {
  /** creation (dim 0) — spawn new nodes */
  boon: (nodeTimeout?: number, nodeCount?: number) => unknown
  /** entropy (dim 1) — dissolve / prune nodes */
  bane: (data?: FactshiftSimulationNode[]) => unknown
  /** structure (dim 2) — crystallize layout */
  bone: () => unknown
  /** force (dim 3) — apply impulse to nodes */
  bonk: (nodes?: FactshiftSimulationNode[]) => unknown
  /** signal (dim 4) — broadcast event across nodes */
  honk: () => unknown
  /** absorption (dim 5) — merge / absorb node data */
  boof: (nodes?: FactshiftSimulationNode[]) => unknown
  /** narrative (dim 6) — attach story / context */
  lore: (nodes?: FactshiftSimulationNode[], context?: string) => unknown
  [key: string]: unknown
}

export interface FactshiftNodeInputSurface {
  refresh: () => void
  read: () => {
    nodes: FactshiftSimulationNode[]
    links: FactshiftSimulationLink[]
  }
  [key: string]: unknown
}

export interface FactshiftNavigationSurface {
  modeOrder: string[]
  initialMode: string | null
  onModeChange: (mode?: string | null, direct?: boolean) => void
  onDataIndexChange: (dataindex: unknown) => void
  [key: string]: unknown
}

export interface FactshiftKeystrokeOption {
  revealOrder?: number
  shortcut?: string
  categories?: string[] | (() => string[])
  /** Verbs of one family share a row; the row shows one and swipes to the others. */
  family?: string
  /** Section label within the expanded family. */
  section?: string
  /** What a press leads to, as a noun or an end state; a function when it changes. */
  title?: string | (() => string)
  /** Listed only while there is something to act on. */
  when?: () => boolean
  /** The indicator: true/false is on/off; a word or number is shown beside the title. */
  state?: () => boolean | string
  /** Returning 'declined' says a question the press asked was answered no, so nothing is reported as done. */
  callback?: () => unknown
  shortcutName?: string
  /** Optional explicit Spw expression for receipts and consequence hints. */
  spw?: string
  [key: string]: unknown
}

export interface FactshiftUiSurface {
  keystrokeOptions: FactshiftKeystrokeOption[]
  keystrokeRevealOrder: number
  minimalism: boolean
  [key: string]: unknown
}

export interface FactshiftMediaSurface {
  sounds: Record<string, () => HTMLAudioElement>
  soundsEnabled: boolean
  playSound: (sound: string) => void
  [key: string]: unknown
}

export interface FactshiftWebSocketSurface {
  container?: (HTMLElement & { ws?: WebSocket | null }) | null
  socket?: WebSocket | null
  [key: string]: unknown
}

export interface FactshiftIntegrationSurface {
  websocket: FactshiftWebSocketSurface
  [key: string]: unknown
}

export interface FactshiftStorageSurface {
  setItem: (key: string, item: unknown, category?: string | null) => void
  getItem: (key: string, category?: string | null) => unknown
  parameterKey?: string
  [key: string]: unknown
}

export interface FactshiftSessionState {
  i: number
  [key: string]: unknown
}

export interface FactshiftSessionSurface {
  site?: string
  state: FactshiftSessionState
  [key: string]: unknown
}

export interface FactshiftOperatorPriming {
  id: 'collapse' | 'observe' | 'resonate' | 'couple'
  operator: '!' | '^' | '~' | '?' | '*' | '=' | '@' | '#' | '.' | '&' | '$' | '%' | '<>'
  label: string
  scaffold: string
  shortcut: string
  shortcutLabel: string
  valence?: RuntimeValence[]
  sticky?: boolean
}

export interface FactshiftSimulationStateSurface {
  instance?: Simulation<FactshiftSimulationNode, FactshiftSimulationLink>
  reinit: () => void
  tick?: () => void
  internalTicker?: () => void
  counter: number
  clearCachedNodes?: () => void
  getNode?: (...args: unknown[]) => FactshiftSimulationNode | undefined
  getNodeImageHref?: (node: FactshiftSimulationNode) => string | undefined
  [key: string]: unknown
}

export interface FactshiftEditorStateSurface {
  element?: HTMLInputElement | HTMLTextAreaElement | null
  selectedNodes: FactshiftSimulationNode[]
  operatorPriming?: FactshiftOperatorPriming | null
  perspectiveMap?: Map<unknown, unknown>
  [key: string]: unknown
}

export interface WorkbenchDiagnostics {
  success: boolean
  tokenCount: number
  errorCount: number
  warningCount: number
  durationMs: number
  lexProfile?: string
}

export interface FactshiftWorkbenchRun {
  at: string
  source: string
  result: RunSpwResult
  precipitates: AnyPrecipitate[]
  events: RegisterEvent[]
  resonances: Resonance[]
  projectionSpw: string
}

export interface FactshiftWorkbenchAdapter {
  parseForDiagnostics(source: string): WorkbenchDiagnostics
  inspectSource(source: string, at: number): SourceNormalizeProduct | undefined
  runPipeline(source: string): RunSpwResult
  runSession(source: string, options?: RunSpwOptions): FactshiftWorkbenchRun
  getLatestRun(): FactshiftWorkbenchRun | null
  summarize(source: string): WorkbenchDiagnostics & {
    registerCount?: number
    partCount?: number
    traceCount?: number
  }
  contours?: import('../memory/contour-memory').ContourMemory
  inferContour?: (source: string, key: string, path?: string) => import('../memory/contour-memory').ContourInference | null
  expandContour?: (
    source: string,
    key: string,
    slot?: import('../memory/contour-memory').ExpansionSlot,
    origin?: { x: number; y: number },
  ) => import('../memory/contour-memory').ContourExpansionResult | null
  reduceContour?: (
    source: string,
    keyOrId: string,
    origin?: { x: number; y: number },
  ) => import('../memory/contour-memory').ContourReductionResult | null
  rememberParts?: (
    parts: readonly import('../../js/vendor/spw-reader/reader.min').CompiledPart[],
    options?: import('spw-workbench/runtime').RememberPartsOptions,
  ) => string[]
  staleParts?: (
    source: string,
    options?: { prefix?: string; path?: string },
  ) => import('spw-workbench/runtime').StalePartEntry[]
  readPart?: (
    partKey: string,
    prefix?: string,
  ) => import('spw-workbench/runtime').RememberedPartView | undefined
  peekRegister?: (key?: string) => import('spw-workbench/runtime').RuntimeValue
  listParts?: (prefix?: string) => string[]
  memoryPressure?: () => import('spw-workbench/runtime').MemoryPressureReport | null
  getMemoryBudget?: () => { maxCost: number; maxCells: number }
  setMemoryBudget?: (next: Partial<{ maxCost: number; maxCells: number }>) => { maxCost: number; maxCells: number }
  settleMemory?: () => import('spw-workbench/runtime').EvictionPlan | null
  snapshotRegisters?: () => import('spw-workbench/runtime').RegisterSnapshot | null
  restoreRegisters?: (snapshot: import('spw-workbench/runtime').RegisterSnapshot) => void
}

export interface FactshiftLegacyAppState {
  sounds: Record<string, () => HTMLAudioElement>
  selectedNodes: FactshiftSimulationNode[]
  modeOrder: string[]
  __session: {
    i: number
  }
  counter: number
  soundsEnabled: boolean
  initialMode: string | null
  keystrokeOptions: FactshiftKeystrokeOption[]
  keystrokeRevealOrder: number
  socket?: WebSocket | null
  setItem: (key: string, item: unknown, category?: string | null) => void
  getItem: (key: string, category?: string | null) => unknown
  playSound: (sound: string) => void
  reinit: () => void
  tick?: () => void
  internalTicker?: () => void
  clearCachedNodes?: () => void
  getNode?: (...args: unknown[]) => FactshiftSimulationNode | undefined
  getNodeImageHref?: (node: FactshiftSimulationNode) => string | undefined
  onModeChange?: (mode?: string | null, direct?: boolean) => void
  onDataIndexChange?: (dataindex: unknown) => void
  parameterKey?: string
  site?: string
  spwEditor?: HTMLInputElement | HTMLTextAreaElement | null
  perspectiveMap?: Map<unknown, unknown>
  simulation?: Simulation<FactshiftSimulationNode, FactshiftSimulationLink>
  minimalism?: boolean
}

export interface FactshiftAppState extends Partial<FactshiftLegacyAppState> {
  parameters: FactshiftParameters
  values: FactshiftValues
  nodes: FactshiftSimulationNode[]
  links: FactshiftSimulationLink[]
  rects: FactshiftRect[]
  regions: FactshiftRegion[]
  callbacks: FactshiftCallbacks
  actions: FactshiftActionSurface
  integration: FactshiftIntegrationSurface
  media: FactshiftMediaSurface
  navigation: FactshiftNavigationSurface
  simulationState: FactshiftSimulationStateSurface
  session: FactshiftSessionSurface
  storage: FactshiftStorageSurface
  ui: FactshiftUiSurface
  nodeInput: FactshiftNodeInputSurface
  editorState: FactshiftEditorStateSurface
  superpower: FactshiftSuperpower
  featuredIdentity?: string
  zoomTransform?: {
    k: number
  }
  workbench?: FactshiftWorkbenchAdapter
  [key: string]: unknown
}

declare global {
  interface Window {
    spwashi: FactshiftAppState
  }
}

export {}

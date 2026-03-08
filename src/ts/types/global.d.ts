import type {
  Simulation,
  SimulationLinkDatum,
  SimulationNodeDatum,
} from 'd3'
import type { RunSpwResult } from 'spw-workbench/runtime'

export interface FactshiftSimulationNode extends SimulationNodeDatum {
  id?: string | number
  identity?: string
  name?: string
  idx?: number
  kind?: string
  md5?: string
  r?: number
  z?: number
  charge?: number
  collisionRadius?: number
  color?: string
  colorindex?: string | number
  stroke?: string
  strokeWidth?: number
  processed?: number
  url?: string
  callbacks?: {
    click?: (event: unknown, node: FactshiftSimulationNode) => unknown
    ondrag?: (event: unknown, node: FactshiftSimulationNode) => unknown
    [key: string]: unknown
  }
  ondrag?: (event: unknown, node: FactshiftSimulationNode) => unknown
  getUrl?: () => string | undefined
  isSelected?: boolean
  text?: {
    fontSize?: number
    fx?: number
    fy?: number
    color?: string
  }
  image?: {
    r?: number
    offsetX?: number
    offsetY?: number
    href?: string | null
  }
  private?: {
    _r?: number
    [key: string]: unknown
  }
  parts?: Record<string, unknown>
  [key: string]: unknown
}

export interface FactshiftSimulationLink
  extends SimulationLinkDatum<FactshiftSimulationNode> {
  source: string | number | FactshiftSimulationNode
  target: string | number | FactshiftSimulationNode
  strength?: number
  colorindex?: string | number
  [key: string]: unknown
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
    centerStrength?: number
    centerPos?: {
      x?: number
      y?: number
    }
    charge?: number
    _charge?: number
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
  [key: string]: unknown
}

export interface FactshiftActionSurface {
  boon: (nodeTimeout?: number, nodeCount?: number) => unknown
  bane: (data?: FactshiftSimulationNode[]) => unknown
  bone: () => unknown
  bonk: (nodes?: FactshiftSimulationNode[]) => unknown
  honk: () => unknown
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
  categories?: string[]
  title?: string
  callback?: () => void
  shortcutName?: string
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

export interface FactshiftWorkbenchAdapter {
  parseForDiagnostics(source: string): WorkbenchDiagnostics
  runPipeline(source: string): RunSpwResult
  summarize(source: string): WorkbenchDiagnostics & {
    registerCount?: number
    traceCount?: number
  }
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

import type {
  Simulation,
  SimulationLinkDatum,
  SimulationNodeDatum,
} from 'd3'
import type { RunSpwResult } from 'spw-workbench/runtime'

export interface FactshiftSimulationNode extends SimulationNodeDatum {
  id?: string
  identity?: string
  kind?: string
  md5?: string
  r?: number
  charge?: number
  collisionRadius?: number
  colorindex?: string | number
  processed?: number
  url?: string
  text?: {
    fontSize?: number
  }
  image?: {
    r?: number
    offsetX?: number
    offsetY?: number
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
  source: string | FactshiftSimulationNode
  target: string | FactshiftSimulationNode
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
  nodes: {
    count?: number
    radiusMultiplier?: number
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

export interface FactshiftAppState {
  parameters: FactshiftParameters
  values: FactshiftValues
  nodes: FactshiftSimulationNode[]
  links: FactshiftSimulationLink[]
  rects: FactshiftRect[]
  counter?: number
  simulation?: Simulation<FactshiftSimulationNode, FactshiftSimulationLink>
  workbench?: FactshiftWorkbenchAdapter
  zoomTransform?: {
    k: number
  }
  callbacks?: {
    acknowledgeLonging?: (message: string) => void
    [key: string]: unknown
  }
  [key: string]: unknown
}

declare global {
  interface Window {
    spwashi: FactshiftAppState
  }
}

export {}

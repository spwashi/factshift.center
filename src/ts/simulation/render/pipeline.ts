import type { Simulation } from 'd3'

import type {
  FactshiftAppState,
  FactshiftRect,
  FactshiftRenderScene,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from '../../types/global'
import { getSpwashiState } from '../../spwashi/state'

import {
  createSimulationFrameRenderer,
  type RenderUpdateManagers,
} from './frame'

type NodeManager = RenderUpdateManagers['node'] & {
  initNodes(
    nodes: FactshiftSimulationNode[],
    isMutable?: boolean
  ): FactshiftSimulationNode[]
}

type EdgeManager = RenderUpdateManagers['edge'] & {
  initLinks(nodes: FactshiftSimulationNode[]): FactshiftSimulationLink[]
}

type RectManager = RenderUpdateManagers['rect'] & {
  initRects(rects: FactshiftRect[]): FactshiftRect[]
}

interface RenderManagers {
  node: NodeManager
  edge: EdgeManager
  rect: RectManager
}

interface SimulationTicker {
  tick: () => void
  internalTicker: () => void
}

export interface SimulationRenderPipeline {
  createScene(state?: FactshiftAppState): FactshiftRenderScene
  bindScene(
    scene: FactshiftRenderScene,
    simulation?: Simulation<FactshiftSimulationNode, FactshiftSimulationLink>
  ): void
  createTicker(
    scene: FactshiftRenderScene,
    simulation?: Simulation<FactshiftSimulationNode, FactshiftSimulationLink>
  ): SimulationTicker
  renderFrame(scene: FactshiftRenderScene): void
}

async function loadRenderManagers(): Promise<RenderManagers> {
  const [{ NODE_MANAGER }, { EDGE_MANAGER }, { RECT_MANAGER }] = await Promise.all([
    import('../../../js/simulation/nodes/nodes.js'),
    import('../../../js/simulation/edges/edges.js'),
    import('../../../js/simulation/rects/rects.js'),
  ])

  return {
    node: NODE_MANAGER as NodeManager,
    edge: EDGE_MANAGER as EdgeManager,
    rect: RECT_MANAGER as RectManager,
  }
}

function getSimulation(
  simulation: Simulation<FactshiftSimulationNode, FactshiftSimulationLink>
    | undefined = getSpwashiState().simulationState.instance
): Simulation<FactshiftSimulationNode, FactshiftSimulationLink> {
  if (!simulation) {
    throw new Error('window.spwashi.simulation is not initialized')
  }

  return simulation
}

export async function createSimulationRenderPipeline(): Promise<SimulationRenderPipeline> {
  const managers = await loadRenderManagers()
  const renderFrame = createSimulationFrameRenderer(managers)

  return {
    createScene(state: FactshiftAppState = getSpwashiState()): FactshiftRenderScene {
      const nodes = managers.node.initNodes(state.nodes)
      const edges = managers.edge.initLinks(nodes)
      const rects = managers.rect.initRects(state.rects)

      return { nodes, edges, rects }
    },
    bindScene(scene, simulation) {
      getSimulation(simulation).nodes(scene.nodes)
    },
    createTicker(scene, simulation) {
      const activeSimulation = getSimulation(simulation)

      const internalTicker = () => {
        const spwashi = getSpwashiState()
        spwashi.simulationState.counter = (spwashi.simulationState.counter ?? 0) + 1
        renderFrame(scene)
      }

      const tick = () => {
        activeSimulation.tick(1)
        internalTicker()
      }

      return { tick, internalTicker }
    },
    renderFrame,
  }
}

import { simulationElements } from '../../../js/simulation/basic.js'

import type {
  FactshiftRect,
  FactshiftRenderScene,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from '../../types/global'

type WrapperSelection = typeof simulationElements.wrapper

export interface RenderUpdateManagers {
  edge: {
    updateLinks(
      wrapper: WrapperSelection,
      links: FactshiftSimulationLink[]
    ): void
  }
  node: {
    updateNodes(
      wrapper: WrapperSelection,
      nodes: FactshiftSimulationNode[]
    ): void
  }
  rect: {
    updateRects(wrapper: WrapperSelection, rects: FactshiftRect[]): void
  }
}

function calculateRects(rects: FactshiftRect[]): void {
  // Rect layout is a pre-pass for the frame, not a separate decoration layer.
  for (const rect of rects) {
    rect.calc(rect)
  }
}

export function createSimulationFrameRenderer(
  managers: RenderUpdateManagers
): (scene: FactshiftRenderScene) => void {
  return scene => {
    calculateRects(scene.rects)
    managers.edge.updateLinks(simulationElements.wrapper, scene.edges)
    managers.node.updateNodes(simulationElements.wrapper, scene.nodes)
    managers.rect.updateRects(simulationElements.wrapper, scene.rects)
  }
}

import { simulationElements } from '../../../js/simulation/basic'
import { getNodeLayerOpacity } from '../../domains/layers'
import { updateRegionRects } from '../../../js/simulation/rects/region-rects'
import { seatTabs } from '../../../js/simulation/nodes/riding'
import { updateQuilt } from '../../../js/simulation/quilt'
import { updateRaked } from '../../../js/simulation/raked'
import { updateFieldHulls } from '../../../js/simulation/field-hulls'
import { getSpwashiState } from '../../spwashi/state'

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
  for (const rect of rects) {
    rect.calc(rect)
  }
}

function applyZEncoding(nodes: FactshiftSimulationNode[]): void {
  for (const node of nodes) {
    const z = node.z ?? 0
    const layerOpacity = getNodeLayerOpacity(node.layer)
    const zOpacity = z === 0 ? 1 : Math.max(0.15, 1 - Math.abs(z) * 0.1)
    node.private ??= {}
    node.private._zOpacity = zOpacity * layerOpacity
    node.private._zScale = z === 0 ? 1 : Math.max(0.3, 1 - Math.abs(z) * 0.08)
  }
}

export function createSimulationFrameRenderer(
  managers: RenderUpdateManagers
): (scene: FactshiftRenderScene) => void {
  return scene => {
    calculateRects(scene.rects)
    applyZEncoding(scene.nodes)
    // The tabs go where their words are, the slips are drawn, and the lines meet the slips' edges.
    seatTabs(scene.nodes)
    managers.node.updateNodes(simulationElements.wrapper, scene.nodes)
    managers.edge.updateLinks(simulationElements.wrapper, scene.edges)
    managers.rect.updateRects(simulationElements.wrapper, scene.rects)
    const regions = getSpwashiState().regions ?? []
    updateRegionRects(simulationElements.wrapper, regions, scene.nodes)
    updateFieldHulls()
    updateQuilt()
    updateRaked()
  }
}

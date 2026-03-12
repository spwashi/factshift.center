import { DIMENSION_NAMES, getSiteConfig, type DimensionName } from './config'

const DOMAIN_LAYER_NAMES = [
  'boon', 'bane', 'bone', 'bonk', 'honk', 'boof', 'lore',
] as const

type LayerName = (typeof DOMAIN_LAYER_NAMES)[number]

const layerVisibility = new Map<string, boolean>()

export function initializeLayers(hostname?: string): void {
  const config = getSiteConfig(hostname)

  for (const name of DOMAIN_LAYER_NAMES) {
    layerVisibility.set(name, true)
  }

  if (config.action && DOMAIN_LAYER_NAMES.includes(config.action as LayerName)) {
    for (const name of DOMAIN_LAYER_NAMES) {
      layerVisibility.set(name, name === config.action)
    }
  }
}

export function isLayerVisible(name: string): boolean {
  return layerVisibility.get(name) ?? true
}

export function toggleLayer(name: string, visible: boolean): void {
  layerVisibility.set(name, visible)
  applyLayerVisibility()
}

export function setAllLayersVisible(visible: boolean): void {
  for (const name of DOMAIN_LAYER_NAMES) {
    layerVisibility.set(name, visible)
  }
  applyLayerVisibility()
}

function applyLayerVisibility(): void {
  for (const [name, visible] of layerVisibility) {
    document.body.classList.toggle(`layer-${name}-hidden`, !visible)
  }
}

export function getNodeLayerOpacity(nodeLayers: string[] | undefined): number {
  if (!nodeLayers || nodeLayers.length === 0) return 1
  const anyVisible = nodeLayers.some(l => isLayerVisible(l))
  return anyVisible ? 1 : 0.15
}

export function getDimensionForLayer(layerName: string): DimensionName | undefined {
  const mapping: Record<string, DimensionName> = {
    boon: 'creation',
    bane: 'entropy',
    bone: 'structure',
    bonk: 'force',
    honk: 'signal',
    boof: 'absorption',
    lore: 'narrative',
  }
  return mapping[layerName]
}

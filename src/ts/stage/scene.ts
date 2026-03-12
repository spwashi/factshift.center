import type {
  FactshiftParameters,
  FactshiftSimulationNode,
} from '../types/global'

export interface StageEvent {
  delay: number
  effect?: () => void
  params?: Partial<FactshiftParameters>
  nodes?: FactshiftSimulationNode[]
}

export interface Scene {
  id: string
  title: string
  events: StageEvent[]
  initialState?: Partial<FactshiftParameters>
  nodes?: FactshiftSimulationNode[]
  layers?: string[]
}

const sceneRegistry = new Map<string, Scene>()

export function registerScene(scene: Scene): void {
  sceneRegistry.set(scene.id, scene)
}

export function getScene(id: string): Scene | undefined {
  return sceneRegistry.get(id)
}

export function getAllScenes(): Scene[] {
  return Array.from(sceneRegistry.values())
}

export function removeScene(id: string): boolean {
  return sceneRegistry.delete(id)
}

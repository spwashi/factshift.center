import md5 from 'md5'
import { getSpwashiState } from '../spwashi/state'
import type {
  FactshiftParameters,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from '../types/global'

interface SavedFrame {
  name: string
  timestamp: number
  parameters: Partial<FactshiftParameters>
  nodes: FactshiftSimulationNode[]
  links: FactshiftSimulationLink[]
}

function getStorageKey(): string {
  const h1 = document.querySelector('h1')
  // The title's payload (the whole line), not the head it shows (h1.ts).
  const text = (h1 as HTMLElement | null)?.dataset.payload || h1?.innerText || 'default'
  return `factshift-frame-${md5(text).slice(0, 8)}`
}

function loadFrameStore(): Record<string, SavedFrame> {
  try {
    const raw = localStorage.getItem(getStorageKey())
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveFrameStore(store: Record<string, SavedFrame>): void {
  localStorage.setItem(getStorageKey(), JSON.stringify(store))
}

export function saveFrame(name: string): void {
  const spwashi = getSpwashiState()
  const store = loadFrameStore()

  store[name] = {
    name,
    timestamp: Date.now(),
    parameters: { ...spwashi.parameters },
    nodes: spwashi.nodes.map(n => ({ ...n })),
    links: spwashi.links.map(l => ({
      ...l,
      source: typeof l.source === 'object' ? l.source.id ?? '' : l.source,
      target: typeof l.target === 'object' ? l.target.id ?? '' : l.target,
      strength: l.strength,
      colorindex: l.colorindex,
    })),
  }

  saveFrameStore(store)
  window.dispatchEvent(new CustomEvent("factshift-frame-saved", { detail: name }))
}

export function loadFrame(name: string): boolean {
  const store = loadFrameStore()
  const frame = store[name]
  if (!frame) return false

  const spwashi = getSpwashiState()
  Object.assign(spwashi.parameters, frame.parameters)
  spwashi.nodes.length = 0
  spwashi.nodes.push(...frame.nodes)
  spwashi.links.length = 0
  spwashi.links.push(...frame.links)
  spwashi.simulationState.reinit()

  return true
}

export function listFrames(): string[] {
  return Object.keys(loadFrameStore())
}

export function exportFrame(): string | null {
  const svg = document.querySelector('svg')
  if (!svg) return null

  const serializer = new XMLSerializer()
  return serializer.serializeToString(svg)
}

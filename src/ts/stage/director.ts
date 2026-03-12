import { getScene, type Scene, type StageEvent } from './scene'
import { getSpwashiState } from '../spwashi/state'

type DirectorState = {
  currentScene: Scene | null
  eventIndex: number
  paused: boolean
  abortController: AbortController | null
}

const state: DirectorState = {
  currentScene: null,
  eventIndex: 0,
  paused: false,
  abortController: null,
}

function applyEvent(event: StageEvent): void {
  const spwashi = getSpwashiState()

  if (event.params) {
    Object.assign(spwashi.parameters, event.params)
  }

  if (event.nodes) {
    spwashi.nodes.push(...event.nodes)
  }

  if (event.effect) {
    event.effect()
  }

  spwashi.simulationState.reinit()
}

async function runEvents(
  events: StageEvent[],
  startIndex: number,
  signal: AbortSignal
): Promise<void> {
  for (let i = startIndex; i < events.length; i++) {
    if (signal.aborted) return

    state.eventIndex = i
    const event = events[i]

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, event.delay)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      }, { once: true })
    })

    if (state.paused) {
      await new Promise<void>(resolve => {
        const check = setInterval(() => {
          if (!state.paused || signal.aborted) {
            clearInterval(check)
            resolve()
          }
        }, 100)
      })
    }

    if (signal.aborted) return
    applyEvent(event)
  }
}

export async function playScene(sceneId: string): Promise<void> {
  const scene = getScene(sceneId)
  if (!scene) return

  stopScene()

  state.currentScene = scene
  state.eventIndex = 0
  state.paused = false
  state.abortController = new AbortController()

  if (scene.initialState) {
    Object.assign(getSpwashiState().parameters, scene.initialState)
  }

  if (scene.nodes) {
    getSpwashiState().nodes.push(...scene.nodes)
    getSpwashiState().simulationState.reinit()
  }

  try {
    await runEvents(scene.events, 0, state.abortController.signal)
  } catch {
    // aborted
  }
}

export function pauseScene(): void {
  state.paused = true
}

export function resumeScene(): void {
  state.paused = false
}

export function stopScene(): void {
  state.abortController?.abort()
  state.currentScene = null
  state.eventIndex = 0
  state.paused = false
  state.abortController = null
}

export function skipToEvent(index: number): void {
  if (!state.currentScene) return
  const events = state.currentScene.events
  for (let i = state.eventIndex; i <= index && i < events.length; i++) {
    applyEvent(events[i])
  }
  state.eventIndex = Math.min(index + 1, events.length)
}

export function getCurrentSceneId(): string | null {
  return state.currentScene?.id ?? null
}

export function isPlaying(): boolean {
  return state.currentScene !== null && !state.paused
}

import type {
  FactshiftActionSurface,
  FactshiftAppState,
  FactshiftCallbacks,
  FactshiftEditorStateSurface,
  FactshiftIntegrationSurface,
  FactshiftMediaSurface,
  FactshiftNavigationSurface,
  FactshiftNodeInputSurface,
  FactshiftParameters,
  FactshiftSessionSurface,
  FactshiftSimulationStateSurface,
  FactshiftStorageSurface,
  FactshiftValues,
  FactshiftWebSocketSurface,
} from "../../ts/types/global";

type SpwashiRecord = Record<string, unknown>;

const DEFAULT_MODE_ORDER: FactshiftNavigationSurface["modeOrder"] = [
  'reflex',
  'color',
  'map',
  'filter',
  'node',
  'query',
  'debug',
  'story',
  'spw',
]

const noop = (): void => {}
const emptyNodeInputSnapshot = (): ReturnType<FactshiftNodeInputSurface["read"]> => ({
  nodes: [],
  links: [],
})

function defineSpwashiNestedAlias(
  spwashi: FactshiftAppState,
  surface: keyof FactshiftAppState,
  key: string,
): void {
  Object.defineProperty(spwashi, key, {
    configurable: true,
    enumerable: true,
    get() {
      return ((spwashi[surface] ?? {}) as unknown as SpwashiRecord)[key]
    },
    set(value: unknown) {
      ((spwashi[surface] ?? {}) as unknown as SpwashiRecord)[key] = value
    },
  })
}

function defineSpwashiAlias<T>(
  spwashi: FactshiftAppState,
  key: string,
  getValue: () => T,
  setValue: (value: T) => void,
): void {
  Object.defineProperty(spwashi, key, {
    configurable: true,
    enumerable: true,
    get: getValue,
    set(value: T) {
      setValue(value)
    },
  })
}

function getItemKey(key: string, category: string | null = null): string {
  const spwashi = ensureSpwashiInterface()
  const resolvedCategory = category || spwashi.storage.parameterKey || ""
  return resolvedCategory + '@' + key
}

function setStoredItem(key: string, item: unknown, category: string | null = null): void {
  try {
    window.localStorage.setItem(getItemKey(key, category), JSON.stringify(item || null))
  } catch (e: unknown) {
    console.error({ e, item })
  }
}

function getStoredItem(key: string, category: string | null = null): unknown {
  const out = window.localStorage.getItem(getItemKey(key, category))
  if (out) return JSON.parse(out || '{}')
  return undefined
}

function playSound(sound: string): void {
  const spwashi = ensureSpwashiInterface()
  if (!spwashi.media.soundsEnabled) return

  const getSound = spwashi.media.sounds[sound]
  if (!getSound) return

  const audio = getSound()
  audio.play()
}

export function ensureSpwashiInterface(): FactshiftAppState {
  const spwashi = (window.spwashi || {}) as FactshiftAppState
  window.spwashi = spwashi

  spwashi.nodes ??= []
  spwashi.links ??= []
  spwashi.rects ??= []
  spwashi.parameters ??= {} as FactshiftParameters
  spwashi.values ??= {} as FactshiftValues
  spwashi.callbacks ??= {} as FactshiftCallbacks
  spwashi.actions ??= {} as FactshiftActionSurface
  spwashi.navigation ??= {} as FactshiftNavigationSurface
  spwashi.integration ??= {} as FactshiftIntegrationSurface
  spwashi.media ??= {} as FactshiftMediaSurface
  spwashi.simulationState ??= {} as FactshiftSimulationStateSurface
  spwashi.session ??= {} as FactshiftSessionSurface
  spwashi.storage ??= {} as FactshiftStorageSurface
  spwashi.ui ??= {} as FactshiftAppState["ui"]
  spwashi.nodeInput ??= {} as FactshiftNodeInputSurface
  spwashi.editorState ??= {} as FactshiftEditorStateSurface
  spwashi.superpower ??= { name: 'hyperlink', intent: 1 }
  spwashi.reinit ??= () => console.log('reinit not yet defined')

  spwashi.callbacks.acknowledgeLonging ??= noop
  spwashi.callbacks.arrowRight ??= noop
  spwashi.callbacks.arrowLeft ??= noop
  spwashi.callbacks.arrowUp ??= noop
  spwashi.callbacks.arrowDown ??= noop
  spwashi.actions.boon ??= noop
  spwashi.actions.bane ??= noop
  spwashi.actions.bone ??= noop
  spwashi.actions.bonk ??= noop
  spwashi.actions.honk ??= noop
  spwashi.navigation.modeOrder ??= Array.isArray(spwashi.modeOrder) ? spwashi.modeOrder : [...DEFAULT_MODE_ORDER]
  spwashi.navigation.initialMode ??= spwashi.initialMode ?? null
  spwashi.navigation.onModeChange ??= spwashi.onModeChange ?? noop
  spwashi.navigation.onDataIndexChange ??= spwashi.onDataIndexChange ?? noop
  spwashi.integration.websocket ??= {} as FactshiftWebSocketSurface
  spwashi.integration.websocket.container ??= null
  spwashi.integration.websocket.socket ??= spwashi.socket ?? null
  spwashi.media.sounds ??= spwashi.sounds ?? {}
  spwashi.media.soundsEnabled ??= spwashi.soundsEnabled ?? false
  spwashi.media.playSound ??= spwashi.playSound ?? playSound
  spwashi.simulationState.instance ??= spwashi.simulation
  spwashi.simulationState.reinit ??= spwashi.reinit ?? (() => console.log('reinit not yet defined'))
  spwashi.simulationState.tick ??= spwashi.tick
  spwashi.simulationState.internalTicker ??= spwashi.internalTicker
  spwashi.simulationState.counter ??= spwashi.counter ?? 0
  spwashi.simulationState.clearCachedNodes ??= spwashi.clearCachedNodes
  spwashi.simulationState.getNode ??= spwashi.getNode
  spwashi.simulationState.getNodeImageHref ??= spwashi.getNodeImageHref
  spwashi.session.site ??= spwashi.site
  spwashi.session.state ??= spwashi.__session ?? { i: 0 }
  spwashi.storage.setItem ??= spwashi.setItem ?? setStoredItem
  spwashi.storage.getItem ??= spwashi.getItem ?? getStoredItem
  spwashi.storage.parameterKey ??= spwashi.parameterKey
  spwashi.ui.keystrokeOptions ??= Array.isArray(spwashi.keystrokeOptions) ? spwashi.keystrokeOptions : []
  spwashi.ui.keystrokeRevealOrder ??= typeof spwashi.keystrokeRevealOrder === 'number' ? spwashi.keystrokeRevealOrder : 0
  spwashi.ui.minimalism ??= !!spwashi.minimalism
  spwashi.editorState.element ??= spwashi.spwEditor ?? null
  spwashi.editorState.selectedNodes ??= spwashi.selectedNodes ?? []
  spwashi.editorState.perspectiveMap ??= spwashi.perspectiveMap
  spwashi.nodeInput.refresh ??= noop
  spwashi.nodeInput.read ??= emptyNodeInputSnapshot

  defineSpwashiNestedAlias(spwashi, 'navigation', 'modeOrder')
  defineSpwashiNestedAlias(spwashi, 'navigation', 'initialMode')
  defineSpwashiNestedAlias(spwashi, 'navigation', 'onModeChange')
  defineSpwashiNestedAlias(spwashi, 'navigation', 'onDataIndexChange')
  defineSpwashiAlias(spwashi, 'socket', () => spwashi.integration.websocket.socket, value => {
    spwashi.integration.websocket.socket = value
  })
  defineSpwashiAlias(spwashi, 'sounds', () => spwashi.media.sounds, value => {
    spwashi.media.sounds = value
  })
  defineSpwashiAlias(spwashi, 'soundsEnabled', () => spwashi.media.soundsEnabled, value => {
    spwashi.media.soundsEnabled = value
  })
  defineSpwashiAlias(spwashi, 'playSound', () => spwashi.media.playSound, value => {
    spwashi.media.playSound = value
  })
  defineSpwashiAlias(spwashi, 'simulation', () => spwashi.simulationState.instance, value => {
    spwashi.simulationState.instance = value
  })
  defineSpwashiAlias(spwashi, 'reinit', () => spwashi.simulationState.reinit, value => {
    spwashi.simulationState.reinit = value
  })
  defineSpwashiAlias(spwashi, 'tick', () => spwashi.simulationState.tick, value => {
    spwashi.simulationState.tick = value
  })
  defineSpwashiAlias(spwashi, 'internalTicker', () => spwashi.simulationState.internalTicker, value => {
    spwashi.simulationState.internalTicker = value
  })
  defineSpwashiAlias(spwashi, 'counter', () => spwashi.simulationState.counter, value => {
    spwashi.simulationState.counter = value
  })
  defineSpwashiAlias(spwashi, 'clearCachedNodes', () => spwashi.simulationState.clearCachedNodes, value => {
    spwashi.simulationState.clearCachedNodes = value
  })
  defineSpwashiAlias(spwashi, 'getNode', () => spwashi.simulationState.getNode, value => {
    spwashi.simulationState.getNode = value
  })
  defineSpwashiAlias(spwashi, 'getNodeImageHref', () => spwashi.simulationState.getNodeImageHref, value => {
    spwashi.simulationState.getNodeImageHref = value
  })
  defineSpwashiAlias(spwashi, 'site', () => spwashi.session.site, value => {
    spwashi.session.site = value
  })
  defineSpwashiAlias(spwashi, '__session', () => spwashi.session.state, value => {
    spwashi.session.state = value
  })
  defineSpwashiNestedAlias(spwashi, 'storage', 'setItem')
  defineSpwashiNestedAlias(spwashi, 'storage', 'getItem')
  defineSpwashiNestedAlias(spwashi, 'storage', 'parameterKey')
  defineSpwashiNestedAlias(spwashi, 'ui', 'keystrokeOptions')
  defineSpwashiNestedAlias(spwashi, 'ui', 'keystrokeRevealOrder')
  defineSpwashiNestedAlias(spwashi, 'ui', 'minimalism')
  defineSpwashiAlias(spwashi, 'spwEditor', () => spwashi.editorState.element, value => {
    spwashi.editorState.element = value
  })
  defineSpwashiAlias(spwashi, 'selectedNodes', () => spwashi.editorState.selectedNodes, value => {
    spwashi.editorState.selectedNodes = value
  })
  defineSpwashiAlias(spwashi, 'perspectiveMap', () => spwashi.editorState.perspectiveMap, value => {
    spwashi.editorState.perspectiveMap = value
  })

  return spwashi
}

export function assignSpwashiState(
  state: Partial<FactshiftAppState>,
): FactshiftAppState {
  return Object.assign(ensureSpwashiInterface(), state)
}

export function assignSpwashiBindings(
  bindings: Partial<FactshiftAppState>,
): FactshiftAppState {
  return assignSpwashiState(bindings)
}

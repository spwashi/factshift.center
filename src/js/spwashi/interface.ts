import type {
  FactshiftActionSurface,
  FactshiftAppState,
  FactshiftCallbacks,
  FactshiftEditorStateSurface,
  FactshiftIntegrationSurface,
  FactshiftLegacyAppState,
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
type BootstrapSpwashiState = FactshiftAppState & {
  [LEGACY_ALIAS_FLAG]?: boolean
};
type NestedAliasSurface = 'navigation' | 'storage' | 'ui';
type LegacyAliasKey = keyof FactshiftLegacyAppState & string;
type NestedAliasConfig = {
  surface: NestedAliasSurface
  key: LegacyAliasKey
};
type DirectAliasConfig = {
  key: LegacyAliasKey
  getValue: (spwashi: FactshiftAppState) => unknown
  setValue: (spwashi: FactshiftAppState, value: unknown) => void
};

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

const LEGACY_ALIAS_FLAG = Symbol('spwashiLegacyAliasesInstalled');
const noop = (): void => {}
const uninitializedReinit = (): void => {
  console.log('reinit not yet defined')
}
const emptyNodeInputSnapshot = (): ReturnType<FactshiftNodeInputSurface["read"]> => ({
  nodes: [],
  links: [],
})
const LEGACY_NESTED_ALIASES: readonly NestedAliasConfig[] = [
  { surface: 'navigation', key: 'modeOrder' },
  { surface: 'navigation', key: 'initialMode' },
  { surface: 'navigation', key: 'onModeChange' },
  { surface: 'navigation', key: 'onDataIndexChange' },
  { surface: 'storage', key: 'setItem' },
  { surface: 'storage', key: 'getItem' },
  { surface: 'storage', key: 'parameterKey' },
  { surface: 'ui', key: 'keystrokeOptions' },
  { surface: 'ui', key: 'keystrokeRevealOrder' },
  { surface: 'ui', key: 'minimalism' },
];
const LEGACY_DIRECT_ALIASES: readonly DirectAliasConfig[] = [
  {
    key: 'socket',
    getValue: spwashi => spwashi.integration.websocket.socket,
    setValue: (spwashi, value) => {
      spwashi.integration.websocket.socket = value as WebSocket | null | undefined
    },
  },
  {
    key: 'sounds',
    getValue: spwashi => spwashi.media.sounds,
    setValue: (spwashi, value) => {
      spwashi.media.sounds = value as FactshiftMediaSurface["sounds"]
    },
  },
  {
    key: 'soundsEnabled',
    getValue: spwashi => spwashi.media.soundsEnabled,
    setValue: (spwashi, value) => {
      spwashi.media.soundsEnabled = !!value
    },
  },
  {
    key: 'playSound',
    getValue: spwashi => spwashi.media.playSound,
    setValue: (spwashi, value) => {
      spwashi.media.playSound = value as FactshiftMediaSurface["playSound"]
    },
  },
  {
    key: 'simulation',
    getValue: spwashi => spwashi.simulationState.instance,
    setValue: (spwashi, value) => {
      spwashi.simulationState.instance = value as FactshiftSimulationStateSurface["instance"]
    },
  },
  {
    key: 'reinit',
    getValue: spwashi => spwashi.simulationState.reinit,
    setValue: (spwashi, value) => {
      spwashi.simulationState.reinit = value as FactshiftSimulationStateSurface["reinit"]
    },
  },
  {
    key: 'tick',
    getValue: spwashi => spwashi.simulationState.tick,
    setValue: (spwashi, value) => {
      spwashi.simulationState.tick = value as FactshiftSimulationStateSurface["tick"]
    },
  },
  {
    key: 'internalTicker',
    getValue: spwashi => spwashi.simulationState.internalTicker,
    setValue: (spwashi, value) => {
      spwashi.simulationState.internalTicker = value as FactshiftSimulationStateSurface["internalTicker"]
    },
  },
  {
    key: 'counter',
    getValue: spwashi => spwashi.simulationState.counter,
    setValue: (spwashi, value) => {
      spwashi.simulationState.counter = Number(value ?? 0)
    },
  },
  {
    key: 'clearCachedNodes',
    getValue: spwashi => spwashi.simulationState.clearCachedNodes,
    setValue: (spwashi, value) => {
      spwashi.simulationState.clearCachedNodes = value as FactshiftSimulationStateSurface["clearCachedNodes"]
    },
  },
  {
    key: 'getNode',
    getValue: spwashi => spwashi.simulationState.getNode,
    setValue: (spwashi, value) => {
      spwashi.simulationState.getNode = value as FactshiftSimulationStateSurface["getNode"]
    },
  },
  {
    key: 'getNodeImageHref',
    getValue: spwashi => spwashi.simulationState.getNodeImageHref,
    setValue: (spwashi, value) => {
      spwashi.simulationState.getNodeImageHref = value as FactshiftSimulationStateSurface["getNodeImageHref"]
    },
  },
  {
    key: 'site',
    getValue: spwashi => spwashi.session.site,
    setValue: (spwashi, value) => {
      spwashi.session.site = value as FactshiftSessionSurface["site"]
    },
  },
  {
    key: '__session',
    getValue: spwashi => spwashi.session.state,
    setValue: (spwashi, value) => {
      spwashi.session.state = value as FactshiftSessionSurface["state"]
    },
  },
  {
    key: 'spwEditor',
    getValue: spwashi => spwashi.editorState.element,
    setValue: (spwashi, value) => {
      spwashi.editorState.element = value as FactshiftEditorStateSurface["element"]
    },
  },
  {
    key: 'selectedNodes',
    getValue: spwashi => spwashi.editorState.selectedNodes,
    setValue: (spwashi, value) => {
      spwashi.editorState.selectedNodes = value as FactshiftEditorStateSurface["selectedNodes"]
    },
  },
  {
    key: 'perspectiveMap',
    getValue: spwashi => spwashi.editorState.perspectiveMap,
    setValue: (spwashi, value) => {
      spwashi.editorState.perspectiveMap = value as FactshiftEditorStateSurface["perspectiveMap"]
    },
  },
];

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

function installLegacyAliases(spwashi: BootstrapSpwashiState): void {
  if (spwashi[LEGACY_ALIAS_FLAG]) {
    return
  }

  LEGACY_NESTED_ALIASES.forEach(({ surface, key }) => {
    defineSpwashiNestedAlias(spwashi, surface, key)
  })
  LEGACY_DIRECT_ALIASES.forEach(({ key, getValue, setValue }) => {
    defineSpwashiAlias(spwashi, key, () => getValue(spwashi), value => {
      setValue(spwashi, value)
    })
  })

  spwashi[LEGACY_ALIAS_FLAG] = true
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
  const spwashi = (window.spwashi || {}) as BootstrapSpwashiState
  window.spwashi = spwashi

  spwashi.nodes ??= []
  spwashi.links ??= []
  spwashi.rects ??= []
  spwashi.regions ??= []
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
  spwashi.actions.boof ??= noop
  spwashi.actions.lore ??= noop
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
  spwashi.simulationState.reinit ??= spwashi.reinit ?? uninitializedReinit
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

  installLegacyAliases(spwashi)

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

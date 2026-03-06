const DEFAULT_MODE_ORDER = [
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

const noop = () => {}
const emptyNodeInputSnapshot = () => ({ nodes: [], links: [] })

function defineSpwashiNestedAlias(spwashi, surface, key) {
  Object.defineProperty(spwashi, key, {
    configurable: true,
    enumerable: true,
    get() {
      return spwashi[surface][key]
    },
    set(value) {
      spwashi[surface][key] = value
    },
  })
}

function defineSpwashiAlias(spwashi, key, getValue, setValue) {
  Object.defineProperty(spwashi, key, {
    configurable: true,
    enumerable: true,
    get: getValue,
    set: setValue,
  })
}

function getItemKey(key, category = null) {
  const spwashi = ensureSpwashiInterface()
  const resolvedCategory = category || spwashi.storage.parameterKey
  return resolvedCategory + '@' + key
}

function setStoredItem(key, item, category = null) {
  try {
    window.localStorage.setItem(getItemKey(key, category), JSON.stringify(item || null))
  } catch (e) {
    console.error({ e, item })
  }
}

function getStoredItem(key, category = null) {
  const out = window.localStorage.getItem(getItemKey(key, category))
  if (out) return JSON.parse(out || '{}')
  return undefined
}

function playSound(sound) {
  const spwashi = ensureSpwashiInterface()
  if (!spwashi.soundsEnabled) return

  const getSound = spwashi.sounds[sound]
  if (!getSound) return

  const audio = getSound()
  audio.play()
}

export function ensureSpwashiInterface() {
  const spwashi = window.spwashi || {}
  window.spwashi = spwashi

  spwashi.nodes ??= []
  spwashi.links ??= []
  spwashi.rects ??= []
  spwashi.parameters ??= {}
  spwashi.values ??= {}
  spwashi.callbacks ??= {}
  spwashi.actions ??= {}
  spwashi.navigation ??= {}
  spwashi.session ??= {}
  spwashi.storage ??= {}
  spwashi.ui ??= {}
  spwashi.nodeInput ??= {}
  spwashi.sounds ??= {}
  spwashi.selectedNodes ??= []
  spwashi.superpower ??= { name: 'hyperlink', intent: 1 }
  spwashi.counter ??= 0
  spwashi.soundsEnabled ??= false
  spwashi.playSound ??= playSound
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
  spwashi.session.site ??= spwashi.site
  spwashi.session.state ??= spwashi.__session ?? { i: 0 }
  spwashi.storage.setItem ??= spwashi.setItem ?? setStoredItem
  spwashi.storage.getItem ??= spwashi.getItem ?? getStoredItem
  spwashi.storage.parameterKey ??= spwashi.parameterKey
  spwashi.ui.keystrokeOptions ??= Array.isArray(spwashi.keystrokeOptions) ? spwashi.keystrokeOptions : []
  spwashi.ui.keystrokeRevealOrder ??= typeof spwashi.keystrokeRevealOrder === 'number' ? spwashi.keystrokeRevealOrder : 0
  spwashi.ui.minimalism ??= !!spwashi.minimalism
  spwashi.nodeInput.refresh ??= noop
  spwashi.nodeInput.read ??= emptyNodeInputSnapshot

  defineSpwashiNestedAlias(spwashi, 'navigation', 'modeOrder')
  defineSpwashiNestedAlias(spwashi, 'navigation', 'initialMode')
  defineSpwashiNestedAlias(spwashi, 'navigation', 'onModeChange')
  defineSpwashiNestedAlias(spwashi, 'navigation', 'onDataIndexChange')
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

  return spwashi
}

export function assignSpwashiState(state) {
  return Object.assign(ensureSpwashiInterface(), state)
}

export function assignSpwashiBindings(bindings) {
  return assignSpwashiState(bindings)
}

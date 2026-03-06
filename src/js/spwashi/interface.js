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

function getItemKey(key, category = null) {
  const spwashi = ensureSpwashiInterface()
  const resolvedCategory = category || spwashi.parameterKey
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
  spwashi.nodeInput ??= {}
  spwashi.sounds ??= {}
  spwashi.selectedNodes ??= []
  spwashi.superpower ??= { name: 'hyperlink', intent: 1 }
  spwashi.modeOrder ??= [...DEFAULT_MODE_ORDER]
  spwashi.__session ??= { i: 0 }
  spwashi.initialMode ??= null
  spwashi.counter ??= 0
  spwashi.keystrokeOptions ??= []
  spwashi.keystrokeRevealOrder ??= 0
  spwashi.soundsEnabled ??= false
  spwashi.setItem ??= setStoredItem
  spwashi.getItem ??= getStoredItem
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
  spwashi.nodeInput.refresh ??= noop
  spwashi.nodeInput.read ??= emptyNodeInputSnapshot

  return spwashi
}

export function assignSpwashiState(state) {
  return Object.assign(ensureSpwashiInterface(), state)
}

export function assignSpwashiBindings(bindings) {
  return assignSpwashiState(bindings)
}

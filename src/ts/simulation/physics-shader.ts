// Physics shaders: one statement, read under a different physics.
//
// A shader is a `.spw` document in `.spw/shaders/`, a settings document whose
// heads name nodes instead of the canvas:
//
//   #:shader
//   ~#says: "Where readings part: the lens raised and warm, the word set apart."
//   ^node[mode]{ %salience[1.5] =color[action] =toward[top] }
//   ^node[concept]{ %value[2.5] =toward[bottom] }
//   ^node[wonder]{ %act[1.8] }
//
// A rule's [selector] names the nodes it reads: a role in the line (word,
// part, concept, scene, mode or lens, charge, particle, literal, pairs; a
// line with no word, ana@[productive]{…}, wears its mode on a dot, and that
// dot is the mode, as the particle reading draws it, so a lens reads the
// same either way, while a word framed by its mode stays a word), an
// operator a node leads with, by its mark (?) or the reader's name for it
// (wonder), a node's own word in quotes ("quiet" is ?quiet, (quiet) or quiet),
// or these together; an empty selector is every node. A node takes every rule
// that matches it, in the order written, so a later rule wins a value an
// earlier one set, as a stylesheet does.
//
// A rule writes four channels, the same four for every node and every mode:
//
//   shows   %salience  how much it shows: its size, its title, and below 1 it fades
//           %scale     its size alone
//           =color     a mark's colour, by name (wonder, action, anchor, …), or own
//           %vivid     how much colour it shows: 0 grey, 1 its own, 2 twice as vivid
//           =light     warm draws it near, cool sets it far, as a painter's air does
//           =cloth     what its patch is cut from, on a quilt (view/cloth.ts), or own, what its braces pick
//   weighs  %value     how much it weighs: its mass and how firmly its seat holds it
//           %mass      its mass alone      %hold  its seat's hold alone
//   acts    %act       how hard the operators it leads with act on it (operator-physics.ts)
//           %room      how hard it pushes others away
//           %heat      how long it keeps moving while the field is warm: hot settles last
//   sits    =toward    a side of the line's box its seat leans to, %pull of the way
//
// Colour is light and energy is heat, and every heat has a light: a hot node
// is drawn more vivid unless %vivid says otherwise, and where heat cannot move
// it (a reader who asked for less motion, or a seat the layout pins, as a
// line's word) its heat shows as light alone (vividOf). A scene lights and
// tunes the whole stage the same way, under each node's own (scene-tune.ts).
//
// Operators and nodes meet here from both sides. In the field, the physics as
// written, a node's leading operator acts on it (? opens, ! makes room, *
// weighs); a mode keeps that act and turns its gain (%act), and can give a
// node of any role the salience or value an operator would. In a rule's own
// line the operators are the program's parts: % measures a channel, = sets a
// choice, ^ lifts `node` into a head, and the [lens] picks what it reads.
//
// The same rules run from the prompt: a run's `^node` lines are the visit's
// rules until the next run that writes some, and `^node{}` is no rules. A rule
// held as a line is a rule in hand: an edit of it on the canvas rewrites the
// rule it was, and its terms step with grow and shrink (stepTerm).
//
// Pure: imports only the pinned reader, for its settings line and its glyph
// names. The canvas paints a mark with its own palette (physics-shaders.ts).
import { glyphsOfClass, readSettingsLine, SPOKEN_NAMES, type SettingsVocabulary } from '../../js/vendor/spw-reader/reader.min.js'
import { CLOTHS, type Cloth } from './view/cloth.ts'

/** The marks a word can lead with: the reader's acts and particles, longest first, so #> reads before #. */
const MARKS = [...glyphsOfClass('particle'), ...glyphsOfClass('act')].sort((a, b) => b.length - a.length)

/** Each mark by the reader's spoken name for it: `wonder` is ?, `anchor` is #>. */
export const MARK_NAMES: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(
  Object.entries(SPOKEN_NAMES.marks).filter(([mark]) => MARKS.includes(mark)).map(([mark, name]) => [name, mark]),
))

/** The mark a word leads with: a particle (#>) before a single act (#), or ''. */
export function leadingMarkOf(text: string): string {
  const trimmed = String(text ?? '').trim()
  return MARKS.find(mark => trimmed.startsWith(mark)) ?? ''
}

export const TOWARD = ['center', 'top', 'bottom', 'left', 'right'] as const
export type Toward = (typeof TOWARD)[number]

/** A node's light: its own, warm (near) or cool (far). The tints are the stylesheet's (shine.scss). */
export const LIGHTS = ['own', 'warm', 'cool'] as const
export type Light = (typeof LIGHTS)[number]

export const SHADER_VOCAB: SettingsVocabulary = Object.freeze({
  salience: { kind: 'number', range: [0.25, 4], marks: ['%'], says: 'how much it shows' },
  scale: { kind: 'number', range: [0.25, 4], marks: ['%'], says: 'its size alone' },
  color: { kind: 'choice', choices: ['own', ...Object.keys(MARK_NAMES)], marks: ['='], says: 'a mark\'s colour, by its name' },
  vivid: { kind: 'number', range: [0, 2], marks: ['%'], says: 'how much colour it shows' },
  light: { kind: 'choice', choices: [...LIGHTS], marks: ['='], says: 'warm draws it near, cool sets it far' },
  cloth: { kind: 'choice', choices: ['own', ...CLOTHS], marks: ['='], says: 'what its patch is cut from, on a quilt' },
  value: { kind: 'number', range: [0.2, 5], marks: ['%'], says: 'how much it weighs' },
  mass: { kind: 'number', range: [0.2, 5], marks: ['%'], says: 'its mass alone' },
  hold: { kind: 'number', range: [0, 4], marks: ['%'], says: 'its seat\'s hold alone' },
  act: { kind: 'number', range: [0, 3], marks: ['%'], says: 'how hard its operators act' },
  room: { kind: 'number', range: [0, 4], marks: ['%'], says: 'how hard it pushes others away' },
  heat: { kind: 'number', range: [0, 3], marks: ['%'], says: 'how long it keeps moving' },
  toward: { kind: 'choice', choices: [...TOWARD], marks: ['='], says: 'a side to lean the seat toward' },
  pull: { kind: 'number', range: [0, 1], marks: ['%'], says: 'how much of the way' },
})

/** The four channels, each term in the one it belongs to: for a reader of a rule, and the receipt. */
export const CHANNELS: Readonly<Record<'shows' | 'weighs' | 'acts' | 'sits', readonly string[]>> = Object.freeze({
  shows: ['salience', 'scale', 'color', 'vivid', 'light', 'cloth'],
  weighs: ['value', 'mass', 'hold'],
  acts: ['act', 'room', 'heat'],
  sits: ['toward', 'pull'],
})

export interface ShadeValues {
  salience?: number
  scale?: number
  color?: string
  vivid?: number
  light?: Light
  cloth?: 'own' | Cloth
  value?: number
  mass?: number
  hold?: number
  act?: number
  room?: number
  heat?: number
  toward?: Toward
  pull?: number
}

export interface ShaderRule {
  selector: string
  roles: string[]
  marks: string[]
  names: string[]
  values: ShadeValues
  line: number
}

/** A line the shader could not use as written: the reader's problems, and a head or selector it does not know. */
export interface ShaderProblem {
  problem: string
  word: string
  line: number
  written?: string
  used?: unknown
}

export interface Shader {
  name: string
  says: string
  rules: ShaderRule[]
  problems: ShaderProblem[]
}

/** What the canvas calls a role, and the plain words a shader may use for one. Roles read before operator names. */
const ROLES = new Set(['word', 'part', 'concept', 'scene', 'mode', 'charge', 'particle', 'literal', 'pairs'])
const ROLE_WORDS: Readonly<Record<string, string>> = Object.freeze({ lens: 'mode' })
const DEFAULT_PULL = 0.35

/** One selector word: a name in quotes, a role, an operator by name or by mark, or nothing a rule knows. */
function readSelectorToken(token: string): { names?: string; roles?: string; marks?: string } | null {
  if (token.length > 2 && token.startsWith('"') && token.endsWith('"')) return { names: token.slice(1, -1) }
  const role = ROLE_WORDS[token] ?? token
  if (ROLES.has(role)) return { roles: role }
  if (MARK_NAMES[token]) return { marks: MARK_NAMES[token] }
  if (leadingMarkOf(token) === token) return { marks: token }
  return null
}

/** Read a shader document. Lines it cannot use are reported, never dropped in silence. */
export function readShader(name: string, source: string): Shader {
  const shader: Shader = { name, says: '', rules: [], problems: [] }
  String(source ?? '').split('\n').forEach((raw, index) => {
    const text = raw.trim()
    const line = index + 1
    if (!text || text.startsWith('//') || text.startsWith('#:') || text.startsWith('# ')) return
    const says = text.match(/^~#says:\s*"(.*)"\s*$/)
    if (says) {
      shader.says = says[1]!
      return
    }
    const read = readSettingsLine(text, SHADER_VOCAB)
    if (read.head?.word !== 'node') {
      shader.problems.push({ problem: 'not_a_rule', word: read.head?.word ?? text.slice(0, 24), line })
      return
    }
    for (const { problem, word, written, used } of read.problems) shader.problems.push({ problem, word, written, used, line })
    const selector = (read.head.mode ?? '').trim()
    const rule: ShaderRule = { selector, roles: [], marks: [], names: [], values: read.values as ShadeValues, line }
    for (const token of selector.match(/"[^"]*"|\S+/g) ?? []) {
      const read = readSelectorToken(token)
      if (!read) shader.problems.push({ problem: 'unknown_selector', word: token, line })
      else for (const [key, value] of Object.entries(read) as Array<['names' | 'roles' | 'marks', string]>) rule[key].push(value)
    }
    shader.rules.push(rule)
  })
  return shader
}

/** What a shader is for, in its first sentence: what the canvas says as it turns to it. */
export function leadOf(says: string): string {
  const first = says.match(/^.*?[.!?](?=\s|$)/)
  return (first ? first[0] : says).trim()
}

/** The physics `by` steps from `current` among `names`, where '' (as written) comes first and the turn wraps. */
export function turnName(names: readonly string[], current: string, by: 1 | -1): string {
  const all = ['', ...names.filter(Boolean)]
  const at = Math.max(0, all.indexOf(current))
  return all[(at + by + all.length) % all.length]!
}

const EMPTY_RULE = /^\^node(?:\[[^\]]*\])?\{\s*\}$/

/**
 * Whether a prompt line is a rule: a `^node` head with a term a shader knows, or an empty body.
 * `^node{ a, b }` is still a line of Spw to hold; a misspelt term in a rule is reported, not held.
 */
export function isRuleLine(text: string): boolean {
  const line = String(text ?? '').trim()
  if (EMPTY_RULE.test(line)) return true
  if (!/^\^node(?:\[[^\]]*\])?\{.*\}$/.test(line)) return false
  const read = readSettingsLine(line, SHADER_VOCAB)
  return read.head?.word === 'node' && read.terms.some(term => term.word in SHADER_VOCAB)
}

/** Whether a rule line sets nothing: `^node{}` alone in a run is no rules. */
export const isEmptyRule = (text: string): boolean => EMPTY_RULE.test(String(text ?? '').trim())

const round = (value: number): number => Number(value.toFixed(2))

/**
 * A rule's term a notch along: a number up or down within its range (by a twentieth of the
 * way where the range is 0–1, by a tenth near zero, else by a sixth or so of itself), a choice
 * to the next or the one before. Null when the text is no term a shader knows.
 */
export function stepTerm(term: string, direction: 1 | -1): string | null {
  const match = String(term ?? '').trim().match(/^([%=])([a-z]+)\[([^\]]*)\]$/)
  if (!match) return null
  const [, mark, word, written] = match as unknown as [string, string, string, string]
  const entry = SHADER_VOCAB[word]
  if (!entry) return null
  if (entry.kind === 'number') {
    const [low, high] = entry.range
    const now = Number(written)
    if (!Number.isFinite(now)) return null
    const next = high <= 1 ? now + 0.05 * direction
      : Math.abs(now) < 0.5 ? now + 0.1 * direction
      : direction > 0 ? now * 1.15 : now / 1.15
    return `${mark}${word}[${round(Math.min(high, Math.max(low, next)))}]`
  }
  if (entry.kind === 'choice') {
    const at = entry.choices.indexOf(written)
    const next = entry.choices[(Math.max(0, at) + direction + entry.choices.length) % entry.choices.length]
    return `${mark}${word}[${next}]`
  }
  return null
}

/** Shaders read one after another, as one: the address's file first, then the rules a run wrote. */
export function composeShaders(...shaders: Array<Shader | null | undefined>): Shader | null {
  const present = shaders.filter((shader): shader is Shader => Boolean(shader?.rules.length))
  if (!present.length) return null
  if (present.length === 1) return present[0]!
  return {
    name: present.map(shader => shader.name).join(' + '),
    says: present.map(shader => shader.says).filter(Boolean).join(' '),
    rules: present.flatMap(shader => shader.rules),
    problems: present.flatMap(shader => shader.problems),
  }
}

export interface ShadedNode {
  id?: string | number
  kind?: string
  /** The size factor a shader last gave this node, so the next reading starts from the size before it. */
  shaded?: number
  /** How much it shows; its title and its fade read this (text.ts, join.ts). */
  salience?: number
  /** How hard its operators act on it (operator-physics.ts). */
  act?: number
  /** How much colour it shows, when not its own; its stylesheet reads --vivid (join.ts, shine.scss). */
  vivid?: number
  /** Warm or cool, when not its own light (join.ts, shine.scss). */
  light?: Light
  /** How long it keeps moving while the field is warm (operator-physics.ts). */
  heat?: number
  /** The room a rule has it keep; a word in its line pushes only when a rule gives it some (forces.ts). */
  room?: number
  placed?: boolean
  /** The [mode] a word wears as a frame, in the reading without particles (join.ts). */
  frame?: string
  name?: unknown
  mark?: string
  r?: number
  collisionRadius?: number
  colorindex?: number
  charge?: number
  mass?: number
  x?: number
  y?: number
  fx?: number | null
  fy?: number | null
  anchor?: { x: number; y: number; strength: number }
}

/** A line's node role: `anatomy + word` is a word. */
export const roleOf = (node: ShadedNode): string => String(node.kind ?? '').split('+').pop()!.trim()

/** A node's word without its marks or the slot's pair around it: ?quiet, (quiet) and <quiet> are quiet. */
export function bareName(name: unknown): string {
  const text = String(name ?? '').trim()
  const unwrapped = text.match(/^[(<[{](.*)[)>\]}]$/)?.[1] ?? text
  return unwrapped.slice(leadingMarkOf(unwrapped).length)
}

/** A dot that only carries a [mode]: a line with no word wears its mode there (line-anatomy.ts names it ·). */
const lensDot = (node: ShadedNode): boolean =>
  roleOf(node) === 'word' && Boolean(node.frame) && ['', '·'].includes(String(node.name ?? '').trim())

/** Whether a node plays a role: its own, but a dot that only carries a mode plays the mode. */
const plays = (node: ShadedNode, role: string): boolean => (lensDot(node) ? role === 'mode' : role === roleOf(node))

/** Whether a rule reads this node: every role, operator and name it names must hold. */
export function ruleMatches(rule: ShaderRule, node: ShadedNode): boolean {
  if (rule.roles.length && !rule.roles.some(role => plays(node, role))) return false
  if (rule.names.length && !rule.names.some(name => name === String(node.name ?? '').trim() || name === bareName(node.name))) return false
  if (!rule.marks.length) return true
  const lead = leadingMarkOf(node.mark ?? String(node.name ?? ''))
  return rule.marks.some(mark => mark === lead || (mark.length === 1 && lead.startsWith(mark)))
}

/** The values a node takes from a shader, later rules over earlier. */
export function shadeOf(shader: Shader, node: ShadedNode): ShadeValues {
  const values: ShadeValues = {}
  for (const rule of shader.rules) if (ruleMatches(rule, node)) Object.assign(values, rule.values)
  return values
}

/** How much more vivid a unit of heat draws a node, and for a reader who asked for less motion, when heat is light alone. */
const HEAT_LIGHT = 0.15
const STILL_HEAT_LIGHT = 0.3

/**
 * How vivid a node is drawn: what %vivid says, else what its heat lends it (every heat has a
 * light), else unset, its own colour. `still` is a reader who asked for less motion, for whom
 * heat moves nothing and so shows brighter.
 */
export function vividOf(values: ShadeValues, still = false): number | undefined {
  if (values.vivid !== undefined) return values.vivid
  if (!values.heat) return undefined
  return round(Math.min(2, 1 + values.heat * (still ? STILL_HEAT_LIGHT : HEAT_LIGHT)))
}

type Box = { x: number; y: number; w: number; h: number }

export interface Shading {
  changed: number
  moved: Map<string, { dx: number; dy: number }>
}

/** Where a side of the box is, seen from a seat: top keeps the seat's x, left keeps its y. */
function towardPoint(toward: Toward, at: { x: number; y: number }, box: Box): { x: number; y: number } {
  if (toward === 'top') return { x: at.x, y: box.y + box.h * 0.12 }
  if (toward === 'bottom') return { x: at.x, y: box.y + box.h * 0.88 }
  if (toward === 'left') return { x: box.x + box.w * 0.12, y: at.y }
  if (toward === 'right') return { x: box.x + box.w * 0.88, y: at.y }
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 }
}

/** A node's mass when nothing set one: its area, as the simulation reads it (global.d.ts). */
const massOf = (node: ShadedNode): number => node.mass ?? ((node.r ?? 20) ** 2) / 400

/**
 * Read a line's nodes under a shader, in place, once the layout has planned them and an edit
 * has carried over what a hand gave. A size is scaled from what it was before any shader (the
 * factor last used is kept on the node), so readings never compound and no shader undoes one.
 * A seat the layout gave is leaned; a place a hand gave holds, and a free node has no seat to
 * lean. `paint` gives a mark's palette slot; `still` is a reader who asked for less motion (vividOf).
 * Says how many nodes changed, and how far each seat it leaned went.
 */
export function shadeNodes(
  nodes: ShadedNode[],
  shader: Shader | null,
  box: Box,
  paint: (mark: string) => number | null = () => null,
  still = false,
): Shading {
  const moved = new Map<string, { dx: number; dy: number }>()
  let changed = 0
  for (const node of nodes) {
    const shade = shader?.rules.length ? shadeOf(shader, node) : {}
    // Shows: size from salience and scale together, as one factor the next reading divides out.
    const size = (shade.salience ?? 1) * (shade.scale ?? 1)
    if (node.r !== undefined && (node.shaded ?? 1) !== size) node.r = (node.r / (node.shaded ?? 1)) * size
    if (size === 1) delete node.shaded
    else node.shaded = size
    if (shade.salience === undefined) delete node.salience
    else node.salience = shade.salience
    if (shade.act === undefined) delete node.act
    else node.act = shade.act
    // Shows as light, acts as heat: what a reading gave last is taken back when this one does not say it.
    // A pinned seat cannot tremble, so its heat shows as light alone, as for a reader who asked for less motion.
    const vivid = vividOf(shade, still || (node.fx != null && node.fy != null))
    if (vivid === undefined || vivid === 1) delete node.vivid
    else node.vivid = vivid
    if (shade.light === 'warm' || shade.light === 'cool') node.light = shade.light
    else delete node.light
    if (shade.heat) node.heat = shade.heat
    else delete node.heat
    if (!Object.keys(shade).length) continue
    changed++
    if (node.collisionRadius !== undefined) node.collisionRadius *= size
    const painted = shade.color && shade.color !== 'own' ? paint(MARK_NAMES[shade.color] ?? '') : null
    if (painted !== null) node.colorindex = painted
    // Weighs: value is mass and hold at once; either alone tunes one of them.
    if (shade.mass !== undefined || shade.value !== undefined) node.mass = (shade.mass ?? massOf(node)) * (shade.value ?? 1)
    const hold = (shade.hold ?? 1) * (shade.value ?? 1)
    if (hold !== 1 && node.anchor) node.anchor = { ...node.anchor, strength: node.anchor.strength * hold }
    // Acts: the push it makes; the act gain is read by operator-physics.ts each tick.
    if (shade.room === undefined) delete node.room
    else {
      node.room = shade.room
      if (node.charge !== undefined) node.charge *= shade.room
    }
    // Sits.
    const pinned = node.fx != null && node.fy != null
    if (shade.toward && !node.placed && (pinned || node.anchor)) {
      const pull = shade.pull ?? DEFAULT_PULL
      const seat = pinned ? { x: node.fx!, y: node.fy! } : node.anchor!
      const to = towardPoint(shade.toward, seat, box)
      const seated = { x: seat.x + (to.x - seat.x) * pull, y: seat.y + (to.y - seat.y) * pull }
      // A pinned node is where its pin is; an anchored one keeps where it was and goes to its seat.
      if (pinned) {
        node.fx = node.x = seated.x
        node.fy = node.y = seated.y
      }
      if (node.anchor) node.anchor = { ...node.anchor, ...seated }
      if (node.id !== undefined) moved.set(String(node.id), { dx: seated.x - seat.x, dy: seated.y - seat.y })
    }
  }
  return { changed, moved }
}

/**
 * A slot's frame goes where its node went: the region named for a node (`…:scene-region`
 * for `…:scene`) moves with the seat a shader moved, so no frame is left empty behind it.
 */
export function carryFrames(regions: Array<{ id: string; x: number; y: number }>, moved: Shading['moved']): number {
  let carried = 0
  for (const region of regions) {
    const by = region.id.endsWith('-region') ? moved.get(region.id.slice(0, -'-region'.length)) : undefined
    if (!by) continue
    region.x += by.dx
    region.y += by.dy
    carried++
  }
  return carried
}

// Each operator moves as it reads, gently, on a node that is not pinned. A
// node's marks are the ones before its word, and each is an act of its own
// (the workbench's glyph physics: a doubled act is two acts, so ^^x lifts
// twice, and $%x is grounded, then measured):
//   .  ground         settles: a pull down
//   ^  ascension      lifts: a pull up
//   *  value          heavier: slower to move, so it holds its place among others
//   ~  potential      loosely held: half its anchor's pull is let go, so it drifts
//   @  perspective    looks from the middle: a lean toward the stage's center
//   ?  wonder         opens away from center, keeping elbow room around questions
//   !  action         makes room: near neighbours are nudged away
//   #  vibration      harmonic angular detent around center (ring lattice)
//   &  subject        cohesion toward the shared `&` cluster centroid
//   =  configuration  reinforces the node's anchor seat
//   %  measure        aligns vertically toward the measured baseline
//   $  substrate      heavy grounding mass + downward floor bias
//
// A particle is one bound state, the # nucleus with an aim, never # and a
// stray mark (glyph physics ^["particles"]): #>here is an anchor, not a
// vibration before >here. Acts written before a particle still act; none
// after it does. Each particle moves by what it is for:
//   #>  anchor   is where: it keeps its seat and the field's heat barely
//                moves it, so the rest are seen against it
//   #!  focus    pulls the eye: it leans toward the middle and keeps room
//   #:  lens     marks a passage without changing it: no force
//   ~#  stance   a gloss laid beside its noun: no force
//
// In a line a word has a seat, and its marks move it as marks in type do: a ^ is
// raised a little and a . set a little low, like a superscript and a full stop,
// and every other mark leans along the line, so a row stays on one baseline.
//
// A node's own gain (node.act, from a physics shader's %act) scales every act
// it leads with: 2 acts twice as hard, 0 is still. Unset, it is 1, the field.
//
// A node's heat (node.heat, a shader's %heat) keeps it moving about its way
// while the field is warm, so a hot node settles last; the field's cooling
// stills it, the scene scales it (tune.heat), and for a reader who asked for
// less motion, or on a seat the layout pins, it moves nothing and shows as
// light instead (physics-shader.ts).
import type { FactshiftSimulationNode } from '../types/global'
import type { SceneTune } from './scene-tune'
import { glyphsOfClass } from '../../js/vendor/spw-reader/reader.min.js'

/** Field: the physics as written. A scene tune scales these (scene-tune.ts). */
const FIELD: SceneTune = { settle: 1, lift: 1, wonder: 1, heavy: 1, push: 1, cohesion: 1, heat: 1 }

const SETTLE = 2.4
const LIFT = 2.4
const HEAVY = 0.86
const LOOSE = 0.5
const LEAN = 0.012
const WONDER = 0.008
const ROOM = 64
const PUSH = 0.6
const COHESION = 0.035
const DETENT = 0.02
const LEVEL = 0.06
const CROWD_LIMIT = 300
/** Acts read before a word, at most this many: a long run of marks moves no faster than three. */
const MAX_ACTS = 3
// A mark only acts here when it leads the word; the same glyph can be a join elsewhere.
const ACTS = new Set<string>(glyphsOfClass('act'))
/** The workbench's particles: #> #: #! ~#, each two glyphs read as one. */
const PARTICLES = glyphsOfClass('particle')
/** An anchor keeps its seat this firmly, and its drift is damped like this. */
const ANCHOR_HOLD = 1.5
const ANCHOR_MASS = 0.7
/** A focus leans toward the middle twice as an @ does, and keeps this much room. */
const FOCUS_LEAN = 2 * LEAN
const FOCUS_ROOM = 0.5
/** How far a unit of heat moves a node each tick at full warmth, and how fast its tremble turns. */
const HEAT = 1.6
const HEAT_TURN = 0.55

const MOTION = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
/** Whether this reader asked for less motion: heat then moves nothing. */
export const stillAsked = (): boolean => MOTION?.matches ?? false

/** The ticks this page has read, so a hot node's tremble turns as the field does. */
let beat = 0

/** Where in its tremble a hot node starts, from its id or name, so two hot nodes never move as one. */
function phaseOf(node: Pick<FactshiftSimulationNode, 'id' | 'name'>): number {
  const text = String(node.id ?? node.name ?? '')
  let hash = 0
  for (let at = 0; at < text.length; at++) hash = (hash * 31 + text.charCodeAt(at)) | 0
  return ((hash >>> 0) % 6283) / 1000
}

const leadOf = (node: Pick<FactshiftSimulationNode, 'mark' | 'name'>): string => node.mark ?? String(node.name ?? '')
const particleAt = (text: string, at: number): string | undefined => PARTICLES.find(p => text.startsWith(p, at))

type Lead = { readonly acts: readonly string[]; readonly particle?: string }

/** The leading run of a text's marks, read in glyph positions: its acts, then the particle they end on, if any. */
function scanLead(text: string): Lead {
  const acts: string[] = []
  for (let at = 0; at < text.length; at++) {
    const particle = particleAt(text, at)
    if (particle) return { acts, particle }
    if (!ACTS.has(text[at]!) || acts.length === MAX_ACTS) break
    acts.push(text[at]!)
  }
  return { acts }
}

// The field reads every node's lead on every tick, and a stage holds few
// distinct names: each is scanned once. Past this many, the memory starts over.
const LEADS = new Map<string, Lead>()
const LEADS_LIMIT = 4096

function readLead(node: Pick<FactshiftSimulationNode, 'mark' | 'name'>): Lead {
  const text = leadOf(node)
  let lead = LEADS.get(text)
  if (!lead) {
    if (LEADS.size >= LEADS_LIMIT) LEADS.clear()
    lead = scanLead(text)
    LEADS.set(text, lead)
  }
  return lead
}

/** The acts that lead a node: its marks, else the marks its name starts with, up to a particle. */
export function leadingActs(node: Pick<FactshiftSimulationNode, 'mark' | 'name'>): string[] {
  return [...readLead(node).acts]
}

/** The particle a node's leading acts end on (#> #: #! ~#), if one does. */
export function leadingParticle(node: Pick<FactshiftSimulationNode, 'mark' | 'name'>): string | undefined {
  return readLead(node).particle
}

function applyAnchorShare(node: FactshiftSimulationNode, alpha: number, share: number): void {
  const anchor = node.anchor
  if (!anchor) return
  node.vx = (node.vx ?? 0) + (anchor.x - (node.x ?? 0)) * anchor.strength * alpha * share
  node.vy = (node.vy ?? 0) + (anchor.y - (node.y ?? 0)) * anchor.strength * alpha * share
}

/** How far a word in a seat follows its mark, up or down and along its line, next to one that is loose. */
const RAISED = 0.9
const ALONG = 0.5

function applyCenterPull(node: FactshiftSimulationNode, center: { x: number; y: number }, alpha: number, pull: number): void {
  node.vx = (node.vx ?? 0) + (center.x - (node.x ?? 0)) * pull * (node.anchor ? ALONG : 1) * alpha
  if (!node.anchor) node.vy = (node.vy ?? 0) + (center.y - (node.y ?? 0)) * pull * alpha
}

function applyRingDetent(node: FactshiftSimulationNode, center: { x: number; y: number }, alpha: number, scale = 1): void {
  const dx = (node.x ?? center.x) - center.x
  const dy = (node.y ?? center.y) - center.y
  const quant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
  const r = Math.max(48, Math.hypot(dx, dy))
  node.vx = (node.vx ?? 0) + (center.x + r * Math.cos(quant) - (node.x ?? center.x)) * DETENT * scale * alpha
  node.vy = (node.vy ?? 0) + (center.y + r * Math.sin(quant) - (node.y ?? center.y)) * DETENT * scale * alpha
}

/** How hard a node's acts move it: its shader's gain, else the field's 1. */
const gainOf = (node: FactshiftSimulationNode): number => node.act ?? 1

function applyCentroidCohesion(subjects: FactshiftSimulationNode[], alpha: number, scale = 1): void {
  if (subjects.length < 2) return
  const sx = subjects.reduce((sum, n) => sum + (n.x ?? 0), 0) / subjects.length
  const sy = subjects.reduce((sum, n) => sum + (n.y ?? 0), 0) / subjects.length
  for (const node of subjects) {
    node.vx = (node.vx ?? 0) + (sx - (node.x ?? 0)) * COHESION * scale * gainOf(node) * (node.anchor ? ALONG : 1) * alpha
    if (!node.anchor) node.vy = (node.vy ?? 0) + (sy - (node.y ?? 0)) * COHESION * scale * gainOf(node) * alpha
  }
}

function applyBaselineLevel(measured: FactshiftSimulationNode[], alpha: number, scale = 1): void {
  if (measured.length < 2) return
  const baseline = measured.reduce((sum, n) => sum + (n.y ?? 0), 0) / measured.length
  for (const node of measured) {
    node.vy = (node.vy ?? 0) + (baseline - (node.y ?? 0)) * LEVEL * scale * gainOf(node) * alpha
  }
}

function applyActionRoom(pushers: FactshiftSimulationNode[], nodes: FactshiftSimulationNode[], alpha: number, scale = 1): void {
  if (!pushers.length || nodes.length > CROWD_LIMIT) return
  for (const pusher of pushers) {
    for (const other of nodes) {
      if (other === pusher || other.fx != null) continue
      const dx = (other.x ?? 0) - (pusher.x ?? 0)
      const dy = (other.y ?? 0) - (pusher.y ?? 0)
      const distance = Math.hypot(dx, dy)
      const room = ROOM + (pusher.r ?? 0) + (other.r ?? 0)
      if (!distance || distance >= room) continue
      const push = ((room - distance) / room) * PUSH * scale * gainOf(pusher) * alpha * room * 0.05
      other.vx = (other.vx ?? 0) + (dx / distance) * push
      other.vy = (other.vy ?? 0) + (dy / distance) * push
    }
  }
}

/** Heavier than 1 damps more. 1 leaves the written drag. */
function damp(base: number, heavy: number): number {
  return Math.max(0.55, Math.min(0.95, base / heavy))
}

/**
 * Each mark moves as it reads. `tune` is the scene: field is 1, and a held
 * line or the feel card’s word scales settle, lift, wonder, weight, push, cohesion and heat.
 * `still` is a reader who asked for less motion: heat moves nothing for them.
 */
export function operatorForce(
  nodes: FactshiftSimulationNode[],
  alpha: number,
  center: { x: number; y: number },
  tune: SceneTune = FIELD,
  still: boolean = stillAsked(),
): void {
  beat++
  const heatGain = still ? 0 : HEAT * (tune.heat ?? 1)
  const pushers: FactshiftSimulationNode[] = []
  const subjects: FactshiftSimulationNode[] = []
  const measured: FactshiftSimulationNode[] = []
  const settle = SETTLE * tune.settle
  const lift = LIFT * tune.lift
  const heavy = damp(HEAVY, tune.heavy)
  const mass = damp(0.82, tune.heavy)

  const focused: FactshiftSimulationNode[] = []
  const anchorMass = damp(ANCHOR_MASS, tune.heavy)

  for (const node of nodes) {
    if (node.fx != null || node.fy != null) continue
    // Heat: a hot node trembles about its way while the field is warm, its operators or none.
    if (node.heat && heatGain) {
      const phase = phaseOf(node)
      node.vx = (node.vx ?? 0) + Math.cos(phase + beat * HEAT_TURN) * node.heat * heatGain * alpha
      node.vy = (node.vy ?? 0) + Math.sin(phase * 1.7 + beat * HEAT_TURN * 1.3) * node.heat * heatGain * alpha
    }
    const { acts, particle } = readLead(node)
    const gain = gainOf(node)
    if (!gain) continue
    switch (particle) {
      case '#>':
        applyAnchorShare(node, alpha, ANCHOR_HOLD * gain)
        node.vx = (node.vx ?? 0) * anchorMass ** gain
        node.vy = (node.vy ?? 0) * anchorMass ** gain
        break
      case '#!':
        applyCenterPull(node, center, alpha, FOCUS_LEAN * gain)
        focused.push(node)
        break
      default: break
    }
    const lean = node.anchor ? RAISED : 1
    for (const act of acts) switch (act) {
      case '.': node.vy = (node.vy ?? 0) + settle * lean * gain * alpha; break
      case '^': node.vy = (node.vy ?? 0) - lift * lean * gain * alpha; break
      case '*':
        node.vx = (node.vx ?? 0) * heavy ** gain
        node.vy = (node.vy ?? 0) * heavy ** gain
        break
      case '$':
        node.vx = (node.vx ?? 0) * mass ** gain
        node.vy = (node.vy ?? 0) * mass ** gain + settle * 0.55 * lean * gain * alpha
        break
      case '~': applyAnchorShare(node, alpha, -LOOSE * gain); break
      case '=': applyAnchorShare(node, alpha, gain); break
      case '@': applyCenterPull(node, center, alpha, LEAN * gain); break
      case '?': applyCenterPull(node, center, alpha, -WONDER * tune.wonder * gain); break
      case '#': if (!node.anchor) applyRingDetent(node, center, alpha, tune.wonder * gain); break
      case '&': subjects.push(node); break
      case '%': if (!node.anchor) measured.push(node); break
      case '!': pushers.push(node); break
      default: break
    }
  }

  applyCentroidCohesion(subjects, alpha, tune.cohesion)
  applyBaselineLevel(measured, alpha, tune.settle)
  applyActionRoom(pushers, nodes, alpha, tune.push)
  applyActionRoom(focused, nodes, alpha, tune.push * FOCUS_ROOM)
}

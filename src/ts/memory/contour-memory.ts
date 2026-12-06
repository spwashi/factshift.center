// Cognitive and memory model for interacting along the semantic contours of Spw:
//   - expressive reference and inference (reading mode .], scene .), concept .>, and bias edges)
//   - one-to-many expansion (unfolding a single conceptual node into its child parts, stance notes,
//     anchor/siblings, or referenced targets)
//   - fluent conceptual summary and reduction (folding expanded nodes back into one summary node
//     with a content hash and valid Spw card so re-expansion stays lossless and staleness is visible)
//
// Backed directly by the workbench browser reader's partial compilation (partTable, formatPartCard,
// readBias, parse) so only the contour slots actually asked for are parsed.

import {
  formatPartCard,
  parse,
  partSelector,
  partTable,
  readBias,
  type CompiledPart,
  type PartMode,
  type PartReading,
  type PartRef,
  type PartReference,
  type PartScene,
  type PartTable,
} from '../../js/vendor/spw-reader/reader.min.js'
import type { FactshiftSimulationLink, FactshiftSimulationNode } from '../types/global'

export type ExpansionSlot = 'opened' | 'mode' | 'scene' | 'concept'

export type ContourRelationKind = 'contains' | 'refers' | 'annotated_by' | 'anchored_by' | 'beside' | 'bias'

export interface ContourEdge {
  from: string
  to: string
  kind: ContourRelationKind
  label?: string
}

export interface ContourInference {
  part: PartRef
  selector: string
  summary: string
  mode?: PartMode
  scene?: PartScene
  refs?: PartReference[]
  edges: ContourEdge[]
  /** Compiled parts disclosed while inferring, ready for runtime part-memory. */
  compiled: CompiledPart[]
  parses: number
}

export interface ContourExpansionRecord {
  id: string
  parentKey: string
  slot: ExpansionSlot
  selector: string
  /** Hash of the expanded part's body text when available, for staleness detection. */
  hash?: string
  /** Conceptual summary label of the collapsed parent node. */
  summary: string
  /** Valid Spw card for the expanded part. */
  card: string
  spawnedNodeIds: string[]
  at: number
}

export interface ContourExpansionResult {
  record: ContourExpansionRecord
  parentNode: FactshiftSimulationNode
  spawnedNodes: FactshiftSimulationNode[]
  spawnedLinks: FactshiftSimulationLink[]
  edges: ContourEdge[]
  /** Compiled parts disclosed by this expansion, ready for runtime part-memory. */
  compiled: CompiledPart[]
  parses: number
}

export interface ContourReductionResult {
  summaryNode: FactshiftSimulationNode
  removedNodeIds: string[]
  summary: string
  card: string
  selector: string
  hash?: string
  /** Compiled parts disclosed while reducing, ready for runtime part-memory. */
  compiled: CompiledPart[]
}

export interface ContourMemorySnapshot {
  expansions: ContourExpansionRecord[]
  depthByKey: Record<string, number>
}

export interface ContourMemory {
  /** Expand one part along a Spw contour slot (`opened`, `mode`, `scene`, `concept`), turning 1 node into many. */
  expand(source: string, key: string, slot: ExpansionSlot, origin?: { x: number; y: number }): ContourExpansionResult | null
  /** Reduce an active expansion (by id or parent key) back into a single conceptual summary node. */
  reduce(source: string, keyOrId: string, origin?: { x: number; y: number }): ContourReductionResult | null
  /** Infer semantic relationships and summary around one part key. */
  infer(source: string, key: string, path?: string): ContourInference | null
  /** Active expansions, most recent first. */
  active(): readonly ContourExpansionRecord[]
  /** Check whether a kept expansion is stale against updated source text. */
  isStale(source: string, keyOrId: string): boolean
  /** All active expansions whose remembered hash no longer matches `source`. */
  stale(source: string): ContourExpansionRecord[]
  /** Cached PartTable for `source`, shared across contour and zero-parse staleness checks. */
  partTableOf(source: string, path?: string): PartTable
  /** Current disclosure depth (number of active contour expansions) for a key. */
  depthOf(key: string): number
  /** Serializable snapshot for `factshift.contours` storage. */
  snapshot(): ContourMemorySnapshot
  /** Restore kept expansion records from storage. */
  restore(snapshot: ContourMemorySnapshot | null | undefined): void
  /** Clear all tracked expansions. */
  clear(): void
}

const EXPANSION_RADIUS = 96

function compactSummary(part: PartRef, mode?: PartMode, childCount = 0, refCount = 0): string {
  const head = mode?.head?.trim() || part.name
  const traits: string[] = []
  if (childCount > 0) traits.push(`${childCount} ${childCount === 1 ? 'part' : 'parts'}`)
  const noteKeys = mode ? Object.keys(mode.notes) : []
  if (noteKeys.length > 0) traits.push(`${noteKeys.length} ${noteKeys.length === 1 ? 'note' : 'notes'}`)
  if (refCount > 0) traits.push(`→${refCount}`)
  return traits.length ? `${head}[${traits.join(' · ')}]` : head
}

function compileOne(table: PartTable, key: string, reading: PartReading): CompiledPart | null {
  const hits = table.compile(partSelector(key, reading))
  return hits.find(p => p.key === key) ?? hits[0] ?? null
}

/** Hash a part key without forcing a semantic body parse via zero-parse `PartTable.hashOf`. */
function hashOfPart(table: PartTable, key: string): string | undefined {
  return table.hashOf(key) ?? undefined
}

function orbitPosition(origin: { x: number; y: number }, index: number, total: number, radius = EXPANSION_RADIUS): { x: number; y: number } {
  const count = Math.max(1, total)
  const angle = -Math.PI / 2 + (index / count) * Math.PI * 2
  return {
    x: origin.x + Math.cos(angle) * radius,
    y: origin.y + Math.sin(angle) * radius,
  }
}

/**
 * Infer expressive references, stance notes, scene anchors, direct children,
 * and any bias edges around `key` in `source` using lazy partial compilation.
 */
export function inferContour(source: string, key: string, path?: string, existingTable?: PartTable): ContourInference | null {
  const table = existingTable ?? partTable(source, path ? { path } : undefined)
  const opened = compileOne(table, key, 'opened')
  if (!opened) return null
  const modePart = compileOne(table, key, 'mode')
  const scenePart = compileOne(table, key, 'scene')
  const conceptPart = compileOne(table, key, 'concept')

  const edges: ContourEdge[] = []
  for (const child of opened.parts ?? []) {
    edges.push({ from: opened.key, to: child.key, kind: 'contains', label: child.kind })
  }
  if (modePart?.mode) {
    for (const noteKey of Object.keys(modePart.mode.notes)) {
      edges.push({ from: opened.key, to: `${opened.key}.${noteKey}`, kind: 'annotated_by', label: noteKey })
    }
  }
  if (scenePart?.scene) {
    if (scenePart.scene.anchor) {
      edges.push({ from: `#>${scenePart.scene.anchor}`, to: opened.key, kind: 'anchored_by', label: '#>' })
    }
    for (const sibling of scenePart.scene.beside) {
      edges.push({ from: opened.key, to: sibling, kind: 'beside' })
    }
  }
  for (const ref of conceptPart?.refs ?? []) {
    edges.push({ from: opened.key, to: ref.part ?? ref.text, kind: 'refers', label: ref.text })
  }

  // Also infer bias edges if this part expresses `=bias[axis]`.
  const slice = source.slice(opened.span[0], opened.span[1])
  if (slice.includes('=bias')) {
    const parsed = parse(slice, { eventPolicy: 'none' })
    const rootExpr = (parsed.ast as { expression?: { expressions?: unknown[] } } | undefined)?.expression
    for (const expr of rootExpr?.expressions ?? []) {
      const terms = (expr as { terms?: unknown[] })?.terms ?? []
      for (const term of terms) {
        const bias = readBias(term)
        if (!bias) continue
        for (const target of bias.targets) {
          edges.push({ from: opened.key, to: target.raw, kind: 'bias', label: `${bias.axis}${target.sign ?? ''}` })
        }
      }
    }
  }

  const ref: PartRef = { key: opened.key, name: opened.name, kind: opened.kind, line: opened.line }
  const compiled = [opened, modePart, scenePart, conceptPart].filter((part): part is CompiledPart => Boolean(part))
  return {
    part: ref,
    selector: opened.selector,
    summary: compactSummary(ref, modePart?.mode, opened.parts?.length ?? 0, conceptPart?.refs?.length ?? 0),
    mode: modePart?.mode,
    scene: scenePart?.scene,
    refs: conceptPart?.refs,
    edges,
    compiled,
    parses: table.parses,
  }
}

/**
 * Turn one conceptual node (`key`) into many canvas nodes and typed links along
 * the requested semantic contour (`opened`, `mode`, `scene`, or `concept`).
 */
export function expandContourNode(
  source: string,
  key: string,
  slot: ExpansionSlot,
  origin: { x: number; y: number } = { x: 0, y: 0 },
  path?: string,
  existingTable?: PartTable,
): ContourExpansionResult | null {
  const table = existingTable ?? partTable(source, path ? { path } : undefined)
  const parsesBefore = table.parses
  const target = compileOne(table, key, slot)
  if (!target) return null
  const modePart = slot === 'mode' ? target : compileOne(table, target.key, 'mode')
  const partHash = hashOfPart(table, target.key)
  const openedPart = slot === 'opened' ? target : compileOne(table, target.key, 'opened')
  const childCount = openedPart?.parts?.length ?? 0
  const parentId = `contour:${target.key}`
  const summary = compactSummary(
    { key: target.key, name: target.name, kind: target.kind, line: target.line },
    modePart?.mode,
    childCount,
    target.refs?.length ?? 0,
  )

  const parentNode: FactshiftSimulationNode = {
    id: parentId,
    identity: target.key,
    name: modePart?.mode?.head || target.name,
    caption: summary,
    frame: modePart?.mode?.frame,
    x: origin.x,
    y: origin.y,
    vx: 0,
    vy: 0,
  }

  const spawnedNodes: FactshiftSimulationNode[] = []
  const spawnedLinks: FactshiftSimulationLink[] = []
  const edges: ContourEdge[] = []

  const addSpawn = (
    id: string,
    name: string,
    kind: ContourRelationKind,
    index: number,
    total: number,
    extra: Partial<FactshiftSimulationNode> = {},
    reverse = false,
  ): void => {
    const pos = orbitPosition(origin, index, total)
    spawnedNodes.push({ id, name, x: pos.x, y: pos.y, vx: 0, vy: 0, ...extra })
    spawnedLinks.push({
      source: reverse ? id : parentId,
      target: reverse ? parentId : id,
      kind,
    } as FactshiftSimulationLink)
    edges.push({ from: reverse ? name : target.key, to: reverse ? target.key : name, kind })
  }

  if (slot === 'opened') {
    const kids = target.parts ?? []
    kids.forEach((child, index) => {
      addSpawn(`contour:${child.key}`, child.name, 'contains', index, kids.length, {
        identity: child.key,
        caption: child.kind === 'field' ? `${child.name} (field)` : `${child.name} (${child.kind})`,
      })
    })
  } else if (slot === 'mode' && target.mode) {
    const notes = Object.entries(target.mode.notes)
    const total = notes.length + (target.mode.frame ? 1 : 0)
    let cursor = 0
    if (target.mode.frame) {
      addSpawn(`contour:${target.key}:frame`, `#:${target.mode.frame}`, 'annotated_by', cursor++, total, {
        mark: '#:',
        caption: `[${target.mode.frame}]`,
      })
    }
    for (const [noteName, noteVal] of notes) {
      addSpawn(`contour:${target.key}:${noteName}`, noteName, 'annotated_by', cursor++, total, {
        mark: '~#',
        caption: typeof noteVal === 'string' ? noteVal : JSON.stringify(noteVal),
      })
    }
  } else if (slot === 'scene' && target.scene) {
    const { anchor, beside } = target.scene
    const total = (anchor ? 1 : 0) + beside.length
    let cursor = 0
    if (anchor) {
      addSpawn(`contour:anchor:${anchor}`, `#>${anchor}`, 'anchored_by', cursor++, total, { mark: '#>' }, true)
    }
    for (const sibling of beside) {
      addSpawn(`contour:${sibling}`, sibling.split('.').pop() ?? sibling, 'beside', cursor++, total, { identity: sibling })
    }
  } else if (slot === 'concept') {
    const refs = target.refs ?? []
    refs.forEach((ref, index) => {
      const targetKey = ref.part ?? ref.text
      const label = ref.part ? (ref.part.split('.').pop() ?? ref.part) : ref.text
      addSpawn(`contour:ref:${target.key}:${index}`, label, 'refers', index, refs.length, {
        identity: targetKey,
        caption: ref.part ? `${ref.text} → ${ref.part}` : ref.text,
      })
    })
  }

  const card = formatPartCard(target)
  const record: ContourExpansionRecord = {
    id: `${target.key}:${slot}`,
    parentKey: target.key,
    slot,
    selector: target.selector,
    hash: partHash,
    summary,
    card,
    spawnedNodeIds: spawnedNodes.map(n => String(n.id)),
    at: Date.now(),
  }

  const compiled = [...new Set([openedPart, modePart, target].filter((part): part is CompiledPart => Boolean(part)))]
  return {
    record,
    parentNode,
    spawnedNodes,
    spawnedLinks,
    edges,
    compiled,
    parses: table.parses - parsesBefore,
  }
}

/**
 * Reduce an expanded contour back into a single fluent conceptual summary node,
 * preserving its selector, Spw card, and body hash for lossless re-expansion.
 */
export function reduceContourNodes(
  source: string,
  record: ContourExpansionRecord,
  origin: { x: number; y: number } = { x: 0, y: 0 },
  existingTable?: PartTable,
): ContourReductionResult {
  const table = existingTable ?? partTable(source)
  const bodyPart = compileOne(table, record.parentKey, 'body')
  const modePart = compileOne(table, record.parentKey, 'mode')
  const conceptPart = compileOne(table, record.parentKey, 'concept')
  const ref: PartRef = bodyPart
    ? { key: bodyPart.key, name: bodyPart.name, kind: bodyPart.kind, line: bodyPart.line }
    : { key: record.parentKey, name: record.parentKey.split('.').pop() ?? record.parentKey, kind: 'body', line: 1 }

  const summary = compactSummary(ref, modePart?.mode, bodyPart?.parts?.length ?? 0, conceptPart?.refs?.length ?? 0)
  const card = bodyPart ? formatPartCard(bodyPart) : record.card
  const summaryNode: FactshiftSimulationNode = {
    id: `contour:${record.parentKey}`,
    identity: record.parentKey,
    name: modePart?.mode?.head || ref.name,
    caption: summary,
    frame: modePart?.mode?.frame,
    x: origin.x,
    y: origin.y,
    vx: 0,
    vy: 0,
  }

  const compiled = [modePart, conceptPart, bodyPart].filter((part): part is CompiledPart => Boolean(part))
  return {
    summaryNode,
    removedNodeIds: [...record.spawnedNodeIds],
    summary,
    card,
    selector: bodyPart?.selector ?? record.selector,
    hash: bodyPart?.hash ?? record.hash,
    compiled,
  }
}

/** Stateful cognitive memory tracking active expansions, disclosure depth, and hash staleness. */
export function createContourMemory(limit = 32): ContourMemory {
  const records = new Map<string, ContourExpansionRecord>()
  // Reuse the last PartTable across infer/expand/reduce/isStale calls on the same surface.
  let cached: { source: string; path?: string; table: PartTable } | null = null

  const tableFor = (source: string, path?: string): PartTable => {
    if (cached && cached.source === source && cached.path === path) {
      return cached.table
    }
    const table = partTable(source, path ? { path } : undefined)
    cached = { source, path, table }
    return table
  }

  const findRecord = (keyOrId: string): ContourExpansionRecord | undefined => {
    if (records.has(keyOrId)) return records.get(keyOrId)
    for (const rec of records.values()) {
      if (rec.parentKey === keyOrId) return rec
    }
    return undefined
  }

  return {
    expand(source, key, slot, origin) {
      const result = expandContourNode(source, key, slot, origin, undefined, tableFor(source))
      if (!result) return null
      records.delete(result.record.id)
      records.set(result.record.id, result.record)
      if (records.size > limit) {
        const oldest = records.keys().next().value
        if (oldest !== undefined) records.delete(oldest)
      }
      return result
    },
    reduce(source, keyOrId, origin) {
      const rec = findRecord(keyOrId)
      if (!rec) return null
      records.delete(rec.id)
      return reduceContourNodes(source, rec, origin, tableFor(source))
    },
    infer(source, key, path) {
      return inferContour(source, key, path, tableFor(source, path))
    },
    active() {
      return [...records.values()].reverse()
    },
    isStale(source, keyOrId) {
      const rec = findRecord(keyOrId)
      if (!rec?.hash) return false
      const currentHash = hashOfPart(tableFor(source), rec.parentKey)
      return !currentHash || currentHash !== rec.hash
    },
    stale(source) {
      const table = tableFor(source)
      const out: ContourExpansionRecord[] = []
      for (const rec of records.values()) {
        if (!rec.hash) continue
        const currentHash = hashOfPart(table, rec.parentKey)
        if (!currentHash || currentHash !== rec.hash) out.push(rec)
      }
      return out
    },
    partTableOf(source, path) {
      return tableFor(source, path)
    },
    depthOf(key) {
      let count = 0
      for (const rec of records.values()) if (rec.parentKey === key) count++
      return count
    },
    snapshot() {
      const depthByKey: Record<string, number> = {}
      const expansions = [...records.values()]
      for (const rec of expansions) depthByKey[rec.parentKey] = (depthByKey[rec.parentKey] ?? 0) + 1
      return { expansions, depthByKey }
    },
    restore(snapshot) {
      records.clear()
      for (const rec of snapshot?.expansions ?? []) records.set(rec.id, rec)
    },
    clear() {
      records.clear()
      cached = null
    },
  }
}

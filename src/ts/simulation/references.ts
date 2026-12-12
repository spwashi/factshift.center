// Explicit written reference extraction and resolution across canvas nodes.
//
// Makes references visible and actionable on both held lines (`line-anatomy.ts`)
// and whole-file maps (`file-map.ts`): `@target`, `~"#anchor"`, `~#anchor`,
// `~"./file.spw"`, and partial-compile slot selectors (`part.>`, `part.]`,
// `part.)`, `part.}`). Pure: no DOM dependencies.
import type { FactshiftSimulationLink, FactshiftSimulationNode } from '../types/global'

export type ReferenceKind = 'perspective' | 'anchor' | 'path' | 'selector'

/**
 * How a line's written references read (reading.ts): drawn, a line from the
 * name to what it names; near, a line that also draws what it names near;
 * hidden, none, so the line reads by its structure alone.
 */
export const REFERENCE_READINGS = ['drawn', 'near', 'hidden'] as const
export type ReferenceReading = (typeof REFERENCE_READINGS)[number]

/** How hard a written reference pulls in each reading: drawn only shows it (relations.ts pullOf). */
export const REFERENCE_PULL: Readonly<Record<ReferenceReading, number>> = Object.freeze({ drawn: 0, near: 0.12, hidden: 0 })

export interface ExtractedReference {
  kind: ReferenceKind
  /** Exact text written in the expression (e.g. `@signals`, `~"#entry"`, `~"./seed.spw"`, `concept.>`). */
  raw: string
  /** Normalized lookup key (e.g. `signals`, `entry`, `./seed.spw`, `concept`). */
  target: string
  /** Optional slot suffix for selector refs (`]`, `}`, `)`, `>`). */
  slot?: 'mode' | 'body' | 'scene' | 'concept'
}

const SLOT_BY_SUFFIX: Record<string, ExtractedReference['slot']> = {
  ']': 'mode',
  '}': 'body',
  ')': 'scene',
  '>': 'concept',
}

const normalizeKey = (value: string): string =>
  value
    .trim()
    .replace(/^[~?!@*^#&=%$.:>]+/, '')
    .replace(/^[[(<{"'`]|[\])>}"'`]$/g, '')
    .replace(/^[~?!@*^#&=%$.:>]+|[~?!@*^#&=%$.:>]+$/g, '')
    .trim()
    .toLowerCase()

const endId = (end: unknown): string =>
  String(typeof end === 'object' && end !== null ? (end as FactshiftSimulationNode).id ?? '' : end ?? '')

/** Extract written Spw references from a single expression fragment or field value. */
export function extractReferences(text: string): ExtractedReference[] {
  const src = String(text ?? '')
  if (!src.trim()) return []
  const found: ExtractedReference[] = []
  const seen = new Set<string>()
  const push = (ref: ExtractedReference): void => {
    const key = `${ref.kind}:${ref.target.toLowerCase()}:${ref.slot ?? ''}`
    if (!ref.target || seen.has(key)) return
    seen.add(key)
    found.push(ref)
  }

  // 1. Quoted tilde references: ~"#anchor" or ~"./path.spw"
  const quoted = /~["']([^"'\n]+)["']/g
  for (const match of src.matchAll(quoted)) {
    const inner = match[1].trim()
    if (!inner) continue
    if (inner.startsWith('#')) {
      const target = inner.slice(1).trim()
      if (target) push({ kind: 'anchor', raw: match[0], target })
    } else {
      push({ kind: 'path', raw: match[0], target: inner })
    }
  }

  // Strip quoted segments before scanning bare @name / ~#anchor / part.> tokens
  // so email addresses or prose inside quotes are not mistaken for references.
  const stripped = src.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, ' ')

  // 2. Unquoted anchor references: ~#anchor
  const anchors = /(?<![\p{L}\p{N}_])~#([\p{L}\p{N}_.-]+)/gu
  for (const match of stripped.matchAll(anchors)) {
    const target = match[1].replace(/[.:]+$/, '')
    if (target) push({ kind: 'anchor', raw: match[0], target })
  }

  // 3. Perspective / target references: @name or @scope.name
  const perspectives = /(?<![\p{L}\p{N}_])@([\p{L}\p{N}_][\p{L}\p{N}_.-]*)/gu
  for (const match of stripped.matchAll(perspectives)) {
    const target = match[1].replace(/[.:]+$/, '')
    if (target) push({ kind: 'perspective', raw: match[0], target })
  }

  // 4. Partial-compile slot selectors: part.> / part.] / part.) / part.}
  const selectors = /(?<![\p{L}\p{N}_])([\p{L}\p{N}_][\p{L}\p{N}_.-]*)\.([\]})>])/gu
  for (const match of stripped.matchAll(selectors)) {
    const target = match[1]
    const suffix = match[2]
    const slot = SLOT_BY_SUFFIX[suffix]
    if (target && slot) push({ kind: 'selector', raw: match[0], target, slot })
  }

  return found
}

/** Candidate keys by which a canvas node may be referenced (`@name`, `~"#anchor"`, `part.>`). */
export function nodeTargetKeys(node: FactshiftSimulationNode): string[] {
  if (node.particle || node.absent || node.form === 'literal') return []
  const kind = String(node.kind ?? '')
  if (/\b(before|after)\b/.test(kind)) return []
  const keys = new Set<string>()
  const name = String(node.name ?? '').trim()
  const base = normalizeKey(name)
  if (base && !/\s/.test(base)) keys.add(base)
  if (base.includes('.')) {
    const tail = base.split('.').pop()
    if (tail) keys.add(tail)
  }
  // A binding part written `key: value` exposes `key` as a targetable name.
  const fieldMatch = /^([~?!@*^#&=%$]*)([\p{L}\p{N}_-]+)\s*[:=]/u.exec(name)
  if (fieldMatch?.[2]) keys.add(fieldMatch[2].toLowerCase())
  return [...keys]
}

const isStructuralOwner = (node: FactshiftSimulationNode): boolean => {
  const kind = String(node.kind ?? '')
  return /\bword\b/.test(kind) || /\bconcept\b/.test(kind) || /\bscene\b/.test(kind)
}

/**
 * Link nodes within a held line whose written references (`@target`, `~"#anchor"`,
 * `~#anchor`, `part.>`) resolve to another node in the same expression, as the
 * reading asks: drawn, near (pulling), or hidden (none).
 */
export function linkNodeReferences(
  nodes: readonly FactshiftSimulationNode[],
  existingLinks: readonly FactshiftSimulationLink[] = [],
  anatomyKind = 'anatomy',
  colorindex = 8,
  reading: ReferenceReading = 'drawn',
): FactshiftSimulationLink[] {
  if (reading === 'hidden') return []
  const targets = new Map<string, FactshiftSimulationNode[]>()
  for (const node of nodes) {
    if (!node.id) continue
    for (const key of nodeTargetKeys(node)) {
      const bucket = targets.get(key)
      if (bucket) bucket.push(node)
      else targets.set(key, [node])
    }
  }

  const seenPairs = new Set<string>()
  for (const link of existingLinks) {
    const a = endId(link.source)
    const b = endId(link.target)
    if (a && b) {
      seenPairs.add(`${a}->${b}`)
      seenPairs.add(`${b}->${a}`)
    }
  }

  const links: FactshiftSimulationLink[] = []
  for (const node of nodes) {
    if (!node.id || node.particle || node.absent || node.form === 'literal') continue
    const kind = String(node.kind ?? '')
    if (/\b(before|after)\b/.test(kind)) continue
    const rawText = String(node.name ?? '')
    const refs = extractReferences(rawText)
    if (!refs.length) continue
    const sourceId = String(node.id)

    for (const ref of refs) {
      if (ref.kind === 'path') continue
      const lookup = ref.target.toLowerCase()
      const candidates = targets.get(lookup) ?? (lookup.includes('.') ? targets.get(lookup.split('.').pop()!) : undefined)
      if (!candidates?.length) continue
      // Prefer a word/concept/scene owner over a plain part, never self-link.
      const match = candidates
        .filter(candidate => String(candidate.id) !== sourceId)
        .sort((a, b) => Number(isStructuralOwner(b)) - Number(isStructuralOwner(a)))[0]
      if (!match?.id) continue
      const targetId = String(match.id)
      const pairKey = `${sourceId}->${targetId}`
      if (seenPairs.has(pairKey)) continue
      seenPairs.add(pairKey)
      links.push({
        source: sourceId,
        target: targetId,
        strength: REFERENCE_PULL[reading],
        colorindex: ref.kind === 'perspective' ? 7 : ref.kind === 'anchor' ? 12 : colorindex,
        kind: `${anatomyKind} + refers`,
        refText: ref.raw,
        refKind: ref.kind,
      })
    }
  }
  return links
}

/** Resolve one extracted reference against a canvas node list (`@target`, `~"#anchor"`, `part.>`). */
export function resolveReferenceNode(
  ref: ExtractedReference,
  nodes: readonly FactshiftSimulationNode[],
  excludeId?: string,
): FactshiftSimulationNode | null {
  if (ref.kind === 'path') return null
  const wanted = ref.target.toLowerCase()
  const tail = wanted.includes('.') ? wanted.split('.').pop()! : wanted
  const matches = nodes.filter(node => {
    if (!node.id || String(node.id) === excludeId) return false
    const keys = nodeTargetKeys(node)
    return keys.includes(wanted) || keys.includes(tail)
  })
  if (!matches.length) return null
  return matches.sort((a, b) => Number(isStructuralOwner(b)) - Number(isStructuralOwner(a)))[0]
}

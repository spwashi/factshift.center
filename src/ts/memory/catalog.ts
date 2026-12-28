// What the canvas keeps in this browser, said in the reader's words. Each kind
// names the key a module writes and what it holds; the remember panel
// (debug's kept face, modes/debug/kept.ts) lists what is there, by reach, and can
// forget it. A key the catalog does not name is still listed, by its key, so
// the panel never hides what the browser holds.
//
//   this page      kept for the address open now (`<page>@<key>`, spwashi storage)
//   what you made  lines, the thread, kept lines, moved containers, pins, files
//   how you like   habits: what a tap or drag does, the hand, the title, readings
//
// Pure: it reads and removes through the Storage it is given.

export type MemoryGroup = 'page' | 'made' | 'habit' | 'other'

export interface MemoryKind {
  key: string
  /** The key is a prefix: every key that starts with it is this kind. */
  prefix?: boolean
  group: Exclude<MemoryGroup, 'page' | 'other'>
  what: string
  unit?: readonly [one: string, many: string]
  /** The value is a moment, in ms: said as a date and time. */
  time?: boolean
}

export interface PageKind {
  key: string
  group: 'page' | 'habit'
  what: string
  unit?: readonly [one: string, many: string]
}

export interface MemoryRow {
  id: string
  group: MemoryGroup
  what: string
  amount: string
  keys: string[]
}

export interface MemoryReading {
  rows: MemoryRow[]
  /** Things kept for other addresses, counted, not listed. */
  otherPages: { pages: number; items: number; keys: string[] }
}

export interface MemoryStratumMeta {
  id: MemoryGroup | 'stage' | 'visit'
  title: string
  reach: string
  resetVerb: string
}

/**
 * The five strata of Factshift memory, ordered from fastest/ephemeral to
 * slowest/durable so every reset verb and Debug -> Kept section names one scope.
 */
export const MEMORY_STRATA: readonly MemoryStratumMeta[] = [
  { id: 'stage', title: 'live stage', reach: 'on screen now · nodes, links, bloom, camera & held line', resetVerb: '!empty' },
  { id: 'visit', title: 'this visit', reach: 'clears on tab reload · registers, parts & active contours', resetVerb: 'forget layer' },
  { id: 'page', title: 'this page', reach: 'saved for this address · nodes, prompt, container frames & pins', resetVerb: '!clear' },
  { id: 'made', title: 'authored corpus', reach: 'kept in this browser · threads, lines, comparisons & .spw files', resetVerb: '!clear-docs' },
  { id: 'habit', title: 'instrument habits', reach: 'kept across visits · look, .spw settings, pinch & gestures', resetVerb: '!reset' },
]

const LINES = ['line', 'lines'] as const

export const MEMORY_KINDS: readonly MemoryKind[] = [
  { key: 'factshift.lines', group: 'made', what: 'lines this browser has held', unit: LINES },
  { key: 'factshift.talk', group: 'made', what: 'the thread in the Spw window', unit: LINES },
  { key: 'factshift.kept', group: 'made', what: 'lines kept to compare', unit: LINES },
  { key: 'factshift.spw-tree.v1', group: 'made', what: 'Spw files opened here', unit: ['part', 'parts'] },
  { key: 'factshift.contours', group: 'made', what: 'expanded semantic contours and summaries', unit: ['contour', 'contours'] },
  { key: 'factshift.regions', group: 'made', what: 'containers moved or resized', unit: ['container', 'containers'] },
  { key: 'factshift.pins', group: 'made', what: 'words pinned to the stage', unit: ['word', 'words'] },
  { key: 'factshift.saved-at', group: 'made', what: 'when nodes were last kept', time: true },
  { key: 'factshift.title', group: 'habit', what: 'where the title sits' },
  { key: 'factshift.settings', group: 'habit', what: 'canvas settings document (.spw)' },
  { key: 'factshift.pinch', group: 'habit', what: 'how pinch scales or jumps' },
  { key: 'factshift.reading.', prefix: true, group: 'habit', what: 'how the canvas reads a line' },
  { key: 'factshift.tie', group: 'habit', what: 'how a drop becomes a tie' },
  { key: 'factshift.drag', group: 'habit', what: 'what a drag does' },
  { key: 'factshift.tap', group: 'habit', what: 'what a tap does' },
  { key: 'factshift.hand', group: 'habit', what: 'how a hand feels' },
  { key: 'factshift.names', group: 'habit', what: 'the word new nodes are named from' },
  { key: 'factshift.stage-mark', group: 'habit', what: 'where a node with no home rests' },
  { key: 'factshift.spw-trace', group: 'habit', what: 'whether a run keeps its steps' },
  { key: 'factshift.menu.', prefix: true, group: 'habit', what: 'the verbs the [...] menu shows first' },
  { key: 'factshift.folds', group: 'habit', what: 'which node cards stay open', unit: ['card', 'cards'] },
  { key: 'factshift.feel-parameters', group: 'habit', what: 'whether the feel shows its parameters' },
  { key: 'factshift.reference-timing', group: 'habit', what: 'how long a still hand rests before an answer' },
  { key: 'factshift.lens', group: 'habit', what: 'where the lens was placed' },
  { key: 'factshift.gestures.found', group: 'habit', what: 'gestures found by playing', unit: ['gesture', 'gestures'] },
  { key: 'factshift.landmarks-taught', group: 'habit', what: 'landmarks already pointed out', unit: ['landmark', 'landmarks'] },
]

/** Kept per address, in spwashi storage as `<page>@<key>`. */
export const PAGE_KINDS: readonly PageKind[] = [
  { key: 'parameters.nodes-input', group: 'page', what: 'nodes saved for this page', unit: ['node', 'nodes'] },
  { key: 'nodes', group: 'page', what: 'nodes cached for this page', unit: ['node', 'nodes'] },
  { key: 'parameters.spw-parse-field', group: 'page', what: 'what was in the Spw prompt' },
  { key: 'filter-query', group: 'habit', what: 'the last filter' },
  { key: 'map-cast', group: 'habit', what: 'the last rewrite' },
]

type Readable = Pick<Storage, 'length' | 'key' | 'getItem'>

function storedKeys(storage: Readable): string[] {
  const keys: string[] = []
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (key !== null) keys.push(key)
  }
  return keys.sort()
}

const plural = (count: number, unit: readonly [string, string]) => `${count} ${count === 1 ? unit[0] : unit[1]}`

/** How much a stored value holds, in the kind's unit, or the value itself when it is a word. */
export function amountOf(raw: string | null, unit?: readonly [string, string]): string {
  if (raw === null) return ''
  let value: unknown = raw
  try {
    value = JSON.parse(raw)
  } catch {
    // A plain string, kept as written.
  }
  if (Array.isArray(value)) return plural(value.length, unit ?? ['entry', 'entries'])
  if (value && typeof value === 'object') return plural(Object.keys(value).length, unit ?? ['entry', 'entries'])
  if (value === null || value === '') return 'empty'
  const said = String(value)
  if (unit) return said.length > 24 ? `${said.length} characters` : said
  return said.length > 24 ? `${said.slice(0, 23)}…` : said
}

/** A kept moment as a short date and time, in the reader's own format. */
export function momentOf(raw: string | null): string {
  const at = Number(raw)
  if (!raw || !Number.isFinite(at) || at <= 0) return amountOf(raw)
  return new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Everything the canvas keeps in this storage, grouped, with this page's items apart. */
export function readMemory(storage: Readable, pageKey: string): MemoryReading {
  const keys = storedKeys(storage)
  const rows: MemoryRow[] = []
  const claimed = new Set<string>()

  for (const kind of PAGE_KINDS) {
    const key = `${pageKey}@${kind.key}`
    if (!keys.includes(key)) continue
    claimed.add(key)
    rows.push({ id: `page:${kind.key}`, group: kind.group, what: kind.what, amount: amountOf(storage.getItem(key), kind.unit), keys: [key] })
  }

  for (const kind of MEMORY_KINDS) {
    const held = keys.filter(key => (kind.prefix ? key.startsWith(kind.key) : key === kind.key))
    if (!held.length) continue
    held.forEach(key => claimed.add(key))
    const amount = kind.prefix
      ? plural(held.length, ['choice', 'choices'])
      : kind.time
        ? momentOf(storage.getItem(held[0]))
        : amountOf(storage.getItem(held[0]), kind.unit)
    rows.push({ id: kind.key, group: kind.group, what: kind.what, amount, keys: held })
  }

  const elsewhere = keys.filter(key => !claimed.has(key) && key.includes('@') && !key.startsWith(`${pageKey}@`))
  const pages = new Set(elsewhere.map(key => key.slice(0, key.indexOf('@'))))

  for (const key of keys) {
    if (claimed.has(key) || elsewhere.includes(key)) continue
    if (!key.startsWith('factshift.') && !key.startsWith(`${pageKey}@`)) continue
    rows.push({ id: key, group: 'other', what: key, amount: amountOf(storage.getItem(key)), keys: [key] })
  }

  return { rows, otherPages: { pages: pages.size, items: elsewhere.length, keys: elsewhere } }
}

/** Remove what a row holds; returns the keys removed. */
export function forgetRow(storage: Pick<Storage, 'removeItem'>, row: Pick<MemoryRow, 'keys'>): string[] {
  row.keys.forEach(key => storage.removeItem(key))
  return row.keys
}

/** Remove every key belonging to a single memory stratum group. */
export function forgetGroup(
  storage: Pick<Storage, 'removeItem'>,
  rows: readonly MemoryRow[],
  group: MemoryGroup,
): string[] {
  const removed: string[] = []
  for (const row of rows) {
    if (row.group !== group) continue
    for (const key of row.keys) {
      storage.removeItem(key)
      removed.push(key)
    }
  }
  return removed
}

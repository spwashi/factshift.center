import {
  descriptorForKey,
  PART_LENS,
  readRememberedPart,
  RegisterBank,
  rememberedPartKeys,
  rememberParts,
  staleParts,
} from 'spw-workbench/runtime'
import { $register } from '@spwashi/spw-seed'
import type { CompiledPart as SeedCompiledPart, PartTable as SeedPartTable } from '@spwashi/spw-seed'
import type {
  EvictionPlan,
  MemoryBudget,
  MemoryPressureReport,
  RegisterDescriptor,
  RegisterSnapshot,
  RegisterWriteOptions,
  RememberedPartView,
  RememberPartsOptions,
  RuntimePacket,
  RuntimeRecord,
  RuntimeValue,
  StalePartEntry,
} from 'spw-workbench/runtime'
import type { CompiledPart as ReaderCompiledPart, PartTable as ReaderPartTable } from '../../js/vendor/spw-reader/reader.min'

import type {
  FactshiftOperatorPriming,
  FactshiftSimulationNode,
} from '../types/global'

const PRIME_CONTEXT_ELEMENT_ID = 'spw-prime-context'
const SELECTION_CONTEXT_ELEMENT_ID = 'spw-selection-context'
const PRIME_SOURCE = 'factshift.spw.prime'
const SELECTION_SOURCE = 'factshift.selection'

const SUBJECT_DESCRIPTOR: RegisterDescriptor = {
  name: 'Selected Subject',
  accessMode: 'category',
  containerAffinity: 'category',
}

const SUBJECT_NODE_DESCRIPTOR: RegisterDescriptor = {
  name: 'Selected Node',
  accessMode: 'perspective',
  containerAffinity: 'perspective',
}

const SUBJECT_FOCUS_DESCRIPTOR: RegisterDescriptor = {
  name: 'Focused Subject',
  accessMode: 'perspective',
  containerAffinity: 'perspective',
}

type SpwPrimePreset = FactshiftOperatorPriming & {
  wrapPrefix: string
  wrapSuffix: string
}

const PRIME_PRESETS: Record<FactshiftOperatorPriming['id'], SpwPrimePreset> = {
  collapse: {
    id: 'collapse',
    operator: '*',
    label: 'collapse boon',
    scaffold: '*boon{}',
    shortcut: '*',
    shortcutLabel: 'Shift+8',
    valence: ['boon'],
    wrapPrefix: '*boon{',
    wrapSuffix: '}',
  },
  observe: {
    id: 'observe',
    operator: '@',
    label: 'observe',
    scaffold: '@{}',
    shortcut: '@',
    shortcutLabel: 'Shift+2',
    wrapPrefix: '@{',
    wrapSuffix: '}',
  },
  resonate: {
    id: 'resonate',
    operator: '#',
    label: 'resonate',
    scaffold: '#[]',
    shortcut: '#',
    shortcutLabel: 'Shift+3',
    wrapPrefix: '#[',
    wrapSuffix: ']',
  },
  couple: {
    id: 'couple',
    operator: '<>',
    label: 'couple',
    scaffold: '<>[]',
    shortcut: '>',
    shortcutLabel: 'Shift+.',
    wrapPrefix: '<>[',
    wrapSuffix: ']',
  },
}

function summarizeNodeLabel(
  node: FactshiftSimulationNode,
  index: number,
): string {
  const label = node.name ?? node.identity ?? String(node.id ?? `node ${index + 1}`)
  return label.length > 28 ? `${label.slice(0, 25)}...` : label
}

function nodeRecord(
  node: FactshiftSimulationNode,
  index: number,
): RuntimeRecord {
  const record: RuntimeRecord = {
    index,
    selected: true,
  }

  if (node.id !== undefined && node.id !== null) {
    record.id = String(node.id)
  }
  if (node.identity) {
    record.identity = node.identity
  }
  if (node.name) {
    record.name = node.name
  }
  if (node.kind) {
    record.kind = node.kind
  }
  if (node.url) {
    record.url = node.url
  }
  if (typeof node.x === 'number' && Number.isFinite(node.x)) {
    record.x = Math.round(node.x)
  }
  if (typeof node.y === 'number' && Number.isFinite(node.y)) {
    record.y = Math.round(node.y)
  }
  if (node.dimensions) {
    record.dimensions = { ...node.dimensions }
  }
  if (Array.isArray(node.layer) && node.layer.length > 0) {
    record.layer = [...node.layer]
  }

  return record
}

function colorLayer(node: FactshiftSimulationNode): string | null {
  const value = node.colorindex
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? '').split('-').reverse()[0] ?? '', 10)
  return Number.isNaN(parsed) ? null : `@${parsed}`
}

function nodePacket(
  node: FactshiftSimulationNode,
  index: number,
): RuntimePacket {
  const layer = colorLayer(node)
  return {
    kind: 'node',
    concept: node.kind,
    definition: summarizeNodeLabel(node, index),
    sourceRef: String(node.id ?? node.identity ?? `node:${index}`),
    tags: layer ? ['factshift', 'selection', 'node', layer] : ['factshift', 'selection', 'node'],
    payload: nodeRecord(node, index),
  }
}

function selectionPacket(
  selectedNodes: FactshiftSimulationNode[],
): RuntimePacket {
  return {
    kind: 'selection',
    concept: 'factshift-selection',
    mode: 'spw',
    definition: selectedNodes.length ? `selection[${selectedNodes.length}]` : 'selection[]',
    sourceRef: 'factshift:selected',
    tags: ['factshift', 'selection'],
    payload: selectedNodes.map((node, index) => nodePacket(node, index)),
  }
}

function selectionWriteOptions(
  registerRole: string,
  descriptor: RegisterDescriptor,
  frames: Record<string, unknown> = {},
): RegisterWriteOptions {
  return {
    source: SELECTION_SOURCE,
    operator: '@',
    registerRole,
    descriptor,
    semanticFrames: {
      host: 'factshift',
      context: 'selection',
      ...frames,
    },
    phase: 'pragmatic',
  }
}

function primePacket(
  prime: FactshiftOperatorPriming,
  selectedNodes: FactshiftSimulationNode[],
): RuntimePacket {
  return {
    kind: 'operator',
    concept: 'factshift-spw-prime',
    mode: 'spw',
    definition: prime.label,
    sourceRef: `factshift:prime:${prime.operator}`,
    tags: ['factshift', 'spw', 'prime', prime.id],
    payload: {
      operator: prime.operator,
      valence: [...(prime.valence ?? [])],
      label: prime.label,
      scaffold: prime.scaffold,
      selectedCount: selectedNodes.length,
    },
  }
}

function primeWriteOptions(
  prime: FactshiftOperatorPriming,
  registerRole: string,
  frames: Record<string, unknown> = {},
): RegisterWriteOptions {
  return {
    source: PRIME_SOURCE,
    operator: prime.operator,
    registerRole,
    valence: prime.valence,
    descriptor: {
      ...descriptorForKey(prime.operator),
      name: prime.label,
    },
    semanticFrames: {
      host: 'factshift',
      context: 'spw-prime',
      label: prime.label,
      shortcut: prime.shortcutLabel,
      ...frames,
    },
    phase: 'pragmatic',
  }
}

function seedSelectionRegisters(
  registers: RegisterBank,
  selectedNodes: FactshiftSimulationNode[],
): void {
  registers.set(
    $register`subject`,
    selectionPacket(selectedNodes),
    selectionWriteOptions('subject-selection', SUBJECT_DESCRIPTOR, {
      count: selectedNodes.length,
    }),
  )

  selectedNodes.forEach((node, index) => {
    registers.set(
      $register`subject:${index}`,
      nodePacket(node, index),
      selectionWriteOptions('selected-node', SUBJECT_NODE_DESCRIPTOR, {
        index,
        nodeId: String(node.id ?? ''),
        identity: node.identity ?? undefined,
      }),
    )
  })

  // A selection of several nodes is the set. The workbench focus is that set.
  // Only one held node is a single subject. The first member is not the focus of the rest.
  const only = selectedNodes.length === 1 ? selectedNodes[0] : undefined
  if (only) {
    registers.set(
      $register`subject:focus`,
      nodePacket(only, 0),
      selectionWriteOptions('focus-subject', SUBJECT_FOCUS_DESCRIPTOR, {
        nodeId: String(only.id ?? ''),
        identity: only.identity ?? undefined,
      }),
    )
    registers.focus($register`subject:focus`)
  } else {
    registers.focus($register`subject`)
  }
}

function seedPrimeRegisters(
  registers: RegisterBank,
  prime: FactshiftOperatorPriming,
  selectedNodes: FactshiftSimulationNode[],
): void {
  registers.set(
    $register`spell`,
    primePacket(prime, selectedNodes),
    primeWriteOptions(prime, 'spell-prime', {
      selectedCount: selectedNodes.length,
    }),
  )
  registers.set(
    $register`spell:operator`,
    prime.operator,
    primeWriteOptions(prime, 'spell-operator', {
      selectedCount: selectedNodes.length,
    }),
  )
  if (prime.valence && prime.valence.length > 0) {
    registers.set(
      $register`spell:valence`,
      [...prime.valence],
      primeWriteOptions(prime, 'spell-valence', {
        selectedCount: selectedNodes.length,
      }),
    )
  }
  if (selectedNodes.length === 0) {
    registers.focus($register`spell`)
  }
}

export function createSpwSessionRegisterBank(
  selectedNodes: FactshiftSimulationNode[],
  prime?: FactshiftOperatorPriming | null,
): RegisterBank | undefined {
  if (selectedNodes.length === 0 && !prime) {
    return undefined
  }

  const registers = new RegisterBank()
  if (selectedNodes.length > 0) {
    seedSelectionRegisters(registers, selectedNodes)
  }
  if (prime) {
    seedPrimeRegisters(registers, prime, selectedNodes)
  }
  return registers
}

// A visit's memory: what one run writes is there for the next, as a workbench
// session keeps it, until the runtime's memory policy lets it go. The budget is
// the runtime's (soft caps in its own cost units); over it, early phases are
// stripped first, then the coldest, least coupled cells, and the focus, the
// default ", history 0–9 and marks are never dropped. A reload forgets.
const DEFAULT_SESSION_MEMORY: Readonly<MemoryBudget> = { maxCost: 512, maxCells: 64 }
let sessionMemoryBudget: MemoryBudget = { ...DEFAULT_SESSION_MEMORY }
const SEEDED_KEY = /^(subject|spell)(:|$)/
let sessionRegisters: RegisterBank | null = null

const clampInt = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Math.round(value)))

/** Read the current visit register bank budget (`maxCost`, `maxCells`). */
export function getSessionMemoryBudget(): { maxCost: number; maxCells: number } {
  return {
    maxCost: sessionMemoryBudget.maxCost,
    maxCells: sessionMemoryBudget.maxCells ?? DEFAULT_SESSION_MEMORY.maxCells ?? 64,
  }
}

/** Update the visit register bank budget (e.g. from a `^memory{ %maxCells[96] }` settings line). */
export function setSessionMemoryBudget(next: Partial<{ maxCost: number; maxCells: number }>): { maxCost: number; maxCells: number } {
  const current = getSessionMemoryBudget()
  sessionMemoryBudget = {
    maxCost: typeof next.maxCost === 'number' && Number.isFinite(next.maxCost)
      ? clampInt(next.maxCost, 64, 4096)
      : current.maxCost,
    maxCells: typeof next.maxCells === 'number' && Number.isFinite(next.maxCells)
      ? clampInt(next.maxCells, 8, 256)
      : current.maxCells,
  }
  sessionRegisters?.setMemoryBudget(sessionMemoryBudget)
  return getSessionMemoryBudget()
}

export interface SessionMemorySummary {
  cells: number
  maxCells: number
  estimatedCost: number
  maxCost: number
  overBudget: boolean
  facetTotal: number
  evictableFacetCells: number
  parts: number
}

function ensureSessionRegisters(): RegisterBank {
  if (!sessionRegisters) {
    sessionRegisters = new RegisterBank()
    sessionRegisters.setMemoryBudget(sessionMemoryBudget)
  }
  return sessionRegisters
}

/**
 * The visit's register bank, holding what earlier runs wrote, with this run's
 * selection and priming seeded fresh: a selection or prime from an earlier run
 * is not carried, only what lines wrote.
 */
export function prepareSessionRegisters(
  selectedNodes: FactshiftSimulationNode[],
  prime?: FactshiftOperatorPriming | null,
): RegisterBank {
  const registers = ensureSessionRegisters()
  // Release focus from any previously seeded selection/prime register so deleteCell can clear it cleanly.
  if (SEEDED_KEY.test(registers.getFocusKey())) {
    registers.focus($register`"`)
  }
  registers.listKeys().filter(key => SEEDED_KEY.test(key)).forEach(key => registers.deleteCell(key))
  if (selectedNodes.length > 0) seedSelectionRegisters(registers, selectedNodes)
  if (prime) seedPrimeRegisters(registers, prime, selectedNodes)
  return registers
}

/** Remember partially compiled parts inside the visit's RegisterBank under the `part` lens. */
export function rememberSessionParts(
  parts: ReadonlyArray<ReaderCompiledPart | SeedCompiledPart>,
  options: RememberPartsOptions = {},
): string[] {
  if (!parts.length) return []
  const registers = ensureSessionRegisters()
  return rememberParts(registers, parts as readonly SeedCompiledPart[], options)
}

/** List remembered semantic part cells stale against a PartTable (zero-parse via hashOf) or part list. */
export function staleSessionParts(
  current: ReaderPartTable | SeedPartTable | ReadonlyArray<ReaderCompiledPart | SeedCompiledPart>,
  options: { prefix?: string } = {},
): StalePartEntry[] {
  if (!sessionRegisters) return []
  return staleParts(
    sessionRegisters,
    current as SeedPartTable | readonly SeedCompiledPart[],
    options,
  )
}

/** Inspect all disclosed slots currently remembered for a part key without mutating the bank. */
export function readSessionPart(partKey: string, prefix = ''): RememberedPartView | undefined {
  if (!sessionRegisters) return undefined
  return readRememberedPart(sessionRegisters, partKey, prefix)
}

/** Non-mutating read of any register value in the visit bank (preserves read counts & eviction score). */
export function peekSessionRegister(key?: string): RuntimeValue {
  if (!sessionRegisters) return undefined
  return key === undefined ? sessionRegisters.peek() : sessionRegisters.peek($register`${key}`)
}

/** Unprefixed keys of all `part`-lens cells currently kept in the visit's RegisterBank. */
export function sessionPartKeys(prefix = ''): string[] {
  if (!sessionRegisters) return []
  return rememberedPartKeys(sessionRegisters, prefix)
}

/** Remove `part`-lens cells (optionally scoped by `prefix`) while keeping user-written registers. */
export function forgetSessionParts(prefix = ''): number {
  if (!sessionRegisters) return 0
  const keys = sessionRegisters.keysForLens(PART_LENS).filter(key => !prefix || key.startsWith(prefix))
  if (!keys.length) return 0
  const focus = sessionRegisters.getFocusKey()
  if (keys.includes(focus)) {
    sessionRegisters.focus($register`"`)
  }
  let removed = 0
  for (const key of keys) {
    if (sessionRegisters.deleteCell(key)) removed += 1
  }
  return removed
}

/** Capture a lossless snapshot of the visit's RegisterBank, or null before the first write. */
export function snapshotSessionRegisters(): RegisterSnapshot | null {
  return sessionRegisters?.snapshot() ?? null
}

/** Restore the visit's RegisterBank from a snapshot, preserving the visit memory budget. */
export function restoreSessionRegisters(snapshot: RegisterSnapshot): RegisterBank {
  if (!sessionRegisters) {
    sessionRegisters = RegisterBank.fromSnapshot(snapshot)
  } else {
    sessionRegisters.restore(snapshot)
  }
  sessionRegisters.setMemoryBudget(sessionMemoryBudget)
  return sessionRegisters
}

/** After a run: let go of what the budget no longer holds. */
export function settleSessionRegisters(): EvictionPlan | null {
  return sessionRegisters?.enforceMemoryBudget() ?? null
}

/** Full runtime pressure report for the visit's register bank, or null before the first run. */
export function sessionRegisterPressure(): MemoryPressureReport | null {
  return sessionRegisters?.memoryPressure() ?? null
}

/** How full the visit's memory is, or null before the first run or remembered part. */
export function sessionMemory(): SessionMemorySummary | null {
  if (!sessionRegisters) return null
  const report = sessionRegisters.memoryPressure()
  return {
    cells: report.cells,
    maxCells: sessionMemoryBudget.maxCells ?? 0,
    estimatedCost: report.estimatedCost,
    maxCost: sessionMemoryBudget.maxCost,
    overBudget: report.overBudget,
    facetTotal: report.facetTotal,
    evictableFacetCells: report.evictableFacetCells,
    parts: rememberedPartKeys(sessionRegisters).length,
  }
}

/** Forget every register the visit kept. */
export function forgetSessionRegisters(): void {
  sessionRegisters = null
}

export function createSpwSelectionRegisterBank(
  selectedNodes: FactshiftSimulationNode[],
): RegisterBank | undefined {
  return createSpwSessionRegisterBank(selectedNodes)
}

export function getSpwPrimePreset(
  id: FactshiftOperatorPriming['id'],
): FactshiftOperatorPriming {
  return PRIME_PRESETS[id]
}

export function getSpwPrimePresetByShortcut(
  shortcut: string,
): FactshiftOperatorPriming | null {
  const normalizedShortcut = shortcut === '<' ? '>' : shortcut
  return (
    Object.values(PRIME_PRESETS).find(
      prime => prime.shortcut === normalizedShortcut,
    ) ?? null
  )
}

function presetForPrime(
  prime: FactshiftOperatorPriming,
): SpwPrimePreset {
  return PRIME_PRESETS[prime.id]
}

export function applySpwPrimeScaffold(
  input: HTMLInputElement | HTMLTextAreaElement,
  prime: FactshiftOperatorPriming,
): void {
  const preset = presetForPrime(prime)
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  const before = input.value.slice(0, start)
  const selected = input.value.slice(start, end)
  const after = input.value.slice(end)
  const hasSelection = start !== end
  const insertion = `${preset.wrapPrefix}${selected}${preset.wrapSuffix}`
  const needsSpacer = !hasSelection && input.value.length > 0
  const spacerBefore = needsSpacer && before.length > 0 && !before.endsWith('\n')
    ? '\n'
    : ''
  const spacerAfter = needsSpacer && after.length > 0 && !after.startsWith('\n')
    ? '\n'
    : ''
  const nextValue = `${before}${spacerBefore}${insertion}${spacerAfter}${after}`
  const caretStart = before.length + spacerBefore.length + preset.wrapPrefix.length
  const caretEnd = hasSelection ? caretStart + selected.length : caretStart

  input.value = nextValue
  input.focus({ preventScroll: true })
  input.setSelectionRange(caretStart, caretEnd)
}

export function describeSpwPrimeContext(
  prime?: FactshiftOperatorPriming | null,
): string {
  if (!prime) {
    return 'prime: none'
  }

  const valence = prime.valence?.join(' ') ?? ''
  const operator = `${prime.operator}${valence}`.trim()
  return `prime: ${operator} · ${prime.shortcutLabel} · ${prime.label}`
}

export function renderSpwPrimeContext(
  prime?: FactshiftOperatorPriming | null,
): void {
  const element = document.querySelector<HTMLOutputElement>(
    `#${PRIME_CONTEXT_ELEMENT_ID}`,
  )
  if (!element) {
    return
  }

  element.textContent = describeSpwPrimeContext(prime)
  // An empty readout says nothing; it waits until there is a prime to show.
  element.hidden = !prime
}

export function describeSpwSelectionContext(
  selectedNodes: FactshiftSimulationNode[],
): string {
  if (selectedNodes.length === 0) {
    return 'selected: none'
  }

  const labels = selectedNodes.slice(0, 3).map(summarizeNodeLabel)
  const remainder = selectedNodes.length - labels.length
  const suffix = remainder > 0 ? ` +${remainder}` : ''
  return `selected: ${labels.join(', ')}${suffix}`
}

export function renderSpwSelectionContext(
  selectedNodes: FactshiftSimulationNode[],
): void {
  const element = document.querySelector<HTMLOutputElement>(
    `#${SELECTION_CONTEXT_ELEMENT_ID}`,
  )
  if (!element) {
    return
  }

  element.textContent = describeSpwSelectionContext(selectedNodes)
  element.hidden = selectedNodes.length === 0
}

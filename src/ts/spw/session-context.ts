import {
  descriptorForKey,
  RegisterBank,
} from 'spw-workbench/runtime'
import { $register } from '@spwashi/spw-seed'
import type {
  EvictionPlan,
  MemoryBudget,
  MemoryPressureReport,
  RegisterDescriptor,
  RegisterWriteOptions,
  RuntimePacket,
  RuntimeRecord,
} from 'spw-workbench/runtime'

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

function nodePacket(
  node: FactshiftSimulationNode,
  index: number,
): RuntimePacket {
  return {
    kind: 'node',
    concept: node.kind,
    definition: summarizeNodeLabel(node, index),
    sourceRef: String(node.id ?? node.identity ?? `node:${index}`),
    tags: ['factshift', 'selection', 'node'],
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
    definition: `${selectedNodes.length} selected`,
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

  const focusedNode = selectedNodes[0]
  if (focusedNode) {
    registers.set(
      $register`subject:focus`,
      nodePacket(focusedNode, 0),
      selectionWriteOptions('focus-subject', SUBJECT_FOCUS_DESCRIPTOR, {
        nodeId: String(focusedNode.id ?? ''),
        identity: focusedNode.identity ?? undefined,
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
const SESSION_MEMORY: MemoryBudget = { maxCost: 512, maxCells: 64 }
const SEEDED_KEY = /^(subject|spell)(:|$)/
let sessionRegisters: RegisterBank | null = null

/**
 * The visit's register bank, holding what earlier runs wrote, with this run's
 * selection and priming seeded fresh: a selection or prime from an earlier run
 * is not carried, only what lines wrote.
 */
export function prepareSessionRegisters(
  selectedNodes: FactshiftSimulationNode[],
  prime?: FactshiftOperatorPriming | null,
): RegisterBank {
  if (!sessionRegisters) {
    sessionRegisters = new RegisterBank()
    sessionRegisters.setMemoryBudget(SESSION_MEMORY)
  }
  const registers = sessionRegisters
  // Release focus from any previously seeded selection/prime register so deleteCell can clear it cleanly.
  if (SEEDED_KEY.test(registers.getFocusKey())) {
    registers.focus($register`"`)
  }
  registers.listKeys().filter(key => SEEDED_KEY.test(key)).forEach(key => registers.deleteCell(key))
  if (selectedNodes.length > 0) seedSelectionRegisters(registers, selectedNodes)
  if (prime) seedPrimeRegisters(registers, prime, selectedNodes)
  return registers
}

/** After a run: let go of what the budget no longer holds. */
export function settleSessionRegisters(): EvictionPlan | null {
  return sessionRegisters?.enforceMemoryBudget() ?? null
}

/** Full runtime pressure report for the visit's register bank, or null before the first run. */
export function sessionRegisterPressure(): MemoryPressureReport | null {
  return sessionRegisters?.memoryPressure() ?? null
}

/** How full the visit's memory is, or null before the first run. */
export function sessionMemory(): { cells: number; maxCells: number } | null {
  if (!sessionRegisters) return null
  return { cells: sessionRegisters.memoryPressure().cells, maxCells: SESSION_MEMORY.maxCells ?? 0 }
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

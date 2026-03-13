import { RegisterBank } from 'spw-workbench/runtime'
import type {
  RegisterDescriptor,
  RegisterWriteOptions,
  RuntimePacket,
  RuntimeRecord,
} from 'spw-workbench/runtime'

import type { FactshiftSimulationNode } from '../types/global'

const SELECTION_CONTEXT_ELEMENT_ID = 'spw-selection-context'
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

export function createSpwSelectionRegisterBank(
  selectedNodes: FactshiftSimulationNode[],
): RegisterBank | undefined {
  if (selectedNodes.length === 0) {
    return undefined
  }

  const registers = new RegisterBank()
  registers.set(
    'subject',
    selectionPacket(selectedNodes),
    selectionWriteOptions('subject-selection', SUBJECT_DESCRIPTOR, {
      count: selectedNodes.length,
    }),
  )

  selectedNodes.forEach((node, index) => {
    registers.set(
      `subject:${index}`,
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
      'subject:focus',
      nodePacket(focusedNode, 0),
      selectionWriteOptions('focus-subject', SUBJECT_FOCUS_DESCRIPTOR, {
        nodeId: String(focusedNode.id ?? ''),
        identity: focusedNode.identity ?? undefined,
      }),
    )
    registers.focus('subject:focus')
  } else {
    registers.focus('subject')
  }

  return registers
}

export function describeSpwSelectionContext(
  selectedNodes: FactshiftSimulationNode[],
): string {
  if (selectedNodes.length === 0) {
    return 'subject: none'
  }

  const labels = selectedNodes.slice(0, 3).map(summarizeNodeLabel)
  const remainder = selectedNodes.length - labels.length
  const suffix = remainder > 0 ? ` +${remainder}` : ''
  const noun = selectedNodes.length === 1 ? 'node' : 'nodes'

  return `subject: ${selectedNodes.length} ${noun} · ${labels.join(', ')}${suffix}`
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
}

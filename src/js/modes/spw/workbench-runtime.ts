import { showRunSteps } from "./workbench-steps";
import {
  descriptorForKey,
  estimateCellCost,
  evictionScore,
  isProtectedKey,
  precipitateToSpw,
} from 'spw-workbench/runtime';
import type {
  ContainerAffinity,
  RegisterEntry,
  Resonance,
  RuntimeValence,
  RuntimeValue,
} from 'spw-workbench/runtime';
import type { RegisterId } from '@spwashi/spw-seed';
import { keptRegisters } from '../../../ts/spw/register-memory';

import { paintDebug } from "../debug/mode-debug";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import {
  getNodeCollection,
  replaceNodeCollection,
} from "../../simulation/nodes/nodes";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { NODE_MANAGER } from "../../simulation/nodes/nodes";

import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
  FactshiftWorkbenchRun,
  NodeDimensions,
} from "../../../ts/types/global";

const WORKBENCH_RUNTIME_KIND = "__workbench-runtime";
const MAX_REGISTER_NODES = 24;
const MAX_ISSUE_NODES = 8;
const MAX_STATE_NODES = 28;
const MAX_CHILDREN_PER_VALUE = 4;
const MAX_RESONANCE_LINKS = 18;

const VALENCE_ORDER = ['boon', 'bane', 'bone', 'bonk', 'honk'] as const;
const AFFINITY_ORDER: ContainerAffinity[] = [
  'category',
  'property',
  'perspective',
  'conditional',
  'stream',
  'capsule',
  'relation',
  'value',
  'merge',
  'meta',
  'scalar',
  'promote',
  'block',
  'void',
];

type RuntimeSemantics = {
  valenceCounts: Record<RuntimeValence, number>;
  valenceByAffinity: Record<ContainerAffinity, Partial<Record<RuntimeValence, number>>>;
  containerKeys: Record<ContainerAffinity, RegisterId[]>;
  keysByValence: Record<RuntimeValence, string[]>;
};

type ContainerAnchor = {
  affinity: ContainerAffinity;
  id: string;
  x: number;
  y: number;
  keys: string[];
};

type RegisterPlacement = {
  id: string;
  key: RegisterId;
  x: number;
  y: number;
  affinity: ContainerAffinity;
};

type RuntimeProjection = {
  nodes: FactshiftSimulationNode[];
  links: FactshiftSimulationLink[];
};

type StateProjection = RuntimeProjection & {
  nextIndex: number;
};

const VALENCE_META: Record<RuntimeValence, {
  label: string;
  colorindex: number;
  detail: string;
  dimensions: NodeDimensions;
}> = {
  boon: {
    label: 'boon',
    colorindex: 3,
    detail: 'creation / emergence',
    dimensions: { creation: 1, signal: 0.3 },
  },
  bane: {
    label: 'bane',
    colorindex: 1,
    detail: 'entropy / pruning',
    dimensions: { entropy: 1, force: 0.2 },
  },
  bone: {
    label: 'bone',
    colorindex: 6,
    detail: 'structure / binding',
    dimensions: { structure: 1, narrative: 0.2 },
  },
  bonk: {
    label: 'bonk',
    colorindex: 10,
    detail: 'force / motion',
    dimensions: { force: 1, signal: 0.2 },
  },
  honk: {
    label: 'honk',
    colorindex: 8,
    detail: 'signal / attention',
    dimensions: { signal: 1, narrative: 0.3 },
  },
};

// The runtime files registers by affinity, and some affinities are shared by
// an operator and a container: a #name register is filed with [ ] frames, an
// @name with ( ) scopes. A container's name alone would say #name is a mode,
// so the label names the operators filed with it (the runtime's
// OPERATOR_AFFINITIES), and a register reads as what it was written as.
const OPERATORS_FILED_WITH: Partial<Record<ContainerAffinity, string>> = {
  void: '! Action',
  property: '= Set, . Subject',
  perspective: '@ Perspective',
  category: '# Resonance',
};

function affinityLabel(affinity: ContainerAffinity): string {
  const operators = OPERATORS_FILED_WITH[affinity];
  return operators ? `${CONTAINER_META[affinity].label}, with ${operators}` : CONTAINER_META[affinity].label;
}

const CONTAINER_META: Record<ContainerAffinity, {
  label: string;
  symbol: string;
  colorindex: number;
  dimensions: NodeDimensions;
}> = {
  void: {
    label: 'Ground',
    symbol: '.',
    colorindex: 0,
    dimensions: { force: 0.5, structure: 0.2 },
  },
  promote: {
    label: 'Ascension',
    symbol: '^',
    colorindex: 6,
    dimensions: { creation: 0.8, structure: 0.3 },
  },
  block: {
    label: 'Potential',
    symbol: '~',
    colorindex: 12,
    dimensions: { entropy: 0.6, structure: 0.5 },
  },
  // The runtime reads ? as conditional, < > as capsule and the <> operator as
  // relation (until the workbench's 2026 runtime, < > was conditional too and
  // <> was capsule). Each keeps the colour it had, so a line paints as before.
  conditional: {
    label: 'Wonder',
    symbol: '?',
    colorindex: 8,
    dimensions: { signal: 0.7, force: 0.2 },
  },
  stream: {
    label: 'Stream',
    symbol: '<< >>',
    colorindex: 8,
    dimensions: { signal: 0.7, absorption: 0.4 },
  },
  value: {
    label: 'Value',
    symbol: '*',
    colorindex: 4,
    dimensions: { creation: 0.5, absorption: 0.4 },
  },
  property: {
    label: 'Definition',
    symbol: '{}',
    colorindex: 6,
    dimensions: { structure: 0.9, narrative: 0.2 },
  },
  perspective: {
    label: 'Scene',
    symbol: '()',
    colorindex: 7,
    dimensions: { signal: 0.8, narrative: 0.4 },
  },
  category: {
    label: 'Mode',
    symbol: '[]',
    colorindex: 9,
    dimensions: { structure: 0.8, signal: 0.3 },
  },
  merge: {
    label: 'Subject',
    symbol: '&',
    colorindex: 11,
    dimensions: { absorption: 0.8, structure: 0.3 },
  },
  meta: {
    label: 'Substrate',
    symbol: '$',
    colorindex: 5,
    dimensions: { absorption: 0.4, narrative: 0.8 },
  },
  scalar: {
    label: 'Measure',
    symbol: '%',
    colorindex: 10,
    dimensions: { force: 0.4, signal: 0.6 },
  },
  capsule: {
    label: 'Concept',
    symbol: '< >',
    colorindex: 8,
    dimensions: { signal: 0.7, force: 0.2 },
  },
  relation: {
    label: 'Coupling',
    symbol: '<>',
    colorindex: 5,
    dimensions: { absorption: 0.6, narrative: 0.5 },
  },
};

const RESONANCE_META: Record<Resonance['type'], { label: string; colorindex: number }> = {
  'value-echo': { label: 'value echo', colorindex: 4 },
  'phase-sync': { label: 'phase sync', colorindex: 8 },
  'frequency-lock': { label: 'frequency lock', colorindex: 9 },
  'implicit-couple': { label: 'implicit coupling', colorindex: 12 },
};

function isWorkbenchRuntimeNode(node: FactshiftSimulationNode): boolean {
  return node.kind?.split(" + ").includes(WORKBENCH_RUNTIME_KIND) ?? false;
}

function isWorkbenchRuntimeLink(link: FactshiftSimulationLink): boolean {
  return String(link.kind ?? "").split(" + ").includes(WORKBENCH_RUNTIME_KIND);
}

function runtimeKind(role: string): string {
  return `${WORKBENCH_RUNTIME_KIND} + ${role}`;
}

function outputElement(): HTMLOutputElement | null {
  return document.querySelector<HTMLOutputElement>("#output");
}

function writeWorkbenchOutput(text: string): void {
  const output = outputElement();
  if (!output) {
    return;
  }
  output.textContent = text;
}

function preventDefaultInteraction(event: unknown): void {
  if (event instanceof MouseEvent || event instanceof KeyboardEvent) {
    event.preventDefault();
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function colorIndex(value: number): number {
  return ((value - 1) % 13 + 13) % 13 + 1;
}

function idPart(value: string): string {
  return encodeURIComponent(value).replace(/%/g, "_");
}

function emptyValenceCounts(): Record<RuntimeValence, number> {
  return {
    boon: 0,
    bane: 0,
    bone: 0,
    bonk: 0,
    honk: 0,
  };
}

function emptyValenceValue<T>(factory: () => T): Record<RuntimeValence, T> {
  return VALENCE_ORDER.reduce((record, valence) => {
    record[valence] = factory();
    return record;
  }, {} as Record<RuntimeValence, T>);
}

function emptyAffinityValue<T>(factory: () => T): Record<ContainerAffinity, T> {
  return AFFINITY_ORDER.reduce((record, affinity) => {
    record[affinity] = factory();
    return record;
  }, {} as Record<ContainerAffinity, T>);
}

function isRuntimeValence(value: unknown): value is RuntimeValence {
  return typeof value === 'string' && VALENCE_ORDER.includes(value as RuntimeValence);
}

function getTokenValue(token: unknown): string | undefined {
  if (!isRecord(token)) {
    return undefined;
  }
  return typeof token.value === 'string' ? token.value : undefined;
}

function getModifierValues(node: unknown): RuntimeValence[] {
  if (!isRecord(node) || !Array.isArray(node.modifiers)) {
    return [];
  }

  return node.modifiers
    .map(modifier => getTokenValue(modifier))
    .filter(isRuntimeValence);
}

function collectRuntimeSemantics(run: FactshiftWorkbenchRun): RuntimeSemantics {
  const semantics: RuntimeSemantics = {
    valenceCounts: emptyValenceCounts(),
    valenceByAffinity: emptyAffinityValue(() => ({})),
    containerKeys: emptyAffinityValue(() => []),
    keysByValence: emptyValenceValue(() => []),
  };

  if (run.result.success) {
    // Object.entries drops the brand on the runtime's own keys.
    for (const [key, entry] of Object.entries(run.result.runtime.registers.entries) as [RegisterId, RegisterEntry][]) {
      const affinity = entry.meta.descriptor.containerAffinity;
      semantics.containerKeys[affinity].push(key);

      // The runtime may write a bound value here (meaning = make puts "make");
      // only the five valences have a column.
      for (const valence of entry.meta.valence.filter(isRuntimeValence)) {
        semantics.valenceCounts[valence] += 1;
        const current = semantics.valenceByAffinity[affinity][valence] ?? 0;
        semantics.valenceByAffinity[affinity][valence] = current + 1;
        semantics.keysByValence[valence].push(key);
      }
    }

    if (activeValences(semantics).length > 0) {
      return semantics;
    }
  }

  const ast = run.result.parse.ast;
  if (!ast) {
    return semantics;
  }

  function visit(node: unknown): void {
    if (!isRecord(node)) {
      return;
    }

    if (node.type === 'Operation') {
      const operator = getTokenValue(node.operator);
      const modifiers = getModifierValues(node.modifiers);
      const affinity = operator
        ? descriptorForKey(operator).containerAffinity
        : 'void';

      for (const modifier of modifiers) {
        semantics.valenceCounts[modifier] += 1;
        const current = semantics.valenceByAffinity[affinity][modifier] ?? 0;
        semantics.valenceByAffinity[affinity][modifier] = current + 1;
      }
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        value.forEach(visit);
      } else if (isRecord(value) && 'type' in value) {
        visit(value);
      }
    }
  }

  visit(ast);
  return semantics;
}

function dominantLayers(dimensions: NodeDimensions): string[] {
  const mapping: Record<keyof NodeDimensions, string> = {
    creation: 'boon',
    entropy: 'bane',
    structure: 'bone',
    force: 'bonk',
    signal: 'honk',
    absorption: 'boof',
    narrative: 'lore',
  };

  return Object.entries(dimensions)
    .filter(([, value]) => typeof value === 'number' && value >= 0.4)
    .sort(([, left], [, right]) => Number(right) - Number(left))
    .slice(0, 3)
    .map(([dimension]) => mapping[dimension as keyof NodeDimensions]);
}

function activeValences(semantics: RuntimeSemantics): RuntimeValence[] {
  return VALENCE_ORDER.filter(valence => semantics.valenceCounts[valence] > 0);
}

function activeAffinities(semantics: RuntimeSemantics): ContainerAffinity[] {
  return AFFINITY_ORDER.filter(affinity =>
    semantics.containerKeys[affinity].length > 0
    || Object.values(semantics.valenceByAffinity[affinity]).some(count => (count ?? 0) > 0)
  );
}

function truncateText(text: string, max = 72): string {
  return text.length > max ? `${text.slice(0, max - 1)}...` : text;
}

function describeRuntimeValue(value: RuntimeValue): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return `"${truncateText(value, 48)}"`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `array(${value.length})`;

  if (isRecord(value)) {
    if (typeof value.kind === 'string') {
      return `${value.kind} packet`;
    }
    if (typeof value.observer === 'string') {
      return `scope(${value.observer})`;
    }
    return `record(${Object.keys(value).length})`;
  }

  return String(value);
}

function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function formatValenceSummary(semantics: RuntimeSemantics): string {
  const parts = activeValences(semantics)
    .map(valence => `${valence}:${semantics.valenceCounts[valence]}`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function formatContainerSummary(semantics: RuntimeSemantics): string {
  const parts = activeAffinities(semantics)
    .map(affinity => `${CONTAINER_META[affinity].symbol}${semantics.containerKeys[affinity].length}`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function summarizeRuntimeRun(
  run: FactshiftWorkbenchRun,
  semantics = collectRuntimeSemantics(run),
): string {
  const header = [
    `Spw runtime ${run.result.success ? "succeeded" : "failed"}`,
    `source length: ${run.source.length}`,
    `stages: ${run.precipitates.map(precipitate => precipitate.stage).join(" -> ") || "none"}`,
    `containers: ${formatContainerSummary(semantics)}`,
    `valence: ${formatValenceSummary(semantics)}`,
    `events: ${run.events.length}`,
    `resonances: ${run.resonances.length}`,
  ];

  if (!run.result.success) {
    const issues = run.result.issues.map(issue => `- ${issue.stage}: ${issue.message}`);
    return [...header, "", "issues", ...issues, "", run.projectionSpw].join("\n");
  }

  const entries = Object.values(run.result.runtime.registers.entries);
  const registerCount = entries.length;
  const partCount = entries.filter(entry => entry.meta.lenses.includes('part')).length;
  return [
    ...header,
    `registers: ${registerCount}${partCount ? ` (${partCount} part)` : ''}`,
    `focus: ${run.result.runtime.registers.focusKey}`,
    `traces: ${run.result.runtime.traces.length}`,
    "",
    run.projectionSpw,
  ].join("\n");
}

function relatedResonances(
  key: RegisterId,
  run: FactshiftWorkbenchRun,
): Resonance[] {
  return run.resonances.filter(resonance => resonance.keys.includes(key));
}

function explicitCouplings(
  run: FactshiftWorkbenchRun,
): Array<{ source: string; target: string }> {
  const seen = new Set<string>();
  const pairs: Array<{ source: string; target: string }> = [];

  for (const event of run.events) {
    if (event.kind !== 'couple' || !event.coupledWith) {
      continue;
    }

    const ordered = [event.key, event.coupledWith].sort();
    const pairKey = ordered.join('::');
    if (seen.has(pairKey)) {
      continue;
    }

    seen.add(pairKey);
    pairs.push({ source: ordered[0], target: ordered[1] });
  }

  return pairs;
}

function formatRegisterDetail(
  key: RegisterId,
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
): string {
  if (!run.result.success) {
    return summarizeRuntimeRun(run, semantics);
  }

  const entry = run.result.runtime.registers.entries[key];
  if (!entry) {
    return summarizeRuntimeRun(run, semantics);
  }

  const resonanceLines = relatedResonances(key, run)
    .map(resonance => {
      const otherKey = resonance.keys.find(item => item !== key) ?? resonance.keys[0];
      return `- ${RESONANCE_META[resonance.type].label} -> ${otherKey} (${resonance.evidence})`;
    });

  const valenceLine = entry.meta.valence.join(' ');

  return [
    `register ${key}`,
    `${entry.meta.descriptor.name} / ${entry.meta.descriptor.accessMode} / ${entry.meta.descriptor.containerAffinity}`,
    `value: ${describeRuntimeValue(entry.value)}`,
    `operator: ${entry.meta.operator ?? 'none'}`,
    `register role: ${entry.meta.registerRole ?? 'none'}`,
    `writes: ${entry.meta.writes}`,
    `liminality: ${entry.meta.liminality ?? 'local'}`,
    `frequency: ${(entry.meta.frequency ?? 0).toFixed(2)}`,
    `coupling: ${(entry.meta.coupling ?? 0).toFixed(2)}`,
    `measure depth: ${entry.meta.measureDepth ?? 0}`,
    `memory: cost ${estimateCellCost(entry).toFixed(1)} · ${isProtectedKey(key, run.result.runtime.registers.focusKey) ? 'protected' : `eviction score ${evictionScore(entry, Date.now()).toFixed(2)}`}`,
    `valence: ${valenceLine || 'none'}`,
    entry.meta.phases?.current
      ? `phase: ${entry.meta.phases.current} (${entry.meta.phases.facets.length} ${entry.meta.phases.facets.length === 1 ? 'facet' : 'facets'}${entry.meta.phases.evictable ? ', evictable' : ''})`
      : 'phase: none',
    typeof entry.meta.semanticFrames?.hash === 'string' ? `part hash: ${entry.meta.semanticFrames.hash}` : '',
    entry.meta.lenses.length > 0 ? `lenses: ${entry.meta.lenses.join(', ')}` : 'lenses: none',
    `provenance: ${entry.meta.provenance.join(' -> ')}`,
    entry.meta.semanticFrames ? `semantic frames: ${formatJson(entry.meta.semanticFrames)}` : 'semantic frames: none',
    "",
    "value",
    formatJson(entry.value),
    resonanceLines.length > 0 ? "" : "",
    ...(resonanceLines.length > 0 ? ["resonance", ...resonanceLines] : []),
  ].filter(line => line !== "").join("\n");
}

function formatContainerDetail(
  affinity: ContainerAffinity,
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
): string {
  const meta = CONTAINER_META[affinity];
  const keys = semantics.containerKeys[affinity];
  const valences = VALENCE_ORDER
    .map(valence => {
      const count = semantics.valenceByAffinity[affinity][valence];
      return count ? `${valence}:${count}` : null;
    })
    .filter((value): value is string => Boolean(value));

  const lines = [
    `${meta.symbol} ${affinityLabel(affinity)}`,
    `registers: ${keys.length}`,
    `valence: ${valences.join(' ') || 'none'}`,
  ];

  if (run.result.success && keys.length > 0) {
    lines.push("");
    lines.push("register keys");
    lines.push(...keys.slice(0, 12).map(key => `- ${key}`));
  }

  return lines.join("\n");
}

function formatValenceDetail(
  valence: RuntimeValence,
  semantics: RuntimeSemantics,
): string {
  const affinityLines = AFFINITY_ORDER
    .map(affinity => {
      const count = semantics.valenceByAffinity[affinity][valence];
      if (!count) {
        return null;
      }

      return `- ${CONTAINER_META[affinity].symbol} ${affinityLabel(affinity)}: ${count}`;
    })
    .filter((value): value is string => Boolean(value));

  return [
    `${valence} ${VALENCE_META[valence].detail}`,
    `count: ${semantics.valenceCounts[valence]}`,
    `registers: ${semantics.keysByValence[valence].join(', ') || 'none'}`,
    "",
    "container affinity",
    ...(affinityLines.length > 0 ? affinityLines : ['- none']),
  ].join("\n");
}

function formatPrecipitateDetail(
  stageId: string,
  run: FactshiftWorkbenchRun,
): string {
  const precipitate = run.precipitates.find(item => item.stage === stageId);
  if (!precipitate) {
    return summarizeRuntimeRun(run);
  }

  return [
    `${precipitate.stage}`,
    precipitate.delta,
    "",
    precipitateToSpw(precipitate),
  ].join("\n");
}

function formatStateDetail(
  parentKey: string,
  path: string,
  value: RuntimeValue,
): string {
  return [
    `state ${path}`,
    `parent register: ${parentKey}`,
    `value: ${describeRuntimeValue(value)}`,
    "",
    formatJson(value),
  ].join("\n");
}

function baseNode(
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
  node: FactshiftSimulationNode,
): FactshiftSimulationNode {
  const existingClick = node.callbacks?.click;
  return {
    ...node,
    callbacks: {
      ...node.callbacks,
      click(event: unknown, dataNode: FactshiftSimulationNode): void {
        preventDefaultInteraction(event);
        if (existingClick) {
          existingClick(event, dataNode);
          return;
        }
        writeWorkbenchOutput(summarizeRuntimeRun(run, semantics));
      },
    },
  };
}

function stageNodes(
  run: FactshiftWorkbenchRun,
  width: number,
  semantics: RuntimeSemantics,
): FactshiftSimulationNode[] {
  const gap = 120;
  const startX = Math.max(120, width / 2 - ((run.precipitates.length - 1) * gap) / 2);
  const y = 100;

  return run.precipitates.map((precipitate, index) => {
    const detail = formatPrecipitateDetail(precipitate.stage, run);
    const dimensions: NodeDimensions = { narrative: 0.9, structure: 0.4 };

    return baseNode(run, semantics, {
      id: `workbench-stage:${precipitate.stage}`,
      identity: precipitate.stage,
      name: precipitate.stage,
      description: precipitate.delta,
      kind: runtimeKind("stage"),
      x: startX + gap * index,
      y,
      fx: startX + gap * index,
      fy: y,
      r: 24,
      charge: -140,
      colorindex: colorIndex(index + 2),
      dimensions,
      layer: dominantLayers(dimensions),
      text: { fontSize: 13 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(detail);
        },
      },
    });
  });
}

function issueNodes(
  run: FactshiftWorkbenchRun,
  width: number,
  semantics: RuntimeSemantics,
): FactshiftSimulationNode[] {
  const startX = Math.max(140, width / 2 - 180);

  return run.result.success
    ? []
    : run.result.issues.slice(0, MAX_ISSUE_NODES).map((issue, index) => {
      const x = startX + (index % 3) * 160;
      const y = 230 + Math.floor(index / 3) * 90;
      const dimensions: NodeDimensions = { entropy: 0.8, signal: 0.4 };

      return baseNode(run, semantics, {
        id: `workbench-issue:${index}`,
        identity: `${issue.stage}:${index}`,
        name: issue.stage,
        description: issue.message,
        kind: runtimeKind("issue"),
        x,
        y,
        fx: x,
        fy: y,
        r: 20,
        charge: -120,
        colorindex: 1,
        dimensions,
        layer: dominantLayers(dimensions),
        text: { fontSize: 12 },
        callbacks: {
          click(event: unknown): void {
            preventDefaultInteraction(event);
            writeWorkbenchOutput([
              `issue ${issue.stage}`,
              "",
              issue.message,
              "",
              run.projectionSpw,
            ].join("\n"));
          },
        },
      });
    });
}

function buildContainerAnchors(
  semantics: RuntimeSemantics,
  width: number,
): ContainerAnchor[] {
  const affinities = activeAffinities(semantics);
  if (affinities.length === 0) {
    return [];
  }

  const columns = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(affinities.length))));
  const gapX = clamp(width / (columns + 1), 150, 210);
  const startX = width / 2 - ((Math.min(columns, affinities.length) - 1) * gapX) / 2;
  const startY = 230;
  const gapY = 150;

  return affinities.map((affinity, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);

    return {
      affinity,
      id: `workbench-container:${affinity}`,
      x: startX + column * gapX,
      y: startY + row * gapY,
      keys: semantics.containerKeys[affinity],
    };
  });
}

function containerNodes(
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
  anchors: ContainerAnchor[],
): FactshiftSimulationNode[] {
  return anchors.map(anchor => {
    const meta = CONTAINER_META[anchor.affinity];
    const valenceWeight = Object.values(semantics.valenceByAffinity[anchor.affinity])
      .reduce<number>((sum, value) => sum + (value ?? 0), 0);
    const radius = clamp(26 + anchor.keys.length * 2 + valenceWeight, 24, 40);

    return baseNode(run, semantics, {
      id: anchor.id,
      identity: anchor.affinity,
      name: meta.symbol,
      description: `${affinityLabel(anchor.affinity)} (${anchor.keys.length} registers)`,
      kind: runtimeKind(`container:${anchor.affinity}`),
      x: anchor.x,
      y: anchor.y,
      fx: anchor.x,
      fy: anchor.y,
      r: radius,
      charge: -180,
      colorindex: meta.colorindex,
      dimensions: meta.dimensions,
      layer: dominantLayers(meta.dimensions),
      text: { fontSize: 15 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(formatContainerDetail(anchor.affinity, run, semantics));
        },
      },
    });
  });
}

function valenceNodes(
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
  anchors: ContainerAnchor[],
  width: number,
): FactshiftSimulationNode[] {
  const valences = activeValences(semantics);
  if (valences.length === 0) {
    return [];
  }

  const minAnchorX = anchors.length > 0
    ? Math.min(...anchors.map(anchor => anchor.x))
    : width / 2;
  const columns = valences.length > 3 ? 2 : 1;
  const baseX = Math.max(120, minAnchorX - 170);

  return valences.map((valence, index) => {
    const meta = VALENCE_META[valence];
    const column = columns === 1 ? 0 : index % 2;
    const row = Math.floor(index / columns);
    const x = baseX + column * 110;
    const y = 180 + row * 78;
    const radius = clamp(16 + semantics.valenceCounts[valence] * 2, 18, 30);

    return baseNode(run, semantics, {
      id: `workbench-valence:${valence}`,
      identity: valence,
      name: valence,
      description: `${meta.detail} (${semantics.valenceCounts[valence]})`,
      kind: runtimeKind(`valence:${valence}`),
      x,
      y,
      fx: x,
      fy: y,
      r: radius,
      charge: -100,
      colorindex: meta.colorindex,
      dimensions: meta.dimensions,
      layer: dominantLayers(meta.dimensions),
      text: { fontSize: 12 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(formatValenceDetail(valence, semantics));
        },
      },
    });
  });
}

function registerPlacements(
  anchors: ContainerAnchor[],
  run: FactshiftWorkbenchRun,
): RegisterPlacement[] {
  if (!run.result.success) {
    return [];
  }

  const { focusKey, entries: written } = run.result.runtime.registers;
  const now = Date.now();
  const entries = keptRegisters(Object.entries(written) as [RegisterId, RegisterEntry][], MAX_REGISTER_NODES, {
    isProtected: key => isProtectedKey(key, focusKey),
    evictionScore: entry => evictionScore(entry, now),
  });

  const placements: RegisterPlacement[] = [];

  for (const anchor of anchors) {
    const bucket = entries.filter(([, entry]) => entry.meta.descriptor.containerAffinity === anchor.affinity);

    bucket.forEach(([key], index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      placements.push({
        id: `workbench-register:${idPart(key)}`,
        key,
        affinity: anchor.affinity,
        x: anchor.x + (column === 0 ? -70 : 70),
        y: anchor.y + 85 + row * 72,
      });
    });
  }

  const missingEntries = entries.filter(([key]) => !placements.some(placement => placement.key === key));
  if (missingEntries.length === 0 || anchors.length === 0) {
    return placements;
  }

  const fallbackAnchor = anchors[anchors.length - 1];
  missingEntries.forEach(([key], index) => {
    placements.push({
      id: `workbench-register:${idPart(key)}`,
      key,
      affinity: fallbackAnchor.affinity,
      x: fallbackAnchor.x + (index % 2 === 0 ? -70 : 70),
      y: fallbackAnchor.y + 85 + Math.floor(index / 2) * 72,
    });
  });

  return placements;
}

function normalizeValenceWeights(
  valences: RuntimeValence[],
): Partial<Record<RuntimeValence, number>> {
  const known = valences.filter(isRuntimeValence);
  const total = known.length;
  if (total <= 0) {
    return {};
  }

  const counts = emptyValenceCounts();
  for (const valence of known) {
    counts[valence] += 1;
  }

  return Object.fromEntries(
    Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([valence, value]) => [valence, value / total])
  ) as Partial<Record<RuntimeValence, number>>;
}

function registerDimensions(
  entry: RegisterEntry,
  valenceWeights: Partial<Record<RuntimeValence, number>>,
): NodeDimensions {
  const dimensions: NodeDimensions = {
    narrative: clamp01((entry.meta.phases?.facets.length ?? 0) / 4 + entry.meta.provenance.length / 20),
    signal: clamp01((entry.meta.frequency ?? 0) / 4),
    force: clamp01((entry.meta.coupling ?? 0) + ((entry.meta.descriptor.accessMode === 'kinetic') ? 0.4 : 0)),
    structure: clamp01(
      entry.meta.descriptor.containerAffinity === 'property'
      || entry.meta.descriptor.containerAffinity === 'category'
      || entry.meta.descriptor.containerAffinity === 'perspective'
        ? 0.8
        : 0.35
    ),
    absorption: clamp01(
      (entry.meta.descriptor.containerAffinity === 'merge' || entry.meta.descriptor.containerAffinity === 'meta' ? 0.5 : 0.1)
      + (Array.isArray(entry.value) || isRecord(entry.value) ? 0.35 : 0)
    ),
  };

  for (const valence of VALENCE_ORDER) {
    const weight = valenceWeights[valence] ?? 0;
    if (weight <= 0) {
      continue;
    }

    const metaDimensions = VALENCE_META[valence].dimensions;
    for (const [dimension, value] of Object.entries(metaDimensions)) {
      const key = dimension as keyof NodeDimensions;
      dimensions[key] = clamp01((dimensions[key] ?? 0) + Number(value) * weight);
    }
  }

  if (entry.meta.descriptor.containerAffinity === 'block') {
    dimensions.entropy = clamp01((dimensions.entropy ?? 0) + 0.45);
  }

  if (entry.meta.descriptor.containerAffinity === 'promote' || entry.meta.descriptor.containerAffinity === 'value') {
    dimensions.creation = clamp01((dimensions.creation ?? 0) + 0.35);
  }

  return dimensions;
}

function registerColorIndex(
  entry: RegisterEntry,
  affinity: ContainerAffinity,
  valenceWeights: Partial<Record<RuntimeValence, number>>,
): number {
  const dominantValence = VALENCE_ORDER.find(valence => (valenceWeights[valence] ?? 0) > 0.45);
  if (dominantValence) {
    return VALENCE_META[dominantValence].colorindex;
  }

  return colorIndex(CONTAINER_META[affinity].colorindex + (entry.meta.measureDepth ?? 0));
}

function registerNodes(
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
  placements: RegisterPlacement[],
): FactshiftSimulationNode[] {
  if (!run.result.success) {
    return [];
  }

  const runtime = run.result.runtime;

  return placements.map(placement => {
    const entry = runtime.registers.entries[placement.key];
    const valenceWeights = normalizeValenceWeights(entry.meta.valence);
    const dimensions = registerDimensions(entry, valenceWeights);
    const measureDepth = entry.meta.measureDepth ?? 0;
    const radius = clamp(18 + measureDepth * 2 + (Array.isArray(entry.value) ? 2 : 0), 18, 34);
    const isFocused = placement.key === runtime.registers.focusKey;

    return baseNode(run, semantics, {
      id: placement.id,
      identity: placement.key,
      name: placement.key,
      description: `${entry.meta.descriptor.name} / ${describeRuntimeValue(entry.value)}`,
      kind: runtimeKind(`register:${placement.affinity}`),
      x: placement.x,
      y: placement.y,
      r: radius,
      charge: -70 - (entry.meta.measureDepth ?? 0) * 10,
      colorindex: registerColorIndex(entry, placement.affinity, valenceWeights),
      strokeWidth: isFocused ? 3 : 1,
      dimensions,
      layer: dominantLayers(dimensions),
      text: { fontSize: 12 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(formatRegisterDetail(placement.key, run, semantics));
        },
      },
    });
  });
}

function stateDimensions(value: RuntimeValue, depth: number): NodeDimensions {
  const dimensions: NodeDimensions = {
    absorption: clamp01(0.55 - depth * 0.1),
    narrative: clamp01(0.45 + depth * 0.1),
    structure: isRecord(value) || Array.isArray(value) ? 0.55 : 0.2,
    signal: typeof value === 'string' ? 0.35 : 0.15,
    force: typeof value === 'number' ? 0.35 : 0.1,
  };

  return dimensions;
}

function valueChildren(value: RuntimeValue): Array<[string, RuntimeValue]> {
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_CHILDREN_PER_VALUE)
      .map((item, index) => [`[${index}]`, item]);
  }

  if (isRecord(value)) {
    return Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .slice(0, MAX_CHILDREN_PER_VALUE);
  }

  return [];
}

function projectStateTree(
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
  parentKey: string,
  parentId: string,
  value: RuntimeValue,
  depth: number,
  originX: number,
  originY: number,
  nextIndex: number,
  totalCount: { value: number },
): StateProjection {
  if (totalCount.value >= MAX_STATE_NODES || depth > 1) {
    return { nodes: [], links: [], nextIndex };
  }

  const children = valueChildren(value);
  if (children.length === 0) {
    return { nodes: [], links: [], nextIndex };
  }

  const nodes: FactshiftSimulationNode[] = [];
  const links: FactshiftSimulationLink[] = [];
  let cursor = nextIndex;

  children.forEach(([label, childValue], index) => {
    if (totalCount.value >= MAX_STATE_NODES) {
      return;
    }

    const x = originX + (index - (children.length - 1) / 2) * (70 - depth * 10);
    const y = originY + 68 + depth * 28;
    const dimensions = stateDimensions(childValue, depth);
    const path = `${parentKey}:${label}:${depth}:${index}`;
    const nodeId = `workbench-state:${idPart(path)}`;
    const isNested = Array.isArray(childValue) || isRecord(childValue);

    nodes.push(baseNode(run, semantics, {
      id: nodeId,
      identity: `${parentKey}.${label}`,
      name: label,
      description: describeRuntimeValue(childValue),
      kind: runtimeKind(`state:${depth}`),
      x,
      y,
      r: isNested ? 15 : 11,
      charge: -18,
      colorindex: colorIndex(11 + depth + index),
      dimensions,
      layer: dominantLayers(dimensions),
      text: { fontSize: 11 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(formatStateDetail(parentKey, `${parentKey}.${label}`, childValue));
        },
      },
    }));

    links.push({
      source: parentId,
      target: nodeId,
      strength: 0.18,
      colorindex: colorIndex(11 + depth),
      kind: runtimeKind("state-link"),
    });

    totalCount.value += 1;
    cursor += 1;

    if (isNested) {
      const nested = projectStateTree(
        run,
        semantics,
        parentKey,
        nodeId,
        childValue,
        depth + 1,
        x,
        y,
        cursor,
        totalCount,
      );
      nodes.push(...nested.nodes);
      links.push(...nested.links);
      cursor = nested.nextIndex;
    }
  });

  return { nodes, links, nextIndex: cursor };
}

function stateProjection(
  run: FactshiftWorkbenchRun,
  semantics: RuntimeSemantics,
  placements: RegisterPlacement[],
): StateProjection {
  if (!run.result.success) {
    return { nodes: [], links: [], nextIndex: 0 };
  }

  const nodes: FactshiftSimulationNode[] = [];
  const links: FactshiftSimulationLink[] = [];
  const counter = { value: 0 };
  let cursor = 0;

  for (const placement of placements) {
    if (counter.value >= MAX_STATE_NODES) {
      break;
    }

    const entry = run.result.runtime.registers.entries[placement.key];
    const projected = projectStateTree(
      run,
      semantics,
      placement.key,
      placement.id,
      entry.value,
      0,
      placement.x,
      placement.y,
      cursor,
      counter,
    );

    nodes.push(...projected.nodes);
    links.push(...projected.links);
    cursor = projected.nextIndex;
  }

  return { nodes, links, nextIndex: cursor };
}

function stageLinks(run: FactshiftWorkbenchRun): FactshiftSimulationLink[] {
  const stageIds = run.precipitates.map(precipitate => `workbench-stage:${precipitate.stage}`);
  const links: FactshiftSimulationLink[] = [];

  for (let index = 0; index < stageIds.length - 1; index += 1) {
    links.push({
      source: stageIds[index],
      target: stageIds[index + 1],
      strength: 0.08,
      colorindex: 2,
      kind: runtimeKind("stage-link"),
    });
  }

  return links;
}

function containerLinks(
  anchors: ContainerAnchor[],
  placements: RegisterPlacement[],
): FactshiftSimulationLink[] {
  const anchorIds = new Map(anchors.map(anchor => [anchor.affinity, anchor.id]));

  return placements.map(placement => ({
    source: anchorIds.get(placement.affinity) ?? placement.id,
    target: placement.id,
    strength: 0.22,
    colorindex: CONTAINER_META[placement.affinity].colorindex,
    kind: runtimeKind("container-link"),
  }));
}

function valenceLinks(
  semantics: RuntimeSemantics,
  anchors: ContainerAnchor[],
): FactshiftSimulationLink[] {
  const links: FactshiftSimulationLink[] = [];
  const counts = activeValences(semantics)
    .map(valence => semantics.valenceCounts[valence]);
  const maxCount = Math.max(...counts, 1);

  for (const anchor of anchors) {
    for (const valence of VALENCE_ORDER) {
      const count = semantics.valenceByAffinity[anchor.affinity][valence] ?? 0;
      if (count <= 0) {
        continue;
      }

      links.push({
        source: `workbench-valence:${valence}`,
        target: anchor.id,
        strength: 0.1 + (count / maxCount) * 0.15,
        colorindex: VALENCE_META[valence].colorindex,
        kind: runtimeKind("valence-link"),
      });
    }
  }

  return links;
}

function focusLink(
  run: FactshiftWorkbenchRun,
  placements: RegisterPlacement[],
): FactshiftSimulationLink[] {
  if (!run.result.success) {
    return [];
  }

  const runtime = run.result.runtime;
  const placement = placements.find(item => item.key === runtime.registers.focusKey);
  if (!placement) {
    return [];
  }

  return [{
    source: 'workbench-stage:interpret',
    target: placement.id,
    strength: 0.12,
    colorindex: 5,
    kind: runtimeKind("focus-link"),
  }];
}

function resonanceLinks(
  run: FactshiftWorkbenchRun,
  placements: RegisterPlacement[],
): FactshiftSimulationLink[] {
  const idsByKey = new Map<string, string>(placements.map(placement => [placement.key, placement.id]));
  const links: FactshiftSimulationLink[] = [];

  explicitCouplings(run).forEach(pair => {
    const source = idsByKey.get(pair.source);
    const target = idsByKey.get(pair.target);
    if (!source || !target) {
      return;
    }

    links.push({
      source,
      target,
      strength: 0.3,
      colorindex: 10,
      kind: runtimeKind("coupling-link"),
    });
  });

  run.resonances
    .slice()
    .sort((left, right) => right.strength - left.strength)
    .slice(0, MAX_RESONANCE_LINKS)
    .forEach(resonance => {
      const source = idsByKey.get(resonance.keys[0]);
      const target = idsByKey.get(resonance.keys[1]);
      if (!source || !target) {
        return;
      }

      const meta = RESONANCE_META[resonance.type];
      links.push({
        source,
        target,
        strength: 0.08 + resonance.strength * 0.18,
        colorindex: meta.colorindex,
        kind: runtimeKind(`resonance:${resonance.type}`),
      });
    });

  return links;
}

function buildRuntimeProjection(
  run: FactshiftWorkbenchRun,
  width: number,
): RuntimeProjection {
  const semantics = collectRuntimeSemantics(run);
  const stages = stageNodes(run, width, semantics);
  const issues = issueNodes(run, width, semantics);

  if (!run.result.success) {
    return {
      nodes: [...stages, ...issues],
      links: stageLinks(run),
    };
  }

  const anchors = buildContainerAnchors(semantics, width);
  const containers = containerNodes(run, semantics, anchors);
  const valences = valenceNodes(run, semantics, anchors, width);
  const placements = registerPlacements(anchors, run);
  const registers = registerNodes(run, semantics, placements);
  const state = stateProjection(run, semantics, placements);

  return {
    nodes: [
      ...stages,
      ...valences,
      ...containers,
      ...registers,
      ...state.nodes,
    ],
    links: [
      ...stageLinks(run),
      ...valenceLinks(semantics, anchors),
      ...containerLinks(anchors, placements),
      ...focusLink(run, placements),
      ...resonanceLinks(run, placements),
      ...state.links,
    ],
  };
}

export function renderWorkbenchRuntime(
  run: FactshiftWorkbenchRun,
): void {
  writeWorkbenchOutput(summarizeRuntimeRun(run));
  paintDebug();
  // The run's steps, beside the line in the Spw window (workbench-steps.ts).
  showRunSteps(run);
}

/** Take the runtime's trace (its stages and registers as nodes) off the canvas. */
export function clearWorkbenchRuntimeProjection(): void {
  const spwashi = ensureSpwashiInterface();
  replaceNodeCollection(getNodeCollection().filter(node => !isWorkbenchRuntimeNode(node)));
  replaceLinkCollection(spwashi.links.filter(link => !isWorkbenchRuntimeLink(link)));
}

export function syncWorkbenchRuntimeProjection(
  run: FactshiftWorkbenchRun,
): void {
  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;

  const retainedNodes = getNodeCollection().filter(node => !isWorkbenchRuntimeNode(node));
  const projection = buildRuntimeProjection(run, width);
  const projectedNodes = projection.nodes.map((node, index) => {
    const normalized = NODE_MANAGER.normalize(
      node,
      retainedNodes.length + index,
      {},
      true,
    );
    return NODE_MANAGER.processNode(normalized, retainedNodes.length + index);
  });

  replaceNodeCollection([...retainedNodes, ...projectedNodes]);

  const retainedLinks = spwashi.links.filter(link => !isWorkbenchRuntimeLink(link));
  replaceLinkCollection([...retainedLinks, ...projection.links]);
}

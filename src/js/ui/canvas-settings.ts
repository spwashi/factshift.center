// Live bridge between Spw settings expressions/documents (`settings-doc.ts`),
// simulation forces, URL query parameters, reading modes (`reading.ts`), and
// the visit's register-bank memory budget (`session-context.ts`).
import { FORCE_DEFAULTS } from '../../ts/simulation/force-config';
import { SCENE_WORDS } from '../../ts/simulation/scene-tune';
import { classifyDevice, type DeviceClass } from '../../ts/simulation/layout-profile';
import { isInertiaMode, type InertiaMode } from '../../ts/simulation/inertia-modes.js';
import { readLook, type LookChoice } from '../../ts/simulation/view/looks';
import {
  DEFAULT_CANVAS_SETTINGS,
  formatCanvasSettingsDoc,
  formatCanvasSettingsLine,
  formatSettingsPatch,
  formatSettingsProblems,
  isSettingsSource,
  parseSettingsDocument,
  SETTINGS_STORAGE_KEY,
  type CanvasSettings,
  type ParsedSettingsDocument,
  type SceneWord,
  type SettingsDeviceContext,
} from '../../ts/memory/settings-doc';
import { getSpwashiForces } from '../spwashi/parameters';
import { ensureSpwashiInterface } from '../spwashi/interface';
import { reinitSpwashi } from '../spwashi/simulation-state';
import { initSvgProperties, simulationElements } from '../simulation/basic';
import {
  containerLabelsShown,
  contrastMode,
  layoutMode,
  layoutScale,
  nestedWord,
  depthWord,
  referencesWord,
  setDepthWord,
  setReferencesWord,
  paletteMode,
  particlesOn,
  setContainerLabels,
  setContrastMode,
  setLayoutMode,
  setLayoutScale,
  setNestedWord,
  setPaletteMode,
  setParticles,
  marksWord,
  slipsWord,
  patchworkWord,
  edgesWord,
  linesWord,
  tableWord,
  setTableWord,
  typeWord,
  setTypeWord,
  frameWord,
  setMarksWord,
  setSlipsWord,
  setPatchworkWord,
  setEdgesWord,
  setLinesWord,
  setFrameWord,
} from '../modes/spw/reading';
import { getHeldLine, redrawHeldLine } from '../modes/spw/held-line';
import { recordEffect } from './effect-ledger';

export { isSettingsSource };

const listeners = new Set<() => void>();

/** Subscribe to canvas settings changes (e.g. `physics-params.ts` sync). */
export function onCanvasSettingsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Say that a setting changed by another way than a settings line (the look tray). */
export function notifyChanged(): void {
  listeners.forEach(listener => listener());
}

/** Current viewport device class & pointer coarseness for conditional `.spw` blocks. */
export function currentDeviceContext(): SettingsDeviceContext {
  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1024);
  const height = spwashi.parameters.height ?? (typeof window !== 'undefined' ? window.innerHeight : 768);
  const coarse = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return { device: classifyDevice(width, height), coarse };
}

function currentSceneWord(): SceneWord {
  try {
    const word = new URLSearchParams(window.location.search).get('scene') || 'field';
    return (word in SCENE_WORDS ? word : 'field') as SceneWord;
  } catch {
    return 'field';
  }
}

export function currentInertiaMode(): InertiaMode {
  const mode = getSpwashiForces().inertia;
  return isInertiaMode(mode) ? mode : DEFAULT_CANVAS_SETTINGS.inertia;
}

/** Snapshot all live canvas settings as one typed record. */
export function readLiveCanvasSettings(): CanvasSettings {
  const forces = getSpwashiForces();
  const budget = ensureSpwashiInterface().workbench?.getMemoryBudget?.() ?? {
    maxCells: DEFAULT_CANVAS_SETTINGS.maxCells,
    maxCost: DEFAULT_CANVAS_SETTINGS.maxCost,
  };
  return {
    scene: currentSceneWord(),
    charge: forces.charge ?? FORCE_DEFAULTS.charge,
    drag: forces.velocityDecay ?? FORCE_DEFAULTS.velocityDecay,
    centering: forces.centerStrength ?? FORCE_DEFAULTS.centerStrength,
    linkPull: forces.linkScale ?? 1,
    inertia: currentInertiaMode(),
    labels: containerLabelsShown(),
    particles: particlesOn(),
    nested: nestedWord(),
    depth: depthWord(),
    references: referencesWord(),
    layout: layoutMode(),
    scale: layoutScale(),
    palette: paletteMode(),
    contrast: contrastMode(),
    marks: marksWord(),
    table: tableWord(),
    type: typeWord(),
    slips: slipsWord(),
    patchwork: patchworkWord(),
    edges: edgesWord(),
    lines: linesWord(),
    frame: frameWord(),
    maxCells: budget.maxCells,
    maxCost: budget.maxCost,
  };
}

/** Stored `.spw` settings document in this browser, or `''` when none is kept. */
export function readStoredSettingsSource(): string {
  try {
    return localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Save or clear the browser's `.spw` settings document (`factshift.settings`). */
export function writeStoredSettingsSource(source: string): void {
  try {
    const trimmed = source.trim();
    if (trimmed) localStorage.setItem(SETTINGS_STORAGE_KEY, trimmed);
    else localStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Private browsing keeps nothing; settings still hold for this visit.
  }
}

/** Format live settings as a single `^canvas{ ... }` expression. */
export function currentSettingsLine(options?: { numeric?: boolean; compact?: boolean }): string {
  return formatCanvasSettingsLine(readLiveCanvasSettings(), options);
}

/** Format live settings as a multi-section `.spw` document. */
export function currentSettingsDoc(options?: { numeric?: boolean; includeDeviceSample?: boolean }): string {
  return formatCanvasSettingsDoc(readLiveCanvasSettings(), options);
}

function writeUrlParam(key: string, value: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
    history.replaceState(history.state, '', url);
  } catch {
    // Address could not be rewritten; setting still applies for this visit.
  }
}

export interface ApplySettingsOptions {
  /** Save raw expression/document under `factshift.settings`. */
  persist?: boolean;
  /** Respect existing explicit URL query params instead of overwriting them (used on boot). */
  respectUrl?: boolean;
  /** Skip redrawing / reinitializing simulation (used during early boot). */
  silent?: boolean;
  /** Record in debug effect ledger (default true unless silent). */
  record?: boolean;
}

export interface ApplySettingsResult {
  parsed: ParsedSettingsDocument;
  applied: boolean;
  receipt: string;
  problemText: string;
}

/** Apply a single `^canvas{ ... }` expression or multi-section `.spw` settings document live. */
export function applyCanvasSettingsSource(
  source: string,
  options: ApplySettingsOptions = {},
): ApplySettingsResult {
  const ctx = currentDeviceContext();
  const parsed = parseSettingsDocument(source, ctx);
  const problemText = formatSettingsProblems(parsed.problems);
  const patch = { ...parsed.patch };

  if (options.respectUrl) {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('scene')) delete patch.scene;
      if (params.has('charge')) delete patch.charge;
      if (params.has('velocityDecay')) delete patch.drag;
      if (params.has('centerStrength')) delete patch.centering;
      if (params.has('linkPull')) delete patch.linkPull;
      if (params.has('inertia')) delete patch.inertia;
      for (const choice of Object.keys(readLook(params.get('look') ?? '')) as LookChoice[]) delete patch[choice];
    } catch {
      // Ignore URL parsing issues.
    }
  }

  const forces = getSpwashiForces();
  let needsReinit = false;
  let needsRedraw = false;

  if (patch.scene !== undefined) {
    if (!options.respectUrl) writeUrlParam('scene', patch.scene === 'field' ? null : patch.scene);
    needsReinit = true;
  }
  if (patch.charge !== undefined) {
    forces.charge = patch.charge;
    if (!options.respectUrl) writeUrlParam('charge', patch.charge === FORCE_DEFAULTS.charge ? null : String(patch.charge));
    needsReinit = true;
  }
  if (patch.drag !== undefined) {
    forces.velocityDecay = patch.drag;
    if (!options.respectUrl) writeUrlParam('velocityDecay', patch.drag === FORCE_DEFAULTS.velocityDecay ? null : String(patch.drag));
    needsReinit = true;
  }
  if (patch.centering !== undefined) {
    forces.centerStrength = patch.centering;
    if (!options.respectUrl) writeUrlParam('centerStrength', patch.centering === FORCE_DEFAULTS.centerStrength ? null : String(patch.centering));
    needsReinit = true;
  }
  if (patch.linkPull !== undefined) {
    forces.linkScale = patch.linkPull;
    if (!options.respectUrl) writeUrlParam('linkPull', patch.linkPull === 1 ? null : String(patch.linkPull));
    needsReinit = true;
  }
  if (patch.inertia !== undefined) {
    needsReinit ||= patch.inertia !== currentInertiaMode();
    forces.inertia = patch.inertia;
    // A kept document can supply different values on different devices. A
    // Feel-panel choice, by contrast, is an explicit override in this URL.
    if (!options.respectUrl) writeUrlParam('inertia', options.persist ? null : patch.inertia);
  }
  if (patch.labels !== undefined) setContainerLabels(patch.labels);
  if (patch.particles !== undefined) {
    setParticles(patch.particles);
    needsRedraw = true;
  }
  if (patch.nested !== undefined) {
    setNestedWord(patch.nested);
    needsReinit = true;
  }
  if (patch.depth !== undefined) {
    setDepthWord(patch.depth);
    needsRedraw = true;
  }
  if (patch.references !== undefined) {
    setReferencesWord(patch.references);
    needsRedraw = true;
  }
  if (patch.layout !== undefined) {
    setLayoutMode(patch.layout);
    needsRedraw = true;
  }
  if (patch.scale !== undefined) {
    setLayoutScale(patch.scale);
    needsRedraw = true;
  }
  if (patch.palette !== undefined) {
    setPaletteMode(patch.palette);
    needsRedraw = true;
  }
  if (patch.contrast !== undefined) setContrastMode(patch.contrast);
  if (patch.marks !== undefined) {
    setMarksWord(patch.marks);
    needsRedraw = true;
  }
  if (patch.table !== undefined) setTableWord(patch.table);
  if (patch.type !== undefined) {
    setTypeWord(patch.type);
    needsRedraw = true;
  }
  if (patch.slips !== undefined) setSlipsWord(patch.slips);
  if (patch.patchwork !== undefined) setPatchworkWord(patch.patchwork);
  if (patch.edges !== undefined) setEdgesWord(patch.edges);
  if (patch.lines !== undefined) setLinesWord(patch.lines);
  if (patch.frame !== undefined) setFrameWord(patch.frame);
  if (patch.maxCells !== undefined || patch.maxCost !== undefined) {
    ensureSpwashiInterface().workbench?.setMemoryBudget?.({ maxCells: patch.maxCells, maxCost: patch.maxCost });
  }

  const patchKeys = Object.keys(patch);
  const applied = patchKeys.length > 0;
  if (options.persist && (applied || parsed.skippedBlocks.length > 0)) {
    writeStoredSettingsSource(source);
  }

  if (!options.silent) {
    if (needsRedraw && getHeldLine()) redrawHeldLine();
    else if (needsReinit) reinitSpwashi();
  }

  const summary = formatSettingsPatch(patch);
  const bits: string[] = [];
  if (summary) bits.push(`settings · ${summary}`);
  else if (parsed.skippedBlocks.length && !problemText) bits.push(`kept for ${parsed.skippedBlocks.join(', ')}`);
  else if (!problemText) bits.push('no settings changed');
  if (problemText) bits.push(problemText);
  const receipt = bits.join(' · ');

  if (!options.silent && options.record !== false && (applied || problemText)) {
    recordEffect('settings', receipt);
  }
  notifyChanged();
  return { parsed, applied, receipt, problemText };
}

/** Restore default settings and forget any stored `.spw` settings document. */
export function resetCanvasSettings(): string {
  writeStoredSettingsSource('');
  const result = applyCanvasSettingsSource(
    formatCanvasSettingsLine({ ...DEFAULT_CANVAS_SETTINGS }),
    { persist: false, record: false },
  );
  writeUrlParam('inertia', null);
  recordEffect('settings', 'reset canvas settings to defaults');
  return result.applied ? 'settings reset to defaults' : 'settings already at defaults';
}

let resizeWired = false;
let lastDevice: DeviceClass | null = null;

/** Apply any stored `.spw` settings document on boot and re-evaluate device overrides on resize. */
export function initCanvasSettings(): void {
  const ctx = currentDeviceContext();
  lastDevice = ctx.device ?? null;
  if (ctx.device && typeof document !== 'undefined') {
    document.body.dataset.device = ctx.device;
  }
  const stored = readStoredSettingsSource();
  if (stored.trim()) {
    applyCanvasSettingsSource(stored, { persist: false, respectUrl: true, silent: true, record: false });
  }
  if (!resizeWired && typeof window !== 'undefined') {
    resizeWired = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const spwashi = ensureSpwashiInterface();
        const params = new URLSearchParams(window.location.search);
        const fixedSize = params.has('size');
        if (!fixedSize && !params.has('width')) {
          spwashi.parameters.width = window.innerWidth;
        }
        if (!fixedSize && !params.has('height')) {
          spwashi.parameters.height = window.innerHeight;
        }
        initSvgProperties(simulationElements.svg);
        const next = currentDeviceContext();
        const crossed = next.device && next.device !== lastDevice;
        lastDevice = next.device ?? lastDevice;
        if (next.device) document.body.dataset.device = next.device;
        const savedDoc = readStoredSettingsSource();
        if (crossed && savedDoc.trim()) {
          applyCanvasSettingsSource(savedDoc, { persist: false, respectUrl: true, record: false });
        } else if (crossed && getHeldLine()) {
          redrawHeldLine();
        }
      }, 180);
    });
  }
}

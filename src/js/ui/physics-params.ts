// How the canvas feels, chosen in words on the node tool's feel card. Each
// row is one of the simulation's parameters, and each word a value of it:
//
//   spacing  huddle · close · apart · wide · spread    the charge (a push)
//   flow     glide · easy · even · thick · stuck       how fast motion dies
//   gather   free · drift · near · hold · pin          the pull to the middle
//   ties     slack · loose · drawn · taut · tight      every link's pull, scaled
//   scene    field · parlour · hall · carnival · hush  the pie's scene words, on the operators
//
// The middle words are the defaults. A choice is laid out at once and written
// into the address, so a reload or a shared link keeps it; a value set some
// other way lights the word nearest it. The card's parameters toggle shows
// each row as the parameter it sets (charge, velocityDecay, centerStrength,
// linkPull) and each choice as its number; this browser keeps the choice.
import { LOOK_SAYS } from '../../ts/simulation/view/looks';
import { FEEL_POSTURES, formatSpwLabel } from '../../ts/ui/control-grammar';
import { getSpwashiForces } from "../spwashi/parameters";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { FORCE_DEFAULTS } from "../../ts/simulation/force-config";
import { SCENE_WORDS, sceneLight } from "../../ts/simulation/scene-tune";
import { INERTIA_MODES } from "../../ts/simulation/inertia-modes.js";
import {
  CONTRAST_CHOICES,
  FLOW_STOPS,
  GATHER_STOPS,
  LAYOUT_CHOICES,
  NESTED_CHOICES,
  SCALE_CHOICES,
  PALETTE_CHOICES,
  REFERENCES_CHOICES,
  SPACING_STOPS,
  TIES_STOPS,
} from "../../ts/memory/settings-doc";
import {
  BOX_CUES, boxCue, setBoxCue,
  contrastMode,
  layoutMode,
  layoutScale,
  nestedWord,
  paletteMode,
  particlesOn,
  referencesWord,
  setContrastMode,
  setLayoutMode,
  setLayoutScale,
  setNestedWord,
  setPaletteMode,
  setParticles,
  setReferencesWord,
} from "../modes/spw/reading";
import { getHeldLine, redrawHeldLine } from "../modes/spw/held-line";
import {
  applyCanvasSettingsSource,
  currentInertiaMode,
  currentSettingsDoc,
  currentSettingsLine,
  onCanvasSettingsChanged,
  readStoredSettingsSource,
  resetCanvasSettings,
} from "./canvas-settings";
import { sayInNodePanel } from "./node-panel";
import { rememberNodeAct } from "./node-select-arrange";

interface Feel {
  key: string;
  name: string;
  /** Its key in the address. */
  address: string;
  stops: Array<[word: string, value: number]>;
  fallback: number;
  read: () => number;
  write: (value: number) => void;
  /** The address's form of a value. */
  addressed: (value: number) => string;
}

function feels(): Feel[] {
  const forces = getSpwashiForces();
  return [
    {
      key: 'repel', name: 'spacing', address: 'charge',
      stops: SPACING_STOPS.map(([word, value]) => [word, value]),
      fallback: FORCE_DEFAULTS.charge,
      read: () => forces.charge ?? FORCE_DEFAULTS.charge,
      write: value => { forces.charge = value; },
      addressed: String,
    },
    {
      key: 'drag', name: 'flow', address: 'velocityDecay',
      stops: FLOW_STOPS.map(([word, value]) => [word, value]),
      fallback: FORCE_DEFAULTS.velocityDecay,
      read: () => forces.velocityDecay ?? FORCE_DEFAULTS.velocityDecay,
      write: value => { forces.velocityDecay = value; },
      addressed: String,
    },
    {
      key: 'centering', name: 'gather', address: 'centerStrength',
      stops: GATHER_STOPS.map(([word, value]) => [word, value]),
      fallback: FORCE_DEFAULTS.centerStrength,
      read: () => forces.centerStrength ?? FORCE_DEFAULTS.centerStrength,
      write: value => { forces.centerStrength = value; },
      addressed: String,
    },
    {
      key: 'link-pull', name: 'ties', address: 'linkPull',
      stops: TIES_STOPS.map(([word, value]) => [word, value]),
      fallback: 1,
      read: () => forces.linkScale ?? 1,
      write: value => { forces.linkScale = value; },
      addressed: String,
    },
  ];
}

const AS_PARAMETERS = 'factshift.feel-parameters';
let asParameters = (() => {
  try {
    return localStorage.getItem(AS_PARAMETERS) === '1';
  } catch {
    return false;
  }
})();

/** A choice as the card shows it: its word, or the number it sets. */
const shown = (feel: Feel, word: string): string => {
  const stop = feel.stops.find(each => each[0] === word);
  return asParameters && stop ? String(stop[1]) : word;
};

/** The word nearest a value. */
function wordFor(feel: Feel, value: number): string {
  return feel.stops.reduce((best, stop) => (Math.abs(stop[1] - value) < Math.abs(best[1] - value) ? stop : best))[0];
}

/** A feel's name and word for a key and value in the address (charge=-30 → spacing, apart), or null. */
export function feelWordFor(key: string, value: string): { name: string; word: string } | null {
  if (key === 'scene') return { name: 'scene', word: value || 'field' };
  const feel = feels().find(candidate => candidate.address === key);
  const number = Number(value);
  if (!feel || value === '' || !Number.isFinite(number)) return null;
  return { name: feel.name, word: wordFor(feel, number) };
}

function writeAddress(feel: Feel, value: number): void {
  try {
    const url = new URL(window.location.href);
    if (value === feel.fallback) url.searchParams.delete(feel.address);
    else url.searchParams.set(feel.address, feel.addressed(value));
    history.replaceState(history.state, '', url);
  } catch {
    // The address could not be written; the choice still holds for this visit.
  }
}

function sceneWord(): string {
  try {
    const word = new URLSearchParams(window.location.search).get('scene') || 'field';
    return word in SCENE_WORDS ? word : 'field';
  } catch {
    return 'field';
  }
}

/** A scene's light on the whole stage (scene-tune.ts): body carries its tint and how vivid, as it carries the palette. */
function lightScene(word: string): void {
  const { tint, vivid } = sceneLight(word);
  if (tint === 'own') delete document.body.dataset.sceneLight;
  else document.body.dataset.sceneLight = tint;
  if (vivid === 1) document.body.style.removeProperty('--scene-vivid');
  else document.body.style.setProperty('--scene-vivid', String(vivid));
}

function writeScene(word: string): void {
  try {
    const url = new URL(window.location.href);
    if (word === 'field') url.searchParams.delete('scene');
    else url.searchParams.set('scene', word);
    history.replaceState(history.state, '', url);
  } catch {
    // The address could not be written; the tick still reads a scene it can.
  }
}

/** Light each row's word for its value now, in words or as parameters. */
export function syncPhysicsParams(): void {
  for (const feel of feels()) {
    const now = wordFor(feel, feel.read());
    const row = document.querySelector<HTMLElement>(`.node-feel[data-param="${feel.key}"]`);
    const name = row?.querySelector('span');
    if (name) name.textContent = `%${asParameters ? feel.address : feel.name}`;
    row?.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
      button.textContent = shown(feel, button.dataset.word ?? '');
      button.setAttribute('aria-pressed', String(button.dataset.word === now));
    });
  }
  const toggle = document.querySelector<HTMLButtonElement>('.node-feel-toggle');
  toggle?.setAttribute('aria-pressed', String(asParameters));
  const scene = sceneWord();
  lightScene(scene);
  const forces = getSpwashiForces();
  const inertia = currentInertiaMode();
  document.querySelectorAll<HTMLButtonElement>('[data-role="feel-postures"] button').forEach(button => {
    const posture = FEEL_POSTURES.find(p => p.id === button.dataset.posture);
    const matches = Boolean(
      posture
      && (forces.charge ?? FORCE_DEFAULTS.charge) === posture.charge
      && (forces.velocityDecay ?? FORCE_DEFAULTS.velocityDecay) === posture.velocityDecay
      && (forces.centerStrength ?? FORCE_DEFAULTS.centerStrength) === posture.centerStrength
      && (forces.linkScale ?? 1) === posture.linkScale
      && scene === posture.scene
      && inertia === posture.inertia,
    );
    button.setAttribute('aria-pressed', String(matches));
  });
  // The card's title says the feel now, so a folded card still reads it.
  const state = document.querySelector<HTMLElement>('[data-role=feel-state]');
  if (state) state.textContent = [...feels().map(feel => wordFor(feel, feel.read())), `@${scene}`].join(' · ');
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="scene"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === scene));
  });
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="inertia"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === inertia));
  });
  const braceVal = particlesOn() ? 'particles' : 'boxes';
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="braces"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === braceVal));
  });
  const currentNested = nestedWord();
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="nested"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === currentNested));
  });
  const currentRefs = referencesWord();
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="references"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === currentRefs));
  });
  const currentLayout = layoutMode();
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="layout"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === currentLayout));
  });
  const currentScale = layoutScale();
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="scale"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === currentScale));
  });
  const currentPalette = paletteMode();
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="palette"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === currentPalette));
  });
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="box-cue"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === boxCue()));
  });
  const currentContrast = contrastMode();
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="contrast"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === currentContrast));
  });
  const docField = document.querySelector<HTMLTextAreaElement>('[data-role="settings-spw"]');
  if (docField && document.activeElement !== docField) {
    const stored = readStoredSettingsSource();
    docField.value = stored && stored.includes('\n')
      ? stored
      : currentSettingsLine({ numeric: asParameters, compact: !asParameters });
  }
}

export function initPhysicsParams(): void {
  const postureStrip = document.querySelector<HTMLElement>('[data-role="feel-postures"]');
  if (postureStrip && !postureStrip.childElementCount) {
    for (const posture of FEEL_POSTURES) {
      const button = postureStrip.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.posture = posture.id;
      button.textContent = formatSpwLabel(posture.sigil, posture.key);
      button.title = posture.title;
      button.onclick = () => {
        const currentFeels = feels();
        const snapshot = {
          charge: currentFeels[0].read(),
          velocityDecay: currentFeels[1].read(),
          centerStrength: currentFeels[2].read(),
          linkScale: currentFeels[3].read(),
          scene: sceneWord(),
          inertia: currentInertiaMode(),
        };
        const applyValues = (vals: typeof snapshot) => {
          currentFeels[0].write(vals.charge); writeAddress(currentFeels[0], vals.charge);
          currentFeels[1].write(vals.velocityDecay); writeAddress(currentFeels[1], vals.velocityDecay);
          currentFeels[2].write(vals.centerStrength); writeAddress(currentFeels[2], vals.centerStrength);
          currentFeels[3].write(vals.linkScale); writeAddress(currentFeels[3], vals.linkScale);
          writeScene(vals.scene);
          applyCanvasSettingsSource(`^canvas{ =inertia[${vals.inertia}] }`, { record: false });
          reinitSpwashi();
          syncPhysicsParams();
        };
        applyValues({
          charge: posture.charge,
          velocityDecay: posture.velocityDecay,
          centerStrength: posture.centerStrength,
          linkScale: posture.linkScale,
          scene: posture.scene,
          inertia: posture.inertia,
        });
        sayInNodePanel(`${formatSpwLabel(posture.sigil, posture.key)} · ${posture.title}`);
        rememberNodeAct(`feel ${posture.id}`, () => {
          applyValues(snapshot);
          return `feel restored to previous values`;
        });
      };
    }
  }
  for (const feel of feels()) {
    const group = document.querySelector<HTMLElement>(`.node-feel[data-param="${feel.key}"] .action-group`);
    if (!group || group.childElementCount) continue;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', feel.name);
    for (const [word, value] of feel.stops) {
      const button = group.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.word = word;
      button.textContent = word;
      button.title = `${feel.name}: ${word} (${feel.address} ${value})`;
      button.onclick = () => {
        const before = feel.read();
        const name = asParameters ? feel.address : feel.name;
        const say = (at: number) => (asParameters ? String(at) : wordFor(feel, at));
        if (before === value) {
          sayInNodePanel(`${name} is ${say(value)}`);
          return;
        }
        feel.write(value);
        writeAddress(feel, value);
        reinitSpwashi();
        syncPhysicsParams();
        sayInNodePanel(`${name} ${say(before)} → ${say(value)}`);
        // The foot's undo takes the step back, as it takes back a selection.
        rememberNodeAct(feel.name, () => {
          feel.write(before);
          writeAddress(feel, before);
          reinitSpwashi();
          syncPhysicsParams();
          return `${name} back to ${say(before)}`;
        });
      };
    }
  }
  const sceneGroup = document.querySelector<HTMLElement>('.node-feel[data-param="scene"] .action-group');
  if (sceneGroup && !sceneGroup.childElementCount) {
    sceneGroup.setAttribute('role', 'group');
    sceneGroup.setAttribute('aria-label', 'scene');
    for (const [word, spec] of Object.entries(SCENE_WORDS)) {
      const button = sceneGroup.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.word = word;
      button.textContent = word;
      button.title = spec.says;
      button.onclick = () => {
        const before = sceneWord();
        if (before === word) {
          sayInNodePanel(`scene is ${word}. ${spec.says}`);
          return;
        }
        writeScene(word);
        reinitSpwashi();
        syncPhysicsParams();
        sayInNodePanel(`scene ${before} → ${word}. ${spec.says}`);
        rememberNodeAct('scene', () => {
          writeScene(before);
          reinitSpwashi();
          syncPhysicsParams();
          return `scene back to ${before}`;
        });
      };
    }
  }
  const wireChoiceRow = <T extends string>(
    param: string,
    label: string,
    choices: readonly T[],
    read: () => T,
    write: (value: T) => void,
    titles: Readonly<Record<string, string>>,
    redraw: boolean,
  ) => {
    const group = document.querySelector<HTMLElement>(`.node-feel[data-param="${param}"] .action-group`);
    if (!group || group.childElementCount) return;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    for (const word of choices) {
      const button = group.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.word = word;
      button.textContent = word;
      button.title = titles[word] ?? `${label}: ${word}`;
      button.onclick = () => {
        const before = read();
        if (before === word) {
          sayInNodePanel(`${label} is ${word}`);
          return;
        }
        write(word);
        if (redraw && getHeldLine()) redrawHeldLine();
        syncPhysicsParams();
        sayInNodePanel(`${label} ${before} → ${word}`);
        rememberNodeAct(label, () => {
          write(before);
          if (redraw && getHeldLine()) redrawHeldLine();
          syncPhysicsParams();
          return `${label} back to ${before}`;
        });
      };
    }
  };

  wireChoiceRow(
    'inertia',
    'axis inertia',
    INERTIA_MODES,
    currentInertiaMode,
    mode => { applyCanvasSettingsSource(`^canvas{ =inertia[${mode}] }`, { record: false }); },
    {
      off: 'Let both axes respond normally',
      role: 'Resist movement on the axes that carry each part’s written relation',
      rows: 'Resist vertical movement to hold rows',
      columns: 'Resist horizontal movement to hold columns',
    },
    false,
  );
  const inertiaScrub = document.querySelector<HTMLButtonElement>('[data-inertia-scrub]');
  const feelCard = inertiaScrub?.closest('details');
  if (inertiaScrub && feelCard && !inertiaScrub.onclick) {
    inertiaScrub.onclick = () => {
      const armed = inertiaScrub.getAttribute('aria-pressed') !== 'true';
      inertiaScrub.setAttribute('aria-pressed', String(armed));
      sayInNodePanel(armed ? 'Right edge previews axis inertia for held lines. Release to apply.' : 'Right edge returned to Feel controls.');
    };
    feelCard.addEventListener('toggle', () => {
      if (!feelCard.open) inertiaScrub.setAttribute('aria-pressed', 'false');
    });
  }
  wireChoiceRow(
    'braces',
    '{} braces',
    ['boxes', 'particles'] as const,
    () => (particlesOn() ? 'particles' : 'boxes'),
    value => { setParticles(value === 'particles'); },
    {
      boxes: 'Draw brace pairs as structural containers',
      particles: 'Draw brace pairs as charged dipole particles with pair-specific stiffness',
    },
    true,
  );
  wireChoiceRow(
    'nested',
    '%nested',
    NESTED_CHOICES,
    nestedWord,
    setNestedWord,
    {
      alike: 'Every nested body keeps full parent force strength',
      softer: 'Each nested level keeps 60% of its parent force strength',
      faint: 'Each nested level keeps 30% of its parent force strength',
    },
    true,
  );
  wireChoiceRow(
    'references',
    '~refs',
    REFERENCES_CHOICES,
    referencesWord,
    setReferencesWord,
    {
      drawn: 'Draw reference lines without pulling nodes together',
      near: 'Draw reference lines and pull referenced targets nearer',
      hidden: 'Hide cross-reference lines',
    },
    true,
  );
  wireChoiceRow(
    'layout',
    'layout',
    LAYOUT_CHOICES,
    layoutMode,
    setLayoutMode,
    LOOK_SAYS.layout,
    true,
  );
  wireChoiceRow(
    'scale',
    'scale',
    SCALE_CHOICES,
    layoutScale,
    setLayoutScale,
    {
      close: 'Draw a held line smaller. Radii and its own gaps stay in proportion. Packing pitch is unchanged',
      room: 'The measure a held line was written at',
      wide: 'Draw a held line larger, in the same proportions. Packing pitch is unchanged',
    },
    true,
  );
  wireChoiceRow(
    'palette',
    'palette',
    PALETTE_CHOICES,
    paletteMode,
    setPaletteMode,
    {
      operator: 'Color words, bonds, charges, and marks by their canonical Spw operator',
      role: 'Classic uniform slot-role colors',
      resonance: 'Derive accent colors deterministically from each expression’s slotHash',
    },
    true,
  );
  wireChoiceRow('box-cue', 'box connection', BOX_CUES, boxCue, setBoxCue, {
    auto: 'Tint the box and add a line in high contrast',
    tint: 'Match the rim and tab to the owner',
    line: 'Connect the owner to the box with a dashed line',
    both: 'Use tint and a dashed line together',
  }, false);
  wireChoiceRow(
    'contrast',
    'contrast',
    CONTRAST_CHOICES,
    contrastMode,
    setContrastMode,
    {
      auto: 'Follow system prefers-contrast',
      normal: 'Standard stroke weight',
      high: 'Stronger node rings, link opacity, and region borders',
    },
    false,
  );

  const docField = document.querySelector<HTMLTextAreaElement>('[data-role="settings-spw"]');
  const docFold = document.querySelector<HTMLElement>('[data-role="settings-doc-fold"]');
  if (docField && docFold && !docFold.dataset.wired) {
    docFold.dataset.wired = '1';
    docFold.addEventListener('click', (event) => {
      const action = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-settings-action]')?.dataset.settingsAction;
      if (!action) return;
      if (action === 'apply') {
        const result = applyCanvasSettingsSource(docField.value, { persist: true });
        sayInNodePanel(result.receipt);
        return;
      }
      if (action === 'doc') {
        docField.value = currentSettingsDoc({ numeric: asParameters, includeDeviceSample: true });
        docField.rows = Math.max(6, docField.value.split('\n').length + 1);
        sayInNodePanel('expanded settings as .spw document; edit and press apply');
        return;
      }
      if (action === 'copy') {
        const text = docField.value.trim() || currentSettingsLine({ numeric: asParameters });
        navigator.clipboard?.writeText(text).then(
          () => sayInNodePanel('copied settings .spw'),
          () => sayInNodePanel('copy failed; select from the box'),
        );
        return;
      }
      if (action === 'reset') {
        const note = resetCanvasSettings();
        docField.rows = 3;
        syncPhysicsParams();
        sayInNodePanel(note);
      }
    });
    docField.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        const result = applyCanvasSettingsSource(docField.value, { persist: true });
        sayInNodePanel(result.receipt);
      }
    });
  }

  onCanvasSettingsChanged(syncPhysicsParams);

  const toggle = document.querySelector<HTMLButtonElement>('.node-feel-toggle');
  if (toggle) {
    toggle.onclick = () => {
      asParameters = !asParameters;
      try {
        localStorage.setItem(AS_PARAMETERS, asParameters ? '1' : '0');
      } catch {
        // A private window keeps nothing; the toggle holds for this visit.
      }
      syncPhysicsParams();
      sayInNodePanel(asParameters ? 'feel as parameters' : 'feel in words');
    };
  }
  syncPhysicsParams();
}

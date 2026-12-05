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
import { getSpwashiForces } from "../spwashi/parameters";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { FORCE_DEFAULTS } from "../../ts/simulation/force-config";
import { SCENE_WORDS } from "../../ts/simulation/scene-tune";
import { sayInNodePanel } from "./node-panel";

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
      stops: [['huddle', -5], ['close', -15], ['apart', -30], ['wide', -100], ['spread', -300]],
      fallback: FORCE_DEFAULTS.charge,
      read: () => forces.charge ?? FORCE_DEFAULTS.charge,
      write: value => { forces.charge = value; },
      addressed: String,
    },
    {
      key: 'drag', name: 'flow', address: 'velocityDecay',
      stops: [['glide', 0.2], ['easy', 0.35], ['even', 0.52], ['thick', 0.7], ['stuck', 0.9]],
      fallback: FORCE_DEFAULTS.velocityDecay,
      read: () => forces.velocityDecay ?? FORCE_DEFAULTS.velocityDecay,
      write: value => { forces.velocityDecay = value; },
      addressed: String,
    },
    {
      key: 'centering', name: 'gather', address: 'centerStrength',
      stops: [['free', 0], ['drift', 0.02], ['near', 0.05], ['hold', 0.2], ['pin', 1]],
      fallback: FORCE_DEFAULTS.centerStrength,
      read: () => forces.centerStrength ?? FORCE_DEFAULTS.centerStrength,
      write: value => { forces.centerStrength = value; },
      addressed: String,
    },
    {
      key: 'link-pull', name: 'ties', address: 'linkPull',
      stops: [['slack', 0.25], ['loose', 0.5], ['drawn', 1], ['taut', 2], ['tight', 4]],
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
    if (name) name.textContent = asParameters ? feel.address : feel.name;
    row?.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
      button.textContent = shown(feel, button.dataset.word ?? '');
      button.setAttribute('aria-pressed', String(button.dataset.word === now));
    });
  }
  const toggle = document.querySelector<HTMLButtonElement>('.node-feel-toggle');
  toggle?.setAttribute('aria-pressed', String(asParameters));
  const scene = sceneWord();
  // The card's title says the feel now, so a folded card still reads it.
  const state = document.querySelector<HTMLElement>('[data-role=feel-state]');
  if (state) state.textContent = [...feels().map(feel => wordFor(feel, feel.read())), scene].join(' · ');
  document.querySelectorAll<HTMLButtonElement>('.node-feel[data-param="scene"] button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.word === scene));
  });
}

export function initPhysicsParams(): void {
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
      };
    }
  }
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

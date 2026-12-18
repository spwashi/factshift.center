import { nodeStay, toggleNodeStay, toolFocus, toggleToolFocus } from "../../ui/tool-behavior";
import { getDragMode, toggleDragMode } from "../../simulation/nodes/drag-mode";
import { recordEffect } from "../../ui/effect-ledger";
import { cycleTieMode, getTieMode } from "../../simulation/nodes/link-confirm";
import { getTapMode, toggleTapMode } from "../../simulation/nodes/tap-mode";
import { sayNearHandle } from "../../ui/handle-said";
import { withVerb } from "../../ui/phrase.mjs";
import { setLastTool } from "../../ui/focal-actions";
import { setDocumentMode } from "../index";
import { getSpwashiSimulation } from "../../spwashi/simulation-state";
import { stageOrigin } from "../../../ts/simulation/forces";
import {
  appendLinks,
  forEachLinkCollection,
  replaceLinkCollection,
}                              from "../../simulation/edges/management/index";
import {linkBySpwParts}        from "../../simulation/edges/data/link-spw";
import {getNodeCollection}     from "../../simulation/nodes/management/collection";
import {forEachNode, pushNode} from "../../simulation/nodes/data/operate";
import {getAllNodes}           from "../../simulation/nodes/data/selectors/multiple";
import {linkToCenter}          from "../../simulation/edges/data/link-center";
import {getDocumentDataIndex}  from "../dataindex/util";
import {boonConcept} from "../spw/commands/boon";
import {
  assignSpwashiActions,
  runSpwashiBane,
  runSpwashiBone,
  runSpwashiBonk,
  runSpwashiBoof,
  runSpwashiBoon,
  runSpwashiHonk,
  runSpwashiLore,
} from "../../spwashi/actions";
import { getSpwashiNode, reinitSpwashi } from "../../spwashi/simulation-state";
import {
  getSpwashiForces,
  getSpwashiLinkParameters,
  getSpwashiNodeParameters,
} from "../../spwashi/parameters";
import { stepSpwashiSessionCounter } from "../../spwashi/session";
import {
  acknowledgeSpwashiLonging,
  assignSpwashiCallbacks,
} from "../../spwashi/callbacks";
import type {
  FactshiftParameters,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../ts/types/global";

const dataindexPrefix = 'spwashi-action-';
// The last link pattern the motion card chose, shown on its button.
let linkPattern = '';
// Reads every card's and button's value again (set when the panel is built).
let refreshReflexes: () => void = () => {};
const DEFAULT_NODE_COUNT = 13;
const DEFAULT_LINK_STRENGTH = 0.1;

type ReflexHandler = () => unknown;
/**
 * A reflex: its label, what it does, what it is set to now (a toggle's on or
 * off, a cycle's value), and what a press would make of its card's value
 * ("→ −130"), so a mutation can be read before it is made.
 */
type ReflexEntry = [label: string, handler: ReflexHandler, state?: () => string, outcome?: () => string];

/** A number as the panel writes it: −10k, −1.5k, 120. */
const shortNumber = (value: number): string => {
  const rounded = Math.round(value);
  return Math.abs(rounded) >= 1000 ? `${Math.round(rounded / 100) / 10}k` : String(rounded);
};
/**
 * A card of reflexes: its title, the value it changes (shown beside the
 * title, so a press is answered), and its reflexes in one row or in labelled
 * rows that share columns (charge's set and nudge on one number line).
 */
type ReflexCard = {
  title: string
  state?: () => string
  reflexes: ReflexEntry[]
  rows?: Array<{ label: string; reflexes: ReflexEntry[] }>
};

/** Entries in the order their labels are given: smaller to larger, or mirrored around a center. */
function inOrder(entries: ReflexEntry[], labels: string[]): ReflexEntry[] {
  return labels.map(label => entries.find(([each]) => each === label)).filter((entry): entry is ReflexEntry => Boolean(entry));
}

type ButtonGroupMap = Map<number, HTMLButtonElement[]>;

function getNumericColorIndex(
  value: FactshiftSimulationNode["colorindex"] | FactshiftSimulationLink["colorindex"],
  fallback = getDocumentDataIndex(),
): number {
  if (value == null) return fallback;
  return typeof value === 'number' ? value : (Number(value) || fallback);
}

export function getActionIndexForNumber(index: number): string {
  return dataindexPrefix + (index);
}

export function getModifiedActionIndex(
  index: string | number,
  modifier = 1,
): string {
  const number = Number.parseInt(`${index}`.replace(dataindexPrefix, ''), 10);
  const modifiedNumber = number + modifier;
  const count = document.querySelectorAll('[data-actionindex]').length;
  if (count <= 0) {
    return getActionIndexForNumber(0);
  }
  return getActionIndexForNumber(modifiedNumber >= 0 ? modifiedNumber % count : count - 1);
}

function getDefaultNodeCount(): number {
  return getSpwashiNodeParameters().count ?? DEFAULT_NODE_COUNT;
}

function getDefaultLinkStrength(): number {
  return getSpwashiLinkParameters().strength ?? DEFAULT_LINK_STRENGTH;
}

function setCharge(
  forces: FactshiftParameters["forces"],
  value: number,
): void {
  forces.charge = value;
  reinitSpwashi();
}

function adjustCharge(
  forces: FactshiftParameters["forces"],
  delta: number,
): void {
  forces.charge = (forces.charge ?? 0) + delta;
  reinitSpwashi();
}

function updateAllNodeRadii(
  updateRadius: (radius: number) => number,
): void {
  forEachNode((node: FactshiftSimulationNode) => {
    node.r = updateRadius(node.r ?? 10);
  });
  reinitSpwashi();
}

function getReflexButtons(): HTMLButtonElement[] {
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>('#reflexes button'),
  );
}

function buildButtonGroups(
  buttons: HTMLButtonElement[],
  axis: 'x' | 'y',
): ButtonGroupMap {
  const groupsByPosition = new Map<number, HTMLButtonElement[]>();

  buttons.forEach(button => {
    const rect = button.getBoundingClientRect();
    const position = Math.round(axis === 'x' ? rect.x : rect.y);
    const group = groupsByPosition.get(position) || [];
    group.push(button);
    groupsByPosition.set(position, group);
  });

  return new Map(
    Array.from(groupsByPosition.entries())
      .sort(([a], [b]) => a - b)
      .map(([_, group], index) => [index, group]),
  );
}

function focusGroupedReflexButton(
  groups: ButtonGroupMap,
  axis: 'x' | 'y',
  step: 1 | -1,
): void {
  const activeButton = document.activeElement instanceof HTMLButtonElement
    ? document.activeElement
    : null;
  if (!activeButton) return;

  const currentPos = Math.round(
    axis === 'x'
      ? activeButton.getBoundingClientRect().x
      : activeButton.getBoundingClientRect().y,
  );
  const group = groups.get(currentPos);
  if (!group?.length) return;

  const index = group.indexOf(activeButton);
  if (index < 0) return;

  const nextIndex = (index + step + group.length) % group.length;
  group[nextIndex]?.focus();
}

export function initializeReflexMode(): void {
  const forces = getSpwashiForces();
  const defaultNodeCount = getDefaultNodeCount();
  const defaultLinkStrength = getDefaultLinkStrength();

  assignSpwashiActions({
    boon(nodeTimeout, nodeCount = defaultNodeCount) {
      async function* loop(timeout = 100, count = defaultNodeCount) {
        for (let i = 0; i < count; i++) {
          yield i;
          await new Promise(r => setTimeout(r, timeout));
        }
      }

      // Boon grows from the simulation's origin: each node starts at the
      // point centering pulls toward, its place on a small ring by its
      // count, and sets off outward as fast as the simulation is warm, so
      // the batch blooms while it is hot and settles as it cools.
      async function run() {
        const nodes: FactshiftSimulationNode[] = [];
        for await (const i of loop(nodeTimeout, nodeCount)) {
          const node = boonConcept['@node'](i, nodeCount) as FactshiftSimulationNode;
          const [x, y] = stageOrigin();
          const angle = (2 * Math.PI * i) / Math.max(nodeCount, 1);
          const speed = 2 + 12 * (getSpwashiSimulation()?.alpha() ?? 0);
          Object.assign(node, {
            x: x + Math.cos(angle) * 4,
            y: y + Math.sin(angle) * 4,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
          });
          pushNode(node);
          reinitSpwashi();
          nodes.push(node);
        }
        return nodes;
      }

      return run();
    },
    bane(data) {
      async function* timeoutLoop(
        timeout: number,
        iterations: number,
        iterable: FactshiftSimulationNode[],
      ) {
        for (let i = iterations; i > 0; i -= 1) {
          for (const node of iterable) {
            yield node;
            await new Promise(r => setTimeout(r, timeout));
          }
        }
      }

      async function run() {
        const nodes = data || getAllNodes();
        for await (const node of timeoutLoop(10, 13, nodes)) {
          const radius = node.r ?? 10;
          node.r = Math.min(radius * Math.random(), 100);
          node.r = Math.max((node.r ?? 10) * Math.random(), 10);
        }
        return nodes;
      }

      return run();
    },
    bone() {
      const nodeBuckets = new Map<
        FactshiftSimulationNode["colorindex"],
        FactshiftSimulationNode[]
      >();
      for (const node of getNodeCollection()) {
        const bucket = nodeBuckets.get(node.colorindex) || [];
        bucket.push(node);
        nodeBuckets.set(node.colorindex, bucket);
      }

      [...nodeBuckets.values()].forEach(arr => {
        let prev: FactshiftSimulationNode | undefined;
        let first: FactshiftSimulationNode | undefined;
        for (const node of arr) {
          first = first || node;
          const target = prev?.id !== undefined ? getSpwashiNode(prev.id) : undefined;
          const source = node.id !== undefined ? getSpwashiNode(node.id) : undefined;
          if (source && target) {
            const link: FactshiftSimulationLink = {
              source,
              target,
              colorindex: source.colorindex,
              strength: defaultLinkStrength * 0.3,
            };
            appendLinks(link);
          }
          prev = node;
        }
        if (prev?.id !== undefined && first?.id !== undefined) {
          const link = {
            source: prev.id,
            target: first.id,
            strength: defaultLinkStrength * 0.3
          };
          appendLinks(link);
        }
      });
      reinitSpwashi();
    },
    bonk(nodes) {
      (nodes || getNodeCollection()).forEach(node => {
        node.color = undefined;
        node.colorindex = getNumericColorIndex(node.colorindex) + 1;
      });
      reinitSpwashi();
    },
    honk() {
      forEachLinkCollection(link => {
        link.colorindex = getNumericColorIndex(link.colorindex) + 1;
        link.strength = (link.strength ?? defaultLinkStrength) * 1.5;
        return link;
      });
      reinitSpwashi();
    },
    boof(nodes) {
      const targetNodes = nodes || getNodeCollection();
      const clusters = new Map<string, FactshiftSimulationNode[]>();

      for (const node of targetNodes) {
        const gx = Math.round((node.x ?? 0) / 100);
        const gy = Math.round((node.y ?? 0) / 100);
        const key = `${gx},${gy}`;
        const group = clusters.get(key) || [];
        group.push(node);
        clusters.set(key, group);
      }

      for (const [, group] of clusters) {
        const cx = group.reduce((s, n) => s + (n.x ?? 0), 0) / group.length;
        const cy = group.reduce((s, n) => s + (n.y ?? 0), 0) / group.length;
        for (const node of group) {
          node.dimensions ??= {};
          node.dimensions.absorption = (node.dimensions.absorption ?? 0) + 1;
          node.layer ??= [];
          if (!node.layer.includes('boof')) node.layer.push('boof');
          node.fx = cx + (Math.random() - 0.5) * 20;
          node.fy = cy + (Math.random() - 0.5) * 20;
        }
      }
      reinitSpwashi();
    },
    lore(nodes, context) {
      const targetNodes = nodes || getNodeCollection();
      const label = context || 'lore';

      targetNodes.forEach((node, i) => {
        node.dimensions ??= {};
        node.dimensions.narrative = (node.dimensions.narrative ?? 0) + 1;
        node.layer ??= [];
        if (!node.layer.includes('lore')) node.layer.push('lore');
      });

      const storyNode: FactshiftSimulationNode = {
        name: label,
        kind: '__lore',
        r: 20,
        color: 'mediumpurple',
        stroke: '#ffffff',
        strokeWidth: 1,
        colorindex: 6,
        dimensions: { narrative: 1 },
        layer: ['lore'],
      };
      pushNode(storyNode);

      for (const node of targetNodes) {
        if (node.id !== undefined && storyNode.id !== undefined) {
          appendLinks({
            source: storyNode.id,
            target: node.id,
            strength: defaultLinkStrength * 0.2,
            colorindex: 6,
          });
        }
      }
      reinitSpwashi();
    }
  });

  const radiusReflexes: ReflexCard = {
    title: 'size',
    // The mean radius, which the three reflexes change.
    state: () => {
      const nodes = getNodeCollection();
      return nodes.length ? `r ${Math.round(nodes.reduce((sum, node) => sum + (node.r ?? 0), 0) / nodes.length)}` : '';
    },

    reflexes:
      [
        [
          '*=3.2',
          () => {
            updateAllNodeRadii(radius => radius * 3.2);
          },],
        [
          '/=2.3',
          () => {
            updateAllNodeRadii(radius => radius / 2.3);
          },
        ],
        [
          '=10',
          () => {
            updateAllNodeRadii(() => 10);
          },
        ],
      ]
  };
  const chargeSetReflexes: ReflexCard = {
    title: 'Set Charge',

    reflexes:
      [
        [
          '-100',
          () => {
            setCharge(forces, -100);
          },
        ],
        [
          '0',
          () => {
            setCharge(forces, 0);
          },
        ],
        [
          '100',
          () => {
            setCharge(forces, 100);
          },
        ],
        [
          '-1k',
          () => {
            setCharge(forces, -1000);
          },
        ],
        [
          '-10k',
          () => {
            setCharge(forces, -10000);
          },
        ],
      ]
  };
  const chargeTweakReflexes: ReflexCard = {
    title: 'Adjust Charge',

    reflexes:
      [
        [
          '-100',
          () => {
            adjustCharge(forces, -100);
          },
        ],
        [
          '-10',
          () => {
            adjustCharge(forces, -10);
          },
        ],
        [
          '*-1',
          () => {
            forces.charge = (forces.charge ?? 0) * -1;
            reinitSpwashi();
          },
        ],
        [
          '+10',
          () => {
            adjustCharge(forces, 10);
          },
        ],
        [
          // It multiplies by ten; the label said 13 (factshift.com's too).
          '*10',
          () => {
            forces.charge = (forces.charge ?? 0) * 10;
            reinitSpwashi();
          },
        ],
      ]
  };
  const loreReflexes: ReflexCard = {
    title: 'lore',

    reflexes:
      [
        [
          'boon',
          () => {
            runSpwashiBoon()
          },
        ],
        [
          'bone',
          () => {
            runSpwashiBone()
          },
        ],
        [
          'honk',
          () => {
            runSpwashiHonk()
          },
        ],
        [
          'bane',
          () => {
            runSpwashiBane();
            reinitSpwashi()
          },
        ],
        [
          'bonk',
          () => {
            runSpwashiBonk()
          },
        ],
        [
          'boof',
          () => {
            runSpwashiBoof()
          },
        ],
        [
          'lore',
          () => {
            runSpwashiLore()
          },
        ],
      ]
  };
  const forceReflexes: ReflexCard = {
    title: 'motion',
    reflexes:
           [
             [
               'link',
               () => {
                 const linkingPatterns: Array<
                   (nodes: FactshiftSimulationNode[]) => FactshiftSimulationLink[]
                 > = [linkToCenter, linkBySpwParts];
                 const i = stepSpwashiSessionCounter();
                 const pattern = linkingPatterns[i % linkingPatterns.length];
                 linkPattern = pattern === linkToCenter ? 'to center' : 'by parts';
                 replaceLinkCollection(pattern(getNodeCollection()));
                 reinitSpwashi();
               },
               () => linkPattern,
             ],
             [
               'speed decay',
               () => {
                 const options = [0.1, 0.2, 0.3, 0.4, 0.5];
                 const i = stepSpwashiSessionCounter();
                 forces.velocityDecay = options[i % options.length];
                 reinitSpwashi();
               },
               () => String(forces.velocityDecay ?? ''),
             ],
             [
               'box',
               () => {
                 forces.boundingBox = !forces.boundingBox;
                 reinitSpwashi();
               },
               () => (forces.boundingBox ? 'on' : 'off'),
             ],
             // Only forms allows a drop to rewrite the line.
             [
               'drag',
               () => {
                 toggleDragMode();
               },
               () => getDragMode(),
             ],
             // How a drop becomes a tie: now writes it, prime holds it (~),
             // gather collects on the node until ! or ^.
             [
               'tie',
               () => {
                 cycleTieMode();
               },
               () => getTieMode(),
             ],
             // What a tap on a node does: selects it, or names it (tap-mode.ts).
             [
               'tap',
               () => {
                 toggleTapMode();
               },
               () => getTapMode(),
             ],
           ]
  };
  // Top to bottom (the panel stacks its cards from the bottom up, so the
  // last here is the first seen): lore, motion, size, and charge by the
  // thumb, where its mutations are played. Size reads smaller, reset,
  // larger; charge's set and nudge share one number line; lore is mirrored
  // around its middle, creation and entropy at the ends. Each mutation shows
  // what it would make of the value before it is pressed.
  const chargeReflexes: ReflexCard = {
    title: 'charge',
    state: () => String(forces.charge ?? 0),
    reflexes: [],
    rows: [
      { label: 'set', reflexes: inOrder(chargeSetReflexes.reflexes, ['-10k', '-1k', '-100', '0', '100']) },
      { label: 'nudge', reflexes: chargeTweakReflexes.reflexes },
    ],
  };
  const charge = () => forces.charge ?? 0;
  const nudged: Record<string, (value: number) => number> = {
    '-100': value => value - 100,
    '-10': value => value - 10,
    '*-1': value => -value,
    '+10': value => value + 10,
    '*10': value => value * 10,
  };
  chargeReflexes.rows![1].reflexes = chargeReflexes.rows![1].reflexes.map(([label, handler]) =>
    [label, handler, undefined, () => `→ ${shortNumber(nudged[label]?.(charge()) ?? charge())}`] as ReflexEntry);
  const meanRadius = () => {
    const nodes = getNodeCollection();
    return nodes.length ? nodes.reduce((sum, node) => sum + (node.r ?? 0), 0) / nodes.length : 0;
  };
  const resized: Record<string, (value: number) => number> = {
    '/=2.3': value => value / 2.3,
    '=10': () => 10,
    '*=3.2': value => value * 3.2,
  };
  radiusReflexes.reflexes = inOrder(radiusReflexes.reflexes, ['/=2.3', '=10', '*=3.2']).map(([label, handler]) =>
    [label, handler, undefined, () => `r ${Math.round(resized[label]?.(meanRadius()) ?? meanRadius())}`] as ReflexEntry);
  loreReflexes.reflexes = inOrder(loreReflexes.reflexes, ['boon', 'bone', 'bonk', 'lore', 'honk', 'boof', 'bane']);
  const reflexes: ReflexCard[] = [
    chargeReflexes,
    radiusReflexes,
    forceReflexes,
    loreReflexes,
    {
      title: 'tools',
      state: () => toolFocus() === 'auto' ? 'Type on open · Esc exits' : '1–9 switch tools',
      reflexes: [['focus', toggleToolFocus, toolFocus], ['stay', toggleNodeStay, nodeStay]],
    },
  ];
  const reflexContainer = document.querySelector<HTMLElement>('#reflexes');
  if (!reflexContainer) {
    acknowledgeSpwashiLonging('wondering about reflex container');
    return;
  }

  // What the last press did, by the thumb (the stack's foot).
  const said = reflexContainer.appendChild(document.createElement('output'));
  said.dataset.role = 'reflex-said';
  said.setAttribute('aria-live', 'polite');

  const refreshers: Array<() => void> = [];
  const refresh = () => refreshers.forEach(update => update());
  refreshReflexes = refresh;

  let i = 0;
  reflexes.forEach((card) => {
    const {title, reflexes: entries, rows, state} = card;
    const section = reflexContainer.appendChild(document.createElement('section'));
    section.classList.add('card');
    const header = section.appendChild(document.createElement('header'));
    header.classList.add('card-header');
    header.append(title);
    if (state) {
      const value = header.appendChild(document.createElement('span'));
      value.className = 'reflex-state';
      refreshers.push(() => { value.textContent = state(); });
    }
    const body = section.appendChild(document.createElement('div'));
    body.classList.add('card-body');
    if (title === 'tools') {
      const hint = body.appendChild(document.createElement('p'));
      hint.className = 'reflex-focus';
      hint.textContent = 'Focus sets whether Map and Filter start typing. Stay keeps Node open after changes.';
    }

    for (const row of rows ?? [{ label: '', reflexes: entries }]) {
      const line = body.appendChild(document.createElement('div'));
      line.className = 'reflex-row';
      if (row.label) {
        const label = line.appendChild(document.createElement('span'));
        label.className = 'reflex-row-label';
        label.textContent = row.label;
      }
      const buttonContainer = line.appendChild(document.createElement('div'));
      buttonContainer.classList.add('action-group');
      row.reflexes.forEach(([label, handler, entryState, outcome]) => {
        const button = buttonContainer.appendChild(document.createElement('button'));
        button.type = 'button';
        button.append(label);
        if (label === 'drag') button.title = 'Links connects nodes. Moves only positions them. Forms also edits containers on drop.';
        if (title === 'tools') button.setAttribute('aria-label', label === 'focus'
          ? 'Automatically focus Map and Filter inputs' : 'Keep Node open after changes');
        if (outcome) {
          const value = button.appendChild(document.createElement('small'));
          refreshers.push(() => { value.textContent = outcome(); });
        }
        if (entryState) {
          const value = button.appendChild(document.createElement('small'));
          refreshers.push(() => {
            const now = entryState();
            value.textContent = now;
            if (title === 'tools' && label === 'focus') button.setAttribute('aria-pressed', String(now === 'auto'));
            if (now === 'on' || now === 'off') button.setAttribute('aria-pressed', String(now === 'on'));
          });
        }
        // A press acts and the panel closes. What changed is said beside the
        // handle, and at the panel's foot for when it opens again.
        button.onclick = () => {
          // The value that answers: the button's own (box on, decay 0.3),
          // else its card's (charge, size).
          const read = entryState ?? state;
          const before = read?.() ?? '';
          void handler();
          refresh();
          const after = read?.() ?? '';
          const act = withVerb(title, label);
          said.textContent = before !== after && (before || after) ? `${act} ${before} → ${after}` : act;
          recordEffect('reflex', said.textContent);
          setLastTool('reflex');
          if (title !== 'tools' && document.body.dataset.mode === 'reflex') {
            setDocumentMode(null);
            document.querySelector<HTMLButtonElement>('#mode-selector--reflex')?.focus({ preventScroll: true });
          }
          sayNearHandle(said.textContent);
        };
        button.dataset.actionindex = getActionIndexForNumber(i);
        i += 1;
      });
    }
  });
  // Last in the DOM, so column-reverse puts it at the top: this tool tunes the field, not a selection.
  const focus = reflexContainer.appendChild(document.createElement('p'));
  focus.className = 'reflex-focus';
  focus.dataset.role = 'reflex-focus';
  focus.textContent = '!reflex @field';
  refresh();
}

export function onReflexModeStart(): void {
  // The values may have changed since the panel was built or last open.
  refreshReflexes();
  const buttons = getReflexButtons();
  buttons[0]?.focus();

  const buttonsByX = buildButtonGroups(buttons, 'x');
  const buttonsByY = buildButtonGroups(buttons, 'y');

  assignSpwashiCallbacks({
    arrowLeft: () => {
      focusGroupedReflexButton(buttonsByY, 'y', -1);
    },
    arrowRight: () => {
      focusGroupedReflexButton(buttonsByY, 'y', 1);
    },
    arrowUp: () => {
      focusGroupedReflexButton(buttonsByX, 'x', 1);
    },
    arrowDown: () => {
      focusGroupedReflexButton(buttonsByX, 'x', -1);
    },
  });
}

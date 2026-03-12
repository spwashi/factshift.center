import {setDocumentMode}       from "../index";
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
const DEFAULT_NODE_COUNT = 13;
const DEFAULT_LINK_STRENGTH = 0.1;

type ReflexHandler = () => unknown;
type ReflexEntry = [label: string, handler: ReflexHandler];
type ReflexCard = {
  title: string
  reflexes: ReflexEntry[]
};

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

      async function run() {
        const nodes: FactshiftSimulationNode[] = [];
        for await (const i of loop(nodeTimeout, nodeCount)) {
          const node = boonConcept['@node'](i, nodeCount) as FactshiftSimulationNode;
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
    title: 'Adjust Radius',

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
          '*13',
          () => {
            forces.charge = (forces.charge ?? 0) * 10;
            reinitSpwashi();
          },
        ],
      ]
  };
  const loreReflexes: ReflexCard = {
    title: 'Lore',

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
    title: 'Forces',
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
                 replaceLinkCollection(pattern(getNodeCollection()));
                 reinitSpwashi();
               }
             ],
             [
               'speed decay',
               () => {
                 const options = [0.1, 0.2, 0.3, 0.4, 0.5];
                 const i = stepSpwashiSessionCounter();
                 forces.velocityDecay = options[i % options.length];
                 reinitSpwashi();
               },
             ],
             [
               'box',
               () => {
                 forces.boundingBox = !forces.boundingBox;
                 reinitSpwashi();
               },
             ],
           ]
  };
  const reflexes: ReflexCard[] = [
    loreReflexes,
    chargeSetReflexes,
    radiusReflexes,
    chargeTweakReflexes,
    forceReflexes,
  ];
  const reflexContainer = document.querySelector<HTMLElement>('#reflexes');
  if (!reflexContainer) {
    acknowledgeSpwashiLonging('wondering about reflex container');
    return;
  }

  let i = 0;
  reflexes.forEach(({title, reflexes}) => {
    const section = reflexContainer.appendChild(document.createElement('section'));
    section.classList.add('card');
    const header = section.appendChild(document.createElement('header'));
    header.classList.add('card-header');
    const card = section.appendChild(document.createElement('div'));
    card.classList.add('card-body');
    const buttonContainer = card.appendChild(document.createElement('div'));
    buttonContainer.classList.add('action-group');


    header.innerText = title;
    reflexes.forEach(reflex => {
      const button = buttonContainer.appendChild(document.createElement('button'));
      button.innerText = reflex[0];
      button.onclick = () => {
        void reflex[1]();
        setDocumentMode(null);
        document.querySelector<HTMLButtonElement>('#mode-selector--reflex')?.focus();
      };
      button.dataset.actionindex = getActionIndexForNumber(i);
      i += 1;
    });
  });
}

export function onReflexModeStart(): void {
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

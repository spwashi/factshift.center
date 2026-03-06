import {setDocumentMode}       from "../index";
import {
  appendLinks,
  forEachLinkCollection,
  replaceLinkCollection,
}                              from "../../simulation/edges/management/index.js";
import {linkBySpwParts}        from "../../simulation/edges/data/link-spw";
import {getNodeCollection}     from "../../simulation/nodes/management/collection.js";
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
  runSpwashiBoon,
  runSpwashiHonk,
} from "../../spwashi/actions";
import { getSpwashiNode, reinitSpwashi } from "../../spwashi/simulation-state";
import {
  getSpwashiForces,
  getSpwashiLinkParameters,
  getSpwashiNodeParameters,
} from "../../spwashi/parameters";
import { stepSpwashiSessionCounter } from "../../spwashi/session";
import { getSpwashiState } from "../../spwashi/state";

const dataindexPrefix = 'spwashi-action-';

export function getActionIndexForNumber(index) {
  return dataindexPrefix + (index);
}

export function getModifiedActionIndex(index, modifier = 1) {
  const number         = parseInt(`${index}`.replace(dataindexPrefix, ''));
  const modifiedNumber = number + modifier;
  const count          = document.querySelectorAll('[data-actionindex]').length;
  return getActionIndexForNumber(modifiedNumber >= 0 ? modifiedNumber % count : count - 1);
}


export function initializeReflexMode() {
  const spwashi = getSpwashiState();
  const forces = getSpwashiForces();
  const linkParameters = getSpwashiLinkParameters();
  const nodeParameters = getSpwashiNodeParameters();

  assignSpwashiActions({
    boon(nodeTimeout, nodeCount = nodeParameters.count) {
      async function* loop(timeout = 100, count = nodeParameters.count) {
        for (let i = 0; i < count; i++) {
          yield i;
          await new Promise(r => setTimeout(r, timeout));
        }
      }

      async function run() {
        let nodes = [];
        for await (const i of loop(nodeTimeout, nodeCount)) {
          const node = boonConcept['@node'](i, nodeCount);
          pushNode(node);
          reinitSpwashi();
          nodes.push(node);
        }
        return nodes;
      }

      return run();
    },
    bane(data) {
      async function* timeoutLoop(timeout, iterations) {
        let iterable = data || getAllNodes();
        for (let i = 100; i--; i > 0) {
          for (let node of iterable) {
            yield node;
            await new Promise(r => setTimeout(r, timeout));
          }
        }
      }

      async function run() {
        let nodes = [];
        for await (const node of timeoutLoop(10, 13)) {
          node.r = Math.min(node.r * Math.random(), 100);
          node.r = Math.max(node.r * Math.random(), 10);
        }
        return nodes;
      }

      return run();
    },
    bone() {
      const nodeBuckets = new Map();
      for (let node of getNodeCollection()) {
        const bucket = nodeBuckets.get(node.colorindex) || [];
        bucket.push(node);
        nodeBuckets.set(node.colorindex, bucket);
      }

      [...nodeBuckets.values()].forEach(arr => {
        let prev;
        let first;
        for (let node of arr) {
          first = first || node;
          let target = getSpwashiNode(prev?.id);
          let source = getSpwashiNode(node.id);
          const link = {
            source:     source,
            target:     target,
            colorindex: source.colorindex,
            strength:   linkParameters.strength * .3
          };
          source && appendLinks(link);
          prev = node;
        }
        appendLinks({
          source:   prev?.id,
          target:   first?.id,
          strength: linkParameters.strength * .3
        })
      });
      reinitSpwashi();
    },
    bonk(nodes) {
      (nodes || getNodeCollection()).forEach(n => {
        n.color = undefined
        return n.colorindex += 1;
      })
      reinitSpwashi();
    },
    honk() {
      forEachLinkCollection(link => {
        link.colorindex = link.colorindex ? link.colorindex + 1 : getDocumentDataIndex();
        return link.strength *= 1.5;
      })
      reinitSpwashi();
    }
  });

  const radiusReflexes      = {
    title: 'Adjust Radius',

    reflexes:
      [
        [
          '*=3.2',
          () => {
            forEachNode(n => n.r *= 3.2);
            reinitSpwashi()
          },],
        [
          '/=2.3',
          () => {
            forEachNode(n => n.r /= 2.3);
            reinitSpwashi()
          },
        ],
        [
          '=10',
          () => {
            forEachNode(n => n.r = 10);
            reinitSpwashi()
          },
        ],
      ]
  };
  const chargeSetReflexes   = {
    title: 'Set Charge',

    reflexes:
      [
        [
          '-100',
          () => {
            forces.charge = -100;
            reinitSpwashi();
          },
        ],
        [
          '0',
          () => {
            forces.charge = 0;
            reinitSpwashi();
          },
        ],
        [
          '100',
          () => {
            forces.charge = 100;
            reinitSpwashi();
          },
        ],
        [
          '-1k',
          () => {
            forces.charge = -1000;
            reinitSpwashi();
          },
        ],
        [
          '-10k',
          () => {
            forces.charge = -10000;
            reinitSpwashi();
          },
        ],
      ]
  };
  const chargeTweakReflexes = {
    title: 'Adjust Charge',

    reflexes:
      [
        [
          '-100',
          () => {
            forces.charge -= 100;
            reinitSpwashi();
          },
        ],
        [
          '-10',
          () => {
            forces.charge -= 10;
            reinitSpwashi();
          },
        ],
        [
          '*-1',
          () => {
            forces.charge *= -1;
            reinitSpwashi();
          },
        ],
        [
          '+10',
          () => {
            forces.charge += 10;
            reinitSpwashi();
          },
        ],
        [
          '*13',
          () => {
            forces.charge *= 10;
            reinitSpwashi();
          },
        ],
      ]
  };
  const loreReflexes        = {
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
      ]
  };
  const forceReflexes       = {
    title: 'Forces',
    reflexes:
           [
             [
               'link',
               () => {
                 const linkingPatterns = [linkToCenter, linkBySpwParts];
                 const i               = stepSpwashiSessionCounter();
                 const pattern         = linkingPatterns[i % linkingPatterns.length];
                 replaceLinkCollection(pattern(getNodeCollection()));
                 reinitSpwashi();
               }
             ],
             [
               'speed decay',
               () => {
                 const options                                  = ['0.1', '0.2', '0.3', '0.4', '0.5'];
                 const i                                        = stepSpwashiSessionCounter();
                 forces.velocityDecay                           = options[i % options.length];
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
  const reflexes            = [
    loreReflexes,
    chargeSetReflexes,
    radiusReflexes,
    chargeTweakReflexes,
    forceReflexes,
  ];
  const reflexContainer     = document.querySelector('#reflexes');
  if (!reflexContainer) {
    spwashi.callbacks.acknowledgeLonging('wondering about reflex container');
    return;
  }

  let i = 0;
  reflexes.forEach(({title, reflexes}) => {
    const section = reflexContainer.appendChild(document.createElement('section'));
    section.classList.add('card');
    const header = section.appendChild(document.createElement('header'));
    header.classList.add('card-header')
    const card = section.appendChild(document.createElement('div'));
    card.classList.add('card-body');
    const buttonContainer = card.appendChild(document.createElement('div'));
    buttonContainer.classList.add('button-container');


    header.innerText = title;
    reflexes.forEach(reflex => {
      const button               = buttonContainer.appendChild(document.createElement('button'));
      button.innerText           = reflex[0];
      button.onclick             = () => {
        reflex[1]();
        setDocumentMode(null);
        document.querySelector('#mode-selector--reflex').focus();
      }
      button.dataset.actionindex = getActionIndexForNumber(i++);
    })
  });
}

export function onReflexModeStart() {
  document.querySelector('#reflexes button').focus();

  // get position of all buttons, assuming they are all the same size
  const buttons    = document.querySelectorAll('#reflexes button');
  const buttonsByX = {};
  const buttonsByY = {};
  buttons.forEach(button => {
    const rect = button.getBoundingClientRect();
    const x    = Math.round(rect.x);
    const y    = Math.round(rect.y);
    if (!buttonsByX[x]) {
      buttonsByX[x] = [];
    }
    if (!buttonsByY[y]) {
      buttonsByY[y] = [];
    }
    buttonsByX[x].push(button);
    buttonsByY[y].push(button);
  });


  spwashi.callbacks.arrowLeft  = () => {
    const activeElement = document.activeElement;
    const currentPos    = Math.round(activeElement.getBoundingClientRect().y);
    const group         = buttonsByY[currentPos];
    const index         = group.indexOf(activeElement);
    const prev          = group[index - 1] || group[group.length - 1];
    prev && prev.focus();
  };
  spwashi.callbacks.arrowRight = () => {
    const activeElement = document.activeElement;
    const currentPos    = Math.round(activeElement.getBoundingClientRect().y);
    const group         = buttonsByY[currentPos];
    const index         = group.indexOf(activeElement);
    const next          = group[index + 1] || group[0];
    next && next.focus();
  };
  spwashi.callbacks.arrowUp    = () => {
    const activeElement = document.activeElement;
    const currentPos    = Math.round(activeElement.getBoundingClientRect().x);
    const group         = buttonsByX[currentPos];
    const index         = group.indexOf(activeElement);
    const next          = group[index + 1] || group[0];
    next && next.focus();
  };
  spwashi.callbacks.arrowDown  = () => {
    const activeElement = document.activeElement;
    const currentPos    = Math.round(activeElement.getBoundingClientRect().x);
    const group         = buttonsByX[currentPos];
    const index         = group.indexOf(activeElement);
    const prev          = group[index - 1] || group[group.length - 1];
    prev && prev.focus();
  };
}

import { ensureSpwashiInterface } from "../../spwashi/interface";
import { FORCE_DEFAULTS } from "../../../ts/simulation/force-config";

export function initParameters(): void {
  const spwashi = ensureSpwashiInterface();

  spwashi.parameters                        ??= {nodes: {}, links: {}, forces: {}};
  spwashi.values                            ??= {};
  spwashi.values.fy                         = [];
  spwashi.values.r                          = [];
  spwashi.values.text                       ??= {};
  spwashi.values.text.fontSize              ??= [];
  spwashi.superpower                        ??= {name: 'hyperlink', intent: 1};
  spwashi.parameters.links                  ??= {};
  spwashi.parameters.forces                 ??= {};
  spwashi.parameters.debug                  = false;
  spwashi.parameters.initialStory           ??= undefined;
  spwashi.parameters.perspective            ??= undefined;
  spwashi.parameters.dataIndex              ??= null;
  spwashi.parameters.width                  ??= window.innerWidth * .9;
  spwashi.parameters.height                 ??= window.innerHeight * .9;
  spwashi.parameters.startPos               ??= {};
  spwashi.parameters.startPos.x             ??= spwashi.parameters.width / 2;
  spwashi.parameters.startPos.y             ??= spwashi.parameters.height / 2;
  spwashi.parameters.links.strength         ??= .1;
  spwashi.parameters.nodes                  ??= {};
  spwashi.parameters.nodes.count            ??= 13;
  spwashi.parameters.nodes.radiusMultiplier ??= 20;
  spwashi.parameters.forces.alpha           ??= FORCE_DEFAULTS.alpha;
  spwashi.parameters.forces.alphaTarget     ??= FORCE_DEFAULTS.alphaTarget;
  spwashi.parameters.forces.alphaDecay      ??= FORCE_DEFAULTS.alphaDecay;
  spwashi.parameters.forces.velocityDecay   ??= FORCE_DEFAULTS.velocityDecay;
  spwashi.parameters.forces.charge          ??= FORCE_DEFAULTS.charge;
  spwashi.parameters.forces.centerStrength  ??= FORCE_DEFAULTS.centerStrength;
  spwashi.parameters.forces.boundingBox     = typeof spwashi.parameters.forces.boundingBox !== 'undefined' ? spwashi.parameters.forces.boundingBox : true;
  spwashi.parameters.forces.centerPos       ??= {};
  spwashi.parameters.forces.centerPos.x     ??= spwashi.parameters.startPos.x;
  spwashi.parameters.forces.centerPos.y     ??= spwashi.parameters.startPos.y;
}

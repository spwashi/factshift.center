import { ensureSpwashiInterface } from "../../spwashi/interface";

export function initParameters() {
  const spwashi = ensureSpwashiInterface();

  spwashi.initialMode                       = spwashi.initialMode || null;
  spwashi.parameters                        = spwashi.parameters || {};
  spwashi.values                            = spwashi.values || {};
  spwashi.values.fy                         = [];
  spwashi.values.r                          = [];
  spwashi.values.text                       = spwashi.values.text || {}
  spwashi.values.text.fontSize              = spwashi.values.text.fontSize || [];
  spwashi.superpower                        = spwashi.superpower || {name: 'hyperlink', intent: 1};
  spwashi.parameters.links                  = spwashi.parameters.links || {};
  spwashi.parameters.forces                 = spwashi.parameters.forces || {};
  spwashi.parameters                        = spwashi.parameters || {};
  spwashi.parameters.debug                  = false;
  spwashi.parameters.initialStory           = spwashi.parameters.initialStory || undefined;
  spwashi.parameters.perspective            = spwashi.parameters.perspective || undefined;
  spwashi.parameters.dataIndex              = spwashi.parameters.dataIndex || null;
  spwashi.parameters.width                  = spwashi.parameters.width || window.innerWidth * .9;
  spwashi.parameters.height                 = spwashi.parameters.height || window.innerHeight * .9;
  spwashi.parameters.startPos               = spwashi.parameters.startPos || {};
  spwashi.parameters.startPos.x             = spwashi.parameters.startPos.x || spwashi.parameters.width / 2;
  spwashi.parameters.startPos.y             = spwashi.parameters.startPos.y || spwashi.parameters.height / 2;
  spwashi.parameters.links                  = spwashi.parameters.links || {};
  spwashi.parameters.links.strength         = spwashi.parameters.links.strength || .1;
  spwashi.parameters.nodes                  = spwashi.parameters.nodes || {};
  spwashi.parameters.nodes.count            = spwashi.parameters.nodes.count || 13;
  spwashi.parameters.nodes.radiusMultiplier = spwashi.parameters.nodes.radiusMultiplier || 30;
  spwashi.parameters.forces                 = spwashi.parameters.forces || {};
  spwashi.parameters.forces.alpha           = spwashi.parameters.forces.alpha || 1;
  spwashi.parameters.forces.alphaTarget     = spwashi.parameters.forces.alphaTarget || .3;
  spwashi.parameters.forces.alphaDecay      = spwashi.parameters.forces.alphaDecay || .03;
  spwashi.parameters.forces.velocityDecay   = spwashi.parameters.forces.velocityDecay || .91;
  spwashi.parameters.forces.charge          = spwashi.parameters.forces.charge || 10;
  spwashi.parameters.forces.centerStrength  = spwashi.parameters.forces.centerStrength || 1;
  spwashi.parameters.forces.boundingBox     = typeof spwashi.parameters.forces.boundingBox !== 'undefined' ? spwashi.parameters.forces.boundingBox : true;
  spwashi.parameters.forces.centerPos       = spwashi.parameters.forces.centerPos || {};
  spwashi.parameters.forces.centerPos.x     = spwashi.parameters.forces.centerPos.x || spwashi.parameters.startPos.x;
  spwashi.parameters.forces.centerPos.y     = spwashi.parameters.forces.centerPos.y || spwashi.parameters.startPos.y;
}

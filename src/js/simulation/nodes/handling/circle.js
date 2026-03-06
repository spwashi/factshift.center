import { drag } from "d3";

import { CLICKED_NODES } from "../../../modes/spw/commands/clicked";
import { removeNodeEdges } from "../../edges/data/set";
import { getAllNodes } from "../data/selectors/multiple";
import { sortNodes } from "../data/sort";
import { cacheNode } from "../data/store";
import { removeNodeFromCollection } from "../management/mutation";
import { logMainEvent } from "./log";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";

function handleSuperpowerAction(d, intent) {
  const spwashi = getSpwashiState();
  const superpower = getSpwashiSuperpower();
  switch (superpower.name) {
    case 'hyperlink': {
      const url = d.url || d.getUrl?.();
      d.url = url;
      if (url) logMainEvent('hyperlink: ' + url);
      break;
    }
    case 'prune': {
      removeNodeFromCollection(d);
      removeNodeEdges(d);
      spwashi.reinit();
      break;
    }
    case 'alert': {
      if (!d.md5) return;
      navigator.clipboard.writeText(d.md5).then(() => alert(d.md5));
      break;
    }
    case 'grow': {
      d.r += intent;
      break;
    }
    case 'shrink': {
      d.r -= intent;
      break;
    }
    case 'colorindex': {
      d.color = undefined;
      if (isNaN(d.colorindex)) d.colorindex = 1;
      d.colorindex += intent;
      break;
    }
    case 'z': {
      d.z = d.z || 0;
      d.z += intent;
      sortNodes(getAllNodes());
      break;
    }
  }
}

export function handleCircleInteraction(e, d) {
  const superpower = getSpwashiSuperpower();
  CLICKED_NODES.push(d);
  logMainEvent('clicked: ' + d.id, JSON.stringify(d, null, 3));
  d.callbacks?.click?.(e, d);

  if (e.defaultPrevented) return;

  let intent = superpower.intent;

  if (e.key === 'x') {
    d.fx = isNaN(d.fx) ? d.x : d.fx;
    return;
  }
  if (e.key === 'y') {
    d.fy = isNaN(d.fy) ? d.y : d.fy;
    return;
  }
  if (e.shiftKey) {
    d.fx = d.fy = undefined;
    return;
  }
  if (e.key && e.key !== ' ') return;
  if (e.shiftKey) intent *= -1;

  handleSuperpowerAction(d, intent);
  cacheNode(d);
}

export function createCircleDragBehavior() {
  const spwashi = getSpwashiState();
  return drag()
      .on('start', (e, node) => {
        node.x = e.x;
        node.y = e.y;
        node.ondrag = node.callbacks.ondrag || (() => {});
      })
      .on('drag', (e, node) => {
        node.fx = e.x;
        node.fy = e.y;
        node.ondrag(e, node);
      })
      .on('end', (e, node) => {
        spwashi.tick();
        delete node.ondrag;
        cacheNode(node);
      });
}

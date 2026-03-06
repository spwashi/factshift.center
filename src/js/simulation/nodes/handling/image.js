import { drag } from "d3";

import { cacheNode } from "../data/store";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";

function onDrag(event, d) {
  d.image.offsetX += event.dx;
  d.image.offsetY += event.dy;
}

function onDragEnd(event, d) {
  cacheNode(d);
}

export function handleImageNodeClick(event, d) {
  if (event.defaultPrevented) return;
  const superpower = getSpwashiSuperpower();
  let intent = superpower.intent;
  if (event.shiftKey) {
    intent *= -1;
  }

  switch (superpower.name) {
    case 'grow':
      d.image.r = d.image.r || d.r;
      d.image.r += intent;
      break;
    case 'shrink':
      d.image.r = d.image.r || d.r;
      d.image.r -= intent;
      break;
    case 'colorindex':
      if (isNaN(d.colorindex)) d.colorindex = 1;
      d.colorindex += intent;
      break;
  }
  cacheNode(d);
}

export function handleImageNodeError(event, d) {
  d.image.href = null;
  d.image.r = 0;
}

export function createImageDragBehavior() {
  return drag()
      .on('start', () => {})
      .on('drag', onDrag)
      .on('end', onDragEnd);
}

import { drag } from "d3";

import { logMainEvent } from "./log";

function onTextDrag(event, d) {
  d.fx = event.x;
  d.fy = event.y;
}

function onTextDragStart(event, d) {
  d.text.fx = d.text.fx || 0;
  d.text.fy = d.text.fy || 0;
  logMainEvent('clicked: ' + d.id, JSON.stringify(d, null, 3));
}

export function createTextDragBehavior() {
  return drag()
      .on('start', onTextDragStart)
      .on('drag', onTextDrag)
      .on('end', () => {});
}

import {boonConcept, boonNode} from "../../../js/modes/spw/commands/boon";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

boonConcept['@node'] = (index: number, batchSize: number): FactshiftSimulationNode => {
  const currentDayIndex = (new Date()).getDay();
  return {
    ...boonNode(index, batchSize),

    text: {
      fontSize: 50,
      fy:       50,
      color:    'rgba(255, 255, 255, .2)'
    },

    color: index === currentDayIndex ? 'turquoise' : 'rgba(255, 255, 255, .1)',

    callbacks: {
      ondrag: (_e: unknown, node: FactshiftSimulationNode) => {
        const width  = window.spwashi.parameters.width ?? window.innerWidth;
        const height = window.spwashi.parameters.height ?? window.innerHeight;
        const r      = 255 * ((node.x ?? 0) / width);
        const y      = 255 * ((node.y ?? 0) / height);
        const b      = 255 * ((node.x ?? 0) / width);
        node.color   = `rgb(${r}, ${y}, ${b})`;
      }
    }
  };
}

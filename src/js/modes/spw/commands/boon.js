import {getDocumentDataIndex} from "../../dataindex/util";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";


export const boonConcept = {
  '@node': (index, batchSize) => boonNode(index, batchSize)
}


export function boonNode(i, nodeCount) {
  const sliceWidth = (getSpwashiParameters().width * .9) / nodeCount;

  return {
    name:        '#',
    kind:        '__boon',
    r:           13,
    color:       'turquoise',
    stroke:      '#ffffff',
    strokeWidth: 1,
    colorindex:  3,
  };
}

export function runBoonCommand() {
  getSpwashiState().boon()
}

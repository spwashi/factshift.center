import {generateNodes} from "../../../simulation/nodes/data/generate";
import {setSelection} from "../../../simulation/selection";
import {refreshKeystrokeStates} from "../../../ui/keystroke-states";

/**
 * A batch of new nodes arrives selected, so the selection's verbs (larger,
 * next color, pinned, linked in a row, …) set it up at once. A tap on the
 * canvas lets it go.
 */
export function moreNodes() {
  setSelection(generateNodes());
  refreshKeystrokeStates();
}

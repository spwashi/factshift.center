import {generateNodes, sownAt} from "../../../simulation/nodes/data/generate";
import { sayNearHandle } from "../../../ui/handle-said";
import { framedRegionId } from "../../../modes/spw/tree-place";
import { resetStageView } from "../../../simulation/camera";
import {setSelection} from "../../../simulation/selection";
import {refreshKeystrokeStates} from "../../../ui/keystroke-states";
import { giveWayTo } from "../../../ui/menu-give-way";

/**
 * A batch of new nodes arrives selected, so the selection's verbs (larger,
 * next color, pinned, linked in a row, …) set it up at once. A tap on the
 * canvas lets it go.
 */
export function moreNodes() {
  // A batch is placed on the open stage, so a camera framed on a body comes back out to show it.
  if (framedRegionId()) resetStageView();
  const nodes = generateNodes();
  setSelection(nodes);
  refreshKeystrokeStates();
  if (nodes.length) sayNearHandle(`placed ${nodes.length} · ${sownAt()}`);
  // The open menu steps aside if the batch landed under it (menu-give-way.ts).
  giveWayTo(nodes.map(node => String(node.id)));
}

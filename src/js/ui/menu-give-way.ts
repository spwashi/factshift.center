// The [...] menu steps aside when what a verb made lands under it. On a phone
// the open menu covers most of the stage, and the stage mark sows a batch at
// the stage's middle, so ↑ more filled the stage behind the menu: the hand
// asked for nodes and saw none arrive. When any new node's middle sits under
// the menu's list, the menu closes, the batch is seen arriving one by one,
// and the note beside the handle says where it was placed. Where the batch lands
// clear of the menu (most desktops), the menu stays open for the next press.
import { HOTKEY_OPTION } from "../util/toggle-interface-depth";
import { toggleHotkeyMenu } from "../init/hotkeys/handlers/toggle-hotkey-menu";

/** After the batch is drawn, close the open menu if it hides any of these nodes. Returns nothing; the close is the answer. */
export function giveWayTo(ids: string[]): void {
  if (!ids.length || document.body.dataset.interfaceDepth !== HOTKEY_OPTION) return;
  // The simulation draws a batch on its next tick, a frame or a few after the
  // verb, and places it a frame after that (its first frame is at the origin),
  // so the menu looks for a few frames once the batch is there.
  let frames = 0;
  let drawn = 0;
  const look = () => {
    if (document.body.dataset.interfaceDepth !== HOTKEY_OPTION) return;
    const panel = document.querySelector<HTMLElement>("#keystroke-options")?.getBoundingClientRect();
    if (!panel || !panel.width || !panel.height) return;
    const groups = ids.map(id => document.querySelector(`#simulation g.node-group[data-node-id="${CSS.escape(id)}"]`)).filter(Boolean) as Element[];
    const again = () => {
      if ((frames += 1) < GIVE_WAY_FRAMES && drawn < PLACED_FRAMES) requestAnimationFrame(look);
    };
    if (!groups.length) return again();
    drawn += 1;
    const hidden = groups.some(group => {
      // The middle, not the box: a node scales in from its middle, so its box is a point on the first frame.
      const box = group.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return x >= panel.left && x <= panel.right && y >= panel.top && y <= panel.bottom;
    });
    if (hidden) toggleHotkeyMenu();
    else again();
  };
  requestAnimationFrame(look);
}

/** How long to wait for a batch to be drawn before letting the menu be: about half a second. */
const GIVE_WAY_FRAMES = 30;
/** How many frames to look once the batch is drawn: it is placed by its second. */
const PLACED_FRAMES = 4;

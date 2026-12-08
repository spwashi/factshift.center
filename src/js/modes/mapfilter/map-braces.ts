import { ensureSpwashiInterface } from "../../spwashi/interface";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { setSelection } from "../../simulation/selection";
import { selectionMark } from "./selection-words";
import { withVerb } from "../../ui/phrase.mjs";
import { regionLandmark, sayNearHandle } from "../../ui/handle-said";
import { isHeldBody, membersOf } from "../spw/body-gestures";
import { bodyPathOf, depthOfPath, setStratum } from "../spw/brace-folds";
import { redrawHeldLine } from "../spw/held-line";

const drawnBodies = () => (ensureSpwashiInterface().regions ?? []).filter(isHeldBody);

export function initMapBraces(panel: HTMLElement): (() => void) | undefined {
  const details = panel.querySelector<HTMLDetailsElement>("[data-role=map-braces]");
  const select = details?.querySelector<HTMLSelectElement>("[data-role=map-brace]");
  const perimeter = details?.querySelector<HTMLButtonElement>("[data-action=map-perimeter]");
  const interior = details?.querySelector<HTMLButtonElement>("[data-action=map-interior]");
  if (!details || !select || !perimeter || !interior) return;

  const chosen = () => drawnBodies().find(region => region.id === select.value);
  let rendered = "";

  const refresh = () => {
    const options = drawnBodies().map(region => {
      const depth = depthOfPath(region.id);
      const name = region.fold?.word || "·";
      const short = name.length > 16 ? `${name.slice(0, 15)}…` : name;
      const nesting = depth ? `↳${depth > 1 ? depth : ""} ` : "";
      return [region.id, `${nesting}${short}{…}`] as const;
    });
    details.hidden = options.length === 0;
    const signature = JSON.stringify(options);
    if (rendered !== signature) {
      rendered = signature;
      const previous = select.value;
      select.replaceChildren(...options.map(([id, label]) => new Option(label, id)));
      if (options.some(([id]) => id === previous)) select.value = previous;
    }
    const region = chosen();
    perimeter.disabled = !region?.heldBy;
    interior.disabled = !region?.fold?.members?.length;
  };

  select.addEventListener("change", refresh);
  const take = (part: "perimeter" | "interior") => {
    let region = chosen();
    if (!region?.fold) return;
    const path = bodyPathOf(region.id);
    if (part === "interior" && region.fold.folded && path) {
      // Open the existing fold so the selection can reach its actual parts.
      setStratum(path, region.fold.word, 1);
      redrawHeldLine();
      region = chosen();
    }
    if (!region?.fold) return;
    const owner = region.heldBy;
    const nodes = part === "interior" ? membersOf(region)
      : getAllNodes().filter(node => node.id === owner);
    if (!nodes.length) return;
    setSelection(nodes);
    refresh();
    sayNearHandle(`${region.fold.word || "·"}{…} ${withVerb(selectionMark(nodes.length), part)}`, {
      at: regionLandmark(region.id),
      kind: "body",
    });
  };
  perimeter.addEventListener("click", () => take("perimeter"));
  interior.addEventListener("click", () => take("interior"));
  return refresh;
}

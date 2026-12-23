import { sayNearHandle } from "../../../ui/handle-said";
import { set } from "./circle";
import { pictureOf } from "../../../../ts/simulation/view/picture";
import type { Paper } from "../../../../ts/simulation/view/slip";
import type { NodeGroupSelection } from "./selection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

// A word's picture, on its slip (view/picture.ts). The slip under it takes the
// taps and the drags, so a picture is held as its word is.
export function makeImage(layer: NodeGroupSelection) {
  layer.append("image").attr("preserveAspectRatio", "xMidYMid slice").on("error", (_event, node) => {
    if (!node.image?.href) return;
    node.image = { ...node.image, href: null };
    sayNearHandle(`the picture on ${node.name} could not be drawn`);
  });
}

export function drawImage(layer: SVGGElement, node: FactshiftSimulationNode, paper: Paper): void {
  const image = layer.firstElementChild as SVGImageElement;
  const { print } = paper;
  const href = print && pictureOf(node)?.href;
  // An unchanged picture is not fetched and decoded again.
  if (image.getAttribute("href") !== (href ?? null)) set(image, "href", href);
  for (const [name, value] of [["x", print?.x], ["y", print?.y], ["width", print?.w], ["height", print?.h]] as const) set(image, name, value === undefined ? null : String(Math.round(value * 10) / 10));
}

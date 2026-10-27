// ↑ from the focal mark: a new node where the swipe let go, named in place.
// Enter or leaving the field keeps it; an empty name, or Escape, takes it back.
import { quickAddNode } from "./sketch";
import { svgPoint } from "./selection";
import { removeNodeFromCollection } from "./nodes/management/mutation";
import { getNodeCollection } from "./nodes/management/collection";
import { reinitSpwashi } from "../spwashi/simulation-state";

export function addEditableNode(clientX: number, clientY: number): void {
  const svg = document.querySelector<SVGSVGElement>("#simulation");
  if (!svg) return;
  const frame = svg.getBoundingClientRect();
  const x = Math.min(Math.max(clientX, frame.left + 24), frame.right - 24);
  const y = Math.min(Math.max(clientY, frame.top + 24), frame.bottom - 24);
  const at = svgPoint(svg, x, y);
  const node = quickAddNode(at.x, at.y);

  document.querySelector("#node-name-editor")?.remove();
  const input = document.body.appendChild(document.createElement("input"));
  input.id = "node-name-editor";
  input.type = "text";
  input.placeholder = "name";
  input.setAttribute("aria-label", "Name the new node");
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("enterkeyhint", "done");
  input.spellcheck = false;
  input.style.left = `${x}px`;
  input.style.top = `${y}px`;

  let settled = false;
  const settle = (keep: boolean) => {
    if (settled) return;
    settled = true;
    const name = input.value.trim();
    input.remove();
    // A reinit rebuilds the collection, so the node on the canvas is found by
    // its id, not by the object quickAddNode returned.
    const live = getNodeCollection().find(each => each.id === node.id);
    if (!live) return;
    if (keep && name) {
      live.name = name;
      live.identity = name;
    } else {
      removeNodeFromCollection(live);
    }
    reinitSpwashi();
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      settle(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      settle(false);
    }
    event.stopPropagation();
  });
  input.addEventListener("blur", () => settle(true));
  input.focus({ preventScroll: true });
}

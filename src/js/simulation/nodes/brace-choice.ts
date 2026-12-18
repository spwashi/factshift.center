import { editLine } from "../../modes/spw/line-slots";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { sayNearHandle } from "../../ui/handle-said";

const pairs = { mode: "[ ]", body: "{ }", scene: "( )", concept: "< >" };
type Pair = keyof typeof pairs;
type Origin = { role: string; parent: string[]; index: number };

/** A word adds a value. A part, scene or concept carries its own value. */
export function bracePreview(line: string, from: Origin, to: Pair, added = ""): string {
  return editLine(line, [...from.parent, ""], (target, slots, parts) => {
    if (target || (to !== "body" && slots[to])) return;
    let value = added.trim();
    if (from.role === "part") {
      if (to === "body" || !parts[from.index]) return;
      value = parts[from.index];
      parts[from.index] = "";
    } else if (from.role === "scene" || from.role === "concept") {
      value = slots[from.role];
      if (!value) return;
      slots[from.role] = "";
    } else if (from.role !== "word" || !value) return;
    if (to === "body") parts.push(value);
    else slots[to] = value;
  });
}

export function chooseBraces(id: string, from: Origin): void {
  const line = getHeldLine();
  const node = document.querySelector(`g.node-group[data-node-id="${CSS.escape(id)}"]`);
  if (!node) return;
  const box = node.getBoundingClientRect();
  const dialog = document.createElement("dialog");
  dialog.id = "brace-choice";
  dialog.setAttribute("aria-label", "Edit braces");
  const adding = from.role === "word";
  dialog.append(adding ? "Add to " : "Move ", node.getAttribute("data-node-name") || from.role);
  const field = document.createElement("input");
  if (adding) {
    field.placeholder = "Value to add";
    field.setAttribute("aria-label", field.placeholder);
    dialog.append(field);
  }
  const row = dialog.appendChild(document.createElement("div"));
  const preview = dialog.appendChild(document.createElement("output"));
  const actions = dialog.appendChild(document.createElement("div"));
  const cancel = actions.appendChild(document.createElement("button"));
  cancel.textContent = "Cancel";
  cancel.onclick = () => dialog.close();
  const apply = actions.appendChild(document.createElement("button"));
  apply.textContent = "Apply";
  let choice: Pair | undefined;
  let next = line;
  function update() {
    next = choice ? bracePreview(line, from, choice, field.value) : line;
    preview.textContent = next;
    apply.disabled = next === line;
    for (const button of row.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.value === choice));
    }
  }
  for (const pair of Object.keys(pairs) as Pair[]) {
    const button = row.appendChild(document.createElement("button"));
    button.value = pair;
    button.textContent = pairs[pair];
    button.setAttribute("aria-label", pair);
    button.title = pair;
    button.disabled = bracePreview(line, from, pair, "example") === line;
    if (!button.disabled) choice ??= pair;
    button.onclick = () => { choice = pair; update(); };
  }
  field.oninput = update;
  update();
  apply.onclick = () => {
    dialog.close();
    if (getHeldLine() !== line) return sayNearHandle("Line changed. Choose braces again.");
    if (next !== line) setHeldLine(next);
  };
  dialog.onkeydown = event => event.stopPropagation();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  const fit = () => {
    dialog.style.left = Math.max(8, Math.min(box.right + 12, innerWidth - dialog.offsetWidth - 8)) + "px";
    dialog.style.top = Math.max(8, Math.min(box.top, innerHeight - dialog.offsetHeight - 8)) + "px";
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(dialog);
  dialog.addEventListener("close", () => observer.disconnect(), { once: true });
}

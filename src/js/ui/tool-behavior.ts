// Opening a tool and choosing to type in it are separate actions.
const key = "factshift.tool-focus";
let auto = false;
try {
  auto = localStorage.getItem(key) === "auto";
} catch {
  // Private browsing can deny storage.
}

export const toolFocus = () => auto ? "auto" : "manual";

export function toggleToolFocus(): void {
  auto = !auto;
  try {
    localStorage.setItem(key, toolFocus());
  } catch {
    // Keep the choice for this visit.
  }
}

export function openToolField(field: HTMLElement | null): void {
  if (!field) return;
  if (auto) {
    field.focus();
    return;
  }
  // Tab enters the tool without first walking the canvas.
  const panel = field.closest<HTMLElement>("[data-mode-panel]");
  if (panel) {
    panel.tabIndex = -1;
    panel.focus({ preventScroll: true });
  }
}

const stayKey = "factshift.node-stay";
let stay = true;
try {
  stay = localStorage.getItem(stayKey) !== "off";
} catch {
  // Use the default in private browsing.
}

export const nodeStay = () => stay ? "on" : "off";

export function toggleNodeStay(): void {
  stay = !stay;
  try {
    localStorage.setItem(stayKey, nodeStay());
  } catch {
    // Keep the choice for this visit.
  }
}

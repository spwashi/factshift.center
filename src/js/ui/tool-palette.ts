import { assignSpwashiState } from "../spwashi/interface";
import { getSpwashiSuperpower } from "../spwashi/parameters";

const TOOLS = ['hyperlink', 'grow', 'shrink', 'prune', 'colorindex', 'z', 'spin'] as const;
const TOOL_COPY: Record<string, { label: string; action: string }> = {
  hyperlink: { label: 'link', action: "Open this node's link" },
  grow: { label: 'grow', action: 'Grow this node' },
  shrink: { label: 'shrink', action: 'Shrink this node' },
  prune: { label: 'remove', action: 'Remove this node' },
  colorindex: { label: 'color', action: "Step this node's color" },
  z: { label: 'raise', action: 'Raise this node' },
  spin: { label: 'spin', action: 'Spin this node' },
};

/** A tool's word as the palette shows it; empty when no tool is in hand. */
export function toolLabel(name: string): string {
  return name ? TOOL_COPY[name]?.label ?? name : '';
}

export function initToolPalette(): void {
  const container = document.getElementById('tool-palette');
  if (!container) return;

  container.textContent = '';

  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    const copy = TOOL_COPY[tool];
    btn.dataset.tool = tool;
    btn.textContent = copy?.label ?? tool;
    btn.setAttribute('aria-label', copy?.action ?? tool);
    btn.title = copy?.action ?? tool;
    // A tool is picked up and put down: tapping the one in hand puts it down.
    btn.addEventListener('click', () => {
      const next = getSpwashiSuperpower().name === tool ? '' : tool;
      assignSpwashiState({ superpower: { name: next, intent: 1 } });
      updateToolPalette(next);
    });
    container.appendChild(btn);
  }
  updateToolPalette(getSpwashiSuperpower().name);
}

export function updateToolPalette(name: string): void {
  const container = document.getElementById('tool-palette');
  if (!container) return;
  for (const btn of container.querySelectorAll<HTMLButtonElement>('button')) {
    const active = btn.dataset.tool === name;
    btn.toggleAttribute('data-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const indicator = document.getElementById('tool-indicator');
  if (indicator) {
    indicator.textContent = toolLabel(name);
    indicator.hidden = !name;
  }
}

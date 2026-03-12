import { assignSpwashiState } from "../spwashi/interface";
import { getSpwashiSuperpower } from "../spwashi/parameters";

const TOOLS = ['hyperlink', 'grow', 'shrink', 'prune', 'colorindex', 'z', 'spin'] as const;
const SHORT_LABELS: Record<string, string> = {
  hyperlink: 'link', grow: 'grow', shrink: 'shrk',
  prune: 'prn', colorindex: 'clr', z: 'z', spin: 'spin',
};

export function initToolPalette(): void {
  const container = document.getElementById('tool-palette');
  if (!container) return;

  container.textContent = '';

  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.dataset.tool = tool;
    btn.textContent = SHORT_LABELS[tool] ?? tool;
    btn.setAttribute('aria-label', tool);
    btn.addEventListener('click', () => {
      assignSpwashiState({ superpower: { name: tool, intent: 1 } });
      updateToolPalette(tool);
    });
    container.appendChild(btn);
  }
  updateToolPalette(getSpwashiSuperpower().name);
}

export function updateToolPalette(name: string): void {
  const container = document.getElementById('tool-palette');
  if (!container) return;
  for (const btn of container.querySelectorAll<HTMLButtonElement>('button')) {
    btn.toggleAttribute('data-active', btn.dataset.tool === name);
  }
}

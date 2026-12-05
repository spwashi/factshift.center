// What a tool has ready: the action → takes on the lens for the open tool,
// and on a tool's tile (in the tool menu, or the open tool's badge) for any
// tool, open or not.
//
//   Spw             fill an empty prompt (the selection as a line, else the
//                   held line, else a skeleton to type into), or run the
//                   line in it
//   a marked submit press it (map, filter, query: data-submit)
//   repeatable tool press again its last repeatable control (a reflex, a
//                   swatch, a selection or arrangement), by any hand
//   none of these   open the tool, and the steps go in (tool-steps.ts)
// A guarded or non-repeatable control clears the previous shortcut: a later
// swipe opens the tool instead of repeating an unrelated or destructive press.
//
// A tool that is not open says what it did beside the handle, and the tool
// that is open stays open (a run sets the mode its line names, none for most).
// Reflex closes when one of its controls is chosen. A primed press taken
// while the panel is shut opens it afterward, so the receipt is in view.
import { setDocumentMode } from '../modes';
import { getHeldLine } from '../modes/spw/held-line';
import { selectionAsLine } from '../simulation/selection-line';
import { sayNearHandle } from './handle-said';
import { openToolAt, showTool } from './tool-steps';
import { recordActivation } from './activation-trail';
import { canRepeatToolControl } from './tool-prime-policy';

type Primed = { name: string; act: () => void; said?: string };

const lastPressed = new Map<string, HTMLElement>();
// Tools that open after a primed action taken while they were shut.
const OPENS_AFTER = new Set(['reflex']);

const repeatable = (mode: string, button: HTMLElement): boolean => canRepeatToolControl({
  mode,
  action: button.dataset.action,
  swatch: button.dataset.dataindex !== undefined,
  reflex: button.dataset.actionindex !== undefined,
  guarded: button.dataset.sure !== undefined || button.dataset.forget !== undefined,
});

/** Keep the control last pressed in each tool's panel. */
export function initPrimedActions(): void {
  document.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLElement>('[data-mode-panel] button');
    const mode = button?.closest<HTMLElement>('[data-mode-panel]')?.dataset.modePanel;
    if (button && mode) {
      if (repeatable(mode, button)) lastPressed.set(mode, button);
      else lastPressed.delete(mode);
      const id = button.id || button.dataset.dataindex || button.dataset.colorAct || button.textContent?.trim() || mode;
      const controlLabel = (button.getAttribute('aria-label') || button.textContent || id).trim().replace(/\s+/g, ' ').slice(0, 28);
      if (!button.dataset.dataindex) {
        recordActivation({
          kind: 'control',
          id: `${mode}:${id}`,
          family: mode,
          label: controlLabel,
          spw: `@${mode} · !${id}`,
        });
      }
    }
  }, true);
}

export const spwPrompt = () => document.querySelector<HTMLTextAreaElement>('#spw-parse-field');

/** A line's shape with nothing in it yet: the word is selected after a fill, so typing names it. */
export const SPW_SKELETON = 'word[lens]{part}';

/** What an empty Spw prompt fills with: the selection as a line, else the held line, else the skeleton. */
export function spwFill(): string {
  return selectionAsLine() || getHeldLine() || SPW_SKELETON;
}

/** A control's face: its first words, not the value under them (a reflex's outcome). */
// A control with no text (a color swatch) is named by its label.
const faceOf = (control: HTMLElement) =>
  (control.firstChild?.textContent || control.textContent || control.getAttribute('aria-label') || control.title || '').trim().slice(0, 20);

export function primedAction(mode: string): Primed {
  const panel = document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`);
  if (mode === 'spw') {
    const prompt = spwPrompt();
    const text = prompt?.value.trim() ?? '';
    const line = prompt && !text ? spwFill() : '';
    if (prompt && line) {
      return {
        name: 'fill',
        said: `fill: ${line.length > 40 ? `${line.slice(0, 39)}…` : line}`,
        act: () => {
          prompt.value = line;
          prompt.dispatchEvent(new Event('input', { bubbles: true }));
          if (line === SPW_SKELETON) {
            prompt.focus({ preventScroll: true });
            prompt.setSelectionRange(0, 'word'.length);
          }
        },
      };
    }
    const run = panel?.querySelector<HTMLButtonElement>('#parse-spw');
    if (text && run) return { name: 'run', act: () => run.click() };
  }
  const submit = panel?.querySelector<HTMLButtonElement>('[data-submit]');
  // A closed disclosure has not offered its contents for review yet.
  if (submit && !submit.disabled && !submit.closest('details:not([open])')) return { name: faceOf(submit), act: () => submit.click() };
  const last = lastPressed.get(mode);
  if (last?.isConnected && !(last as HTMLButtonElement).disabled && repeatable(mode, last) && !last.closest('details:not([open])')) {
    return { name: `${faceOf(last)} again`, act: () => last.click() };
  }
  const open = document.body.dataset.mode === mode;
  return { name: open ? `into ${mode}` : `open ${mode}`, act: () => openToolAt(mode) };
}

/** Take what a tool has primed; a tool that is not open says so beside the handle (its own note, if it has one, follows). */
export function performPrimed(mode: string): void {
  const primed = primedAction(mode);
  const opens = primed.name === `open ${mode}`;
  const open = document.body.dataset.mode || '';
  const holder = document.activeElement;
  const wasOpen = open === mode;
  if (open !== mode && !opens && !OPENS_AFTER.has(mode)) sayNearHandle(`${mode} · ${primed.said ?? primed.name}`);
  primed.act();
  if (OPENS_AFTER.has(mode) && !opens && !wasOpen) showTool(mode);
  else if (open && open !== mode && !document.body.dataset.mode) setDocumentMode(open, false);
  // A press may take focus (reflex's moves it to its tile); the lens or the
  // handle that held it keeps it.
  if (holder instanceof HTMLElement && holder !== document.activeElement && holder.matches('#tool-lens, #focal-square')) {
    holder.focus({ preventScroll: true });
  }
}

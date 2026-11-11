import { setDocumentMode } from "../modes";
import { getSpwashiEditor } from "../spwashi/editor-state";
import { framedBy, upHref } from "../modes/spw/frame-address";
import { attachGestures, gestureKinds, type GestureMap } from "./gestures";
import { registerGestureKinds } from "./gesture-found";
import { canStepLines, stepLines } from "./hash-gestures";
import { stepThread, threadPlace } from "../modes/spw/spw-talk";

const inThread = (): boolean => threadPlace().of >= 2;

/** ← → on the corner list step through held lines, as they do on the frame. */
function initExpressionSwipe(box: HTMLElement): void {
  if (box.dataset.gestures) return;
  box.dataset.gestures = "";
  const map: GestureMap = {
    surface: "expressions",
    swipe: {
      // One list: the thread's lines when there are any, as ↑ ↓ walk them; else the lines this browser kept.
      right: { name: () => (inThread() ? "line above" : canStepLines(-1) ? "earlier line" : ""), act: () => (inThread() ? void stepThread(-1) : stepLines(-1)) },
      left: { name: () => (inThread() ? "line below" : canStepLines(1) ? "later line" : ""), act: () => (inThread() ? void stepThread(1) : stepLines(1)) },
    },
  };
  attachGestures(box, map);
  registerGestureKinds(gestureKinds(map));
}

/** Open Spw mode with a line in the prompt, to run or rework. */
export function openInSpw(line: string): void {
  setDocumentMode("spw", false, true);
  setTimeout(() => {
    const editor = getSpwashiEditor();
    if (editor) {
      editor.value = line;
      editor.dispatchEvent(new Event("input"));
    }
    document.querySelector<HTMLElement>("#spw-print")?.focus({ preventScroll: true });
  }, 50);
}

/**
 * The expressions held on the canvas, listed in the corner opposite [...].
 * The box is hidden until a line is held, so the first view is factshift.com's.
 * Choosing an expression opens Spw mode with it in the editor, to rework. On
 * a page entered from a node (frame-page.ts), the parent line comes first,
 * marked ↑: choosing it goes back up, to the parent as it was last saved.
 */
export function showHeldExpressions(lines: string[]): void {
  const box = document.getElementById("held-expressions");
  const list = box?.querySelector("ol");
  if (!box || !list) return;
  initExpressionSwipe(box);
  const up = upHref();
  const parent = framedBy()?.parent.get("spw") ?? "";
  const upItem = up ? (() => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const code = document.createElement("code");
    link.href = up;
    link.dataset.up = "";
    link.title = parent;
    link.setAttribute("aria-label", parent);
    code.textContent = `↑ ${parent}`;
    link.append(code);
    item.append(link);
    return item;
  })() : null;
  list.replaceChildren(...(upItem ? [upItem] : []), ...lines.map((line) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const code = document.createElement("code");
    button.type = "button";
    button.title = line;
    button.setAttribute("aria-label", line);
    code.textContent = line;
    button.append(code);
    button.addEventListener("click", () => openInSpw(line));
    item.append(button);
    return item;
  }));
  box.hidden = lines.length === 0 && !upItem;
}

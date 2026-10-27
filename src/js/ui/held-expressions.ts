import { setDocumentMode } from "../modes";
import { getSpwashiEditor } from "../spwashi/editor-state";

/**
 * The expressions held on the canvas, listed in the corner opposite [...].
 * The box is hidden until a line is held, so the first view is factshift.com's.
 * Choosing an expression opens Spw mode with it in the editor, to rework.
 */
export function showHeldExpressions(lines: string[]): void {
  const box = document.getElementById("held-expressions");
  const list = box?.querySelector("ol");
  if (!box || !list) return;
  list.replaceChildren(...lines.map((line) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const code = document.createElement("code");
    button.type = "button";
    button.title = `Rework ${line}`;
    button.setAttribute("aria-label", `Rework ${line} in Spw mode`);
    code.textContent = line;
    button.append(code);
    button.addEventListener("click", () => {
      setDocumentMode("spw", false, true);
      setTimeout(() => {
        const editor = getSpwashiEditor();
        if (editor) {
          editor.value = line;
          editor.focus();
        }
      }, 50);
    });
    item.append(button);
    return item;
  }));
  box.hidden = lines.length === 0;
}

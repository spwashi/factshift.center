// What Run will do with what is in the prompt, said before it is pressed. A
// prompt line is a setting (charge=-100), a command (home), a superpower
// (!prune), a rule for how lines read (^node[part]{ %scale[2] }, physics-shaders.ts)
// or a line of Spw, read in that order (process-line.ts); a line with
// braces or a join is always Spw. Run holds the first line of Spw on the canvas
// and does the rest. The status says so while the prompt changes, and a run's
// own receipt replaces it.
import { patternsAndHandlers } from "./handlers/_";
import { commands } from "./commands/_";
import { endRunAsLines, holdNextRunAsLines } from "./process-line";
import type { SpwHandlerMap } from "./types";
import { isRuleLine } from "../../../ts/simulation/physics-shader";

const DELAY_MS = 150;

type Reading = { kind: "line" | "setting" | "command" | "superpower" | "rule"; says: string };

/** One prompt line, as process-line.ts will take it. */
export function interpretLine(line: string): Reading | null {
  const text = line.trim();
  if (!text) return null;
  for (const [name, { regex }] of Object.entries(patternsAndHandlers as SpwHandlerMap)) {
    const match = regex.exec(text);
    if (!match || !match[1]) continue;
    if (name === "superpower") return { kind: "superpower", says: `takes up the superpower ${match[1]}` };
    if (name === "url") return { kind: "setting", says: `a link to ${text}` };
    const values = match.slice(1).filter(Boolean).join(" ");
    return { kind: "setting", says: `sets ${name} to ${values}` };
  }
  if (Object.prototype.hasOwnProperty.call(commands, text)) return { kind: "command", says: `the command ${text}` };
  if (isRuleLine(text)) {
    const selector = text.match(/^\^node\[([^\]]*)\]/)?.[1]?.trim();
    return { kind: "rule", says: /^\^node(?:\[[^\]]*\])?\{\s*\}$/.test(text) ? "clears the rules" : `reads ${selector || "every node"} by a rule` };
  }
  return { kind: "line", says: "holds the line" };
}

/** The whole prompt: the first line of Spw it holds, and how many others it runs. */
export function interpretPrompt(value: string): string {
  const readings = value.split("\n").map(interpretLine).filter((each): each is Reading => Boolean(each));
  if (!readings.length) return "";
  if (readings.length === 1) return `run ${readings[0].says}`;
  const lines = readings.filter(each => each.kind === "line").length;
  const rules = readings.filter(each => each.kind === "rule").length;
  const others = readings.filter(each => each.kind !== "line" && each.kind !== "rule");
  const parts = [
    lines ? (lines > 1 ? `holds the first of ${lines} lines` : "holds the line") : "",
    rules ? `${rules === 1 ? "a rule" : `${rules} rules`} for how it reads` : "",
    others.length ? `${others.length === 1 ? others[0].says : `${others.length} commands and settings`}` : "",
  ].filter(Boolean);
  return `run ${parts.join(" · ")}`;
}

export function initSpwInterpret(): void {
  const field = document.querySelector<HTMLTextAreaElement | HTMLInputElement>("#spw-parse-field");
  const status = document.querySelector<HTMLOutputElement>("#spw-prompt-status");
  if (!field || !status || field.dataset.interpreted) return;
  field.dataset.interpreted = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  field.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      status.textContent = interpretPrompt(field.value);
      status.dataset.preview = "";
      // A word that names a command can still be held as a line, once.
      const reading = field.value.trim().includes("\n") ? null : interpretLine(field.value);
      if (reading && reading.kind !== "line") {
        const asLine = document.createElement("button");
        asLine.type = "button";
        asLine.className = "spw-as-line";
        asLine.textContent = "hold it as a line";
        asLine.addEventListener("click", () => {
          holdNextRunAsLines();
          try {
            document.querySelector<HTMLButtonElement>("#parse-spw")?.click();
          } finally {
            endRunAsLines();
          }
        });
        status.append(" · ", asLine);
      }
    }, DELAY_MS);
  });
  // A run's receipt is no preview, and a preview still waiting gives way to it.
  new MutationObserver(() => {
    if (status.textContent?.startsWith("run ")) return;
    clearTimeout(timer);
    delete status.dataset.preview;
  }).observe(status, { childList: true, characterData: true, subtree: true });
}

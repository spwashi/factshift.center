// The expression under consideration, laid out by its slots. The textarea keeps
// the source; this is the face until a person chooses to edit it.
// Styles: stylesheets/modes/spw/face-slots.scss. This string is a view.
import { readLine } from "./open-forms.ts";
import type { PairKey, SlotReading } from "../../vendor/spw-reader/reader.min.js";

const OPEN: Record<PairKey, string> = { mode: "[", body: "{", scene: "(", concept: "<" };
const CLOSE: Record<PairKey, string> = { mode: "]", body: "}", scene: ")", concept: ">" };

function bodyOf(text: string): { parts: string[]; sep: string } {
  const reading = readLine(`_{${text}}`);
  return { parts: reading.parts.map(part => part.text), sep: reading.separator || "." };
}

function formatBody(text: string, pad: string): string {
  const { parts, sep } = bodyOf(text);
  if (!parts.length) return `${pad}{ }`;
  const heavy = parts.some(part => /[[{(<]/.test(part)) || parts.join(" ").length > 42;
  if (!heavy) return `${pad}{ ${parts.join(` ${sep} `)} }`;
  const inner = parts.map(part => {
    const child = readLine(part);
    return child.whole ? formatReading(child, `${pad}  `) : `${pad}  ${part}`;
  });
  // Each part ends with its seam, as a list is written, so a long body takes a line a part, not two.
  const seam = sep === "~>" ? " ~>" : sep;
  return `${pad}{\n${inner.map((text, index) => (index < inner.length - 1 ? `${text}${seam}` : text)).join("\n")}\n${pad}}`;
}

function room(reading: SlotReading, key: PairKey, pad: string): string {
  const span = reading.slots[key];
  if (!span?.text) return "";
  if (key === "body") return formatBody(span.text, pad);
  return `${pad}${OPEN[key]} ${span.text} ${CLOSE[key]}`;
}

function formatReading(reading: SlotReading, pad: string): string {
  if (reading.compound) {
    const left = formatReading(reading.compound.left, pad);
    const right = formatReading(reading.compound.right, pad);
    const wide = left.includes("\n") || right.includes("\n");
    // A join broken over lines names its bond (@ perspective, ~ potential), so what relates the two is read, not only marked.
    return wide ? `${left}\n${pad}${reading.compound.mark} ${reading.compound.bond}\n${right}` : `${left} ${reading.compound.mark} ${right}`;
  }
  const charge = reading.charge.length ? `${reading.charge.join(".")} ` : "";
  const lead = reading.lead.map(key => room(reading, key, "")).filter(Boolean).join("");
  const head = `${pad}${charge}${lead}${reading.word.text}`;
  const rest: string[] = [];
  for (const key of reading.order) {
    if (key === "word") continue;
    if ((key === "scene" || key === "concept") && reading.lead.includes(key)) continue;
    const shown = room(reading, key, pad);
    if (shown) rest.push(shown);
  }
  if (reading.rest.trim()) rest.push(pad + reading.rest.trim());
  return [head, ...rest].join("\n");
}

/** Paint the formatted expression and close the textarea. */
export function showSpwPrint(): void {
  const field = document.querySelector<HTMLTextAreaElement>("#spw-parse-field");
  const print = document.querySelector<HTMLElement>("#spw-print");
  const text = field?.value ?? "";
  if (print) {
    const formatted = text.trim() ? formatSpw(text) : "";
    print.textContent = formatted;
    print.dataset.empty = formatted ? "false" : "true";
  }
  field?.closest<HTMLElement>(".spw-line")?.removeAttribute("data-editing");
}

/** One source string, each whole expression on its own slots. A line that does not read stays as written. */
export function formatSpw(text: string): string {
  return text.split("\n").map(line => {
    const trimmed = line.trim();
    if (!trimmed) return "";
    const reading = readLine(trimmed);
    return reading.whole ? formatReading(reading, "") : trimmed;
  }).filter(Boolean).join("\n\n");
}

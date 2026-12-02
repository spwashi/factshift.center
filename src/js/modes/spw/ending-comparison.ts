// Ask the shipped parser about adjacent spellings. These are speculative
// reads of the prompt; none enters the workbench session or the held line.
import { parse, type ParsedTerm } from "../../vendor/spw-reader/reader.min.js";

function describe(term: ParsedTerm): string {
  if (term.type === "Identifier") return `name ${term.token?.value}`;
  if (term.type === "Operation") {
    const label = term.operatorLabel?.value;
    return `operation ${term.operator?.value}${label ? " on " + label : ""}`;
  }
  return term.type;
}

function reading(source: string): string {
  const parsed = parse(source, { eventPolicy: "none" });
  const seq = parsed.ast?.expression;
  if (!parsed.success || !seq?.expressions) return "no complete parse";
  const parts: string[] = [];
  seq.expressions.forEach((expr, index) => {
    if (index) parts.push(seq.separators?.[index - 1]?.value ?? "·");
    parts.push(expr.terms?.map(describe).join(" + ") || expr.type);
  });
  if (seq.trailing) parts.push(`· trailing ${seq.trailing.type.toLowerCase()} ${seq.trailing.value}`);
  return parts.join(" ");
}

export function initEndingComparison(currentLine: () => string): () => void {
  const pane = document.querySelector<HTMLDetailsElement>("#spw-endings");
  if (!pane) return () => {};
  const tail = pane.querySelector("input")!;
  const list = pane.querySelector("dl")!;
  let previous: string | undefined;
  const update = (): void => {
    const line = currentLine();
    // Offer this small fork on a single name and its four possible endings.
    const word = /^([\p{L}_][\p{L}\p{N}_]*)[;,~]?$/u.exec(line)?.[1];
    pane.hidden = !word;
    if (!word || !pane.open) return;
    const key = JSON.stringify([word, tail.value]);
    if (previous === key) return;
    previous = key;
    const rows = ["", ";", ",", "~"].flatMap(mark => {
      const source = word + mark + tail.value;
      const name = document.createElement("dt");
      const value = document.createElement("dd");
      name.textContent = source;
      value.textContent = reading(source);
      return [name, value];
    });
    list.replaceChildren(...rows);
  };
  pane.addEventListener("toggle", update);
  tail.addEventListener("input", update);
  update();
  return update;
}

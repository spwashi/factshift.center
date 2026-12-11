// Compare, in the Spw window: the held line read against a kept line, as the
// operations that would turn the kept line into it (line-compare.ts), one row
// a slot. A row's ← takes the kept line's slot into the held line, so a
// comparison is also a way to edit: walk the thread's lines (↑ ↓, ‹ ›) past
// one reference and pull across what should be shared.
//
// Each kept line wears its perspective's color (spw-kept.ts), and the
// reference's side of every row wears it too, so two readings stay told
// apart. A row in focus (or under the pointer) lights an optical chain: the
// slot's span in the prompt, and the nodes and regions it reaches on the
// canvas, with the rest of the canvas dimmed; a row's ← lights what it would
// change before it changes it.
import { compareLines, sayCompare, SLOT_SIGN, type SlotChange, type SlotName } from "./line-compare";
import { clearKept, compareWith, forgetLine, keep, keptLines, keptOf, onKept, perspectiveOf, referenceLine, type Keeping } from "./spw-kept";
import { getHeldLine, onHeldLine, setHeldLine } from "./held-line";
import { editLine } from "./line-slots";
import { boundDatum } from "../../util/bound-datum";
import type { FactshiftRegion } from "../../../ts/types/global";

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
const short = (text: string, max = 28) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const MARKS = /^[~?!*.^#@&=%$]+/;
const PAIRED: Partial<Record<SlotName, [string, string]>> = { mode: ["[", "]"], body: ["{", "}"], scene: ["(", ")"], concept: ["<", ">"] };
const said = (slot: SlotName, text: string) => (PAIRED[slot] && text ? `${PAIRED[slot]![0]}${text}${PAIRED[slot]![1]}` : text);

/** The head of a line, as a chip says it: a binding's name, else its marked word. */
export function headOf(line: string): string {
  const head = /^\s*([~?!*.^#@&=%$]*[^\s[{(<=:]*)/.exec(line)?.[1] ?? "";
  // A head that is marks only (?["…"], #[episode]) is said with what follows it.
  return short(/^[~?!*.^#@&=%$]*$/.test(head) ? line.trim() : head, 22);
}

/**
 * What a compare or keep did to the kept lines, for its receipt: comparing
 * keeps the line, and past eight kept lines the oldest goes, so say both.
 */
export function keepingSaid(keeping: Keeping): string {
  const went = keeping.letGo.map(headOf).join(", ");
  return `${keeping.added ? " · now kept" : ""}${went ? ` · ${went} let go for room` : ""}`;
}

/** Lines with the same head are recognized by the first slot that distinguishes them. */
function keptLabel(line: string, lines: readonly string[]): string {
  const head = headOf(line);
  const peers = lines.filter(other => other !== line && headOf(other) === head);
  if (!peers.length) return head;
  const comparisons = peers.map(other => compareLines(other, line));
  const clue = comparisons[0].slots.find(change =>
    change.to && change.op !== "same" && change.slot !== "line" &&
    comparisons.every(compare => compare.slots.some(slot => slot.slot === change.slot && slot.op !== "same"))
  );
  return clue ? `${head} ${said(clue.slot, clue.to)}` : line;
}

/** The held line with one slot taken from the reference: the operation a row's ← makes. */
function taken(change: SlotChange, held: string): string {
  return editLine(held, [], (_target, slots) => {
    const mark = slots.word.match(MARKS)?.[0] ?? "";
    const bare = slots.word.slice(mark.length);
    if (change.slot === "mark") slots.word = `${change.from}${bare}`;
    else if (change.slot === "word") slots.word = `${mark}${change.from}`;
    else if (change.slot === "mode" || change.slot === "body" || change.slot === "scene" || change.slot === "concept") slots[change.slot] = change.from;
  });
}

const canTake = (change: SlotChange) => change.op !== "same" && change.slot !== "name" && change.slot !== "line";

// ── the optical chain: a slot lit in the prompt and on the canvas ──────────

/** What a slot reaches on the canvas: its nodes and its regions, by their anatomy ids. */
function reaches(slot: SlotName, id: string): boolean {
  switch (slot) {
    case "word": case "mark": case "mode": return id === "anatomy:word";
    case "name": return id === "anatomy:binding";
    case "scene": return /^anatomy:(scene|scene-region|expression)$/.test(id);
    case "concept": return /^anatomy:(concept|concept-region|reading)$/.test(id);
    case "body": return id === "anatomy:definition" || id.startsWith("anatomy:part");
    case "line": return id.startsWith("anatomy");
  }
}

export function lightSlot(slot: SlotName | null): void {
  const paint = document.querySelector<HTMLElement>("#spw-container .spw-paint");
  if (paint) {
    if (slot) paint.dataset.lit = slot;
    else delete paint.dataset.lit;
  }
  const svg = document.querySelector<SVGSVGElement>("#simulation");
  if (!svg) return;
  if (slot) svg.dataset.lit = slot;
  else delete svg.dataset.lit;
  for (const group of svg.querySelectorAll<SVGGElement>("g.node-group")) {
    group.classList.toggle("lit", Boolean(slot) && reaches(slot!, group.dataset.nodeId ?? ""));
  }
  for (const group of svg.querySelectorAll<SVGGElement>("g.region-group")) {
    group.classList.toggle("lit", Boolean(slot) && reaches(slot!, boundDatum<FactshiftRegion>(group)?.id ?? ""));
  }
}

// ── the section ────────────────────────────────────────────────────────────

function section(): HTMLElement | null {
  let element = document.querySelector<HTMLElement>("#spw-compare");
  if (element) return element;
  const container = document.querySelector("#spw-container");
  const field = container?.querySelector(".spw-field");
  if (!container || !field) return null;
  element = document.createElement("section");
  element.id = "spw-compare";
  element.setAttribute("aria-label", "Compare and keep lines");
  field.after(element);
  element.addEventListener("click", onClick);
  // A row in focus, or under a pointer, lights its slot's chain.
  const rowOf = (event: Event) => (event.target as Element | null)?.closest<HTMLElement>("li[data-slot]");
  element.addEventListener("pointerover", (event) => lightSlot((rowOf(event)?.dataset.slot as SlotName | undefined) ?? null));
  element.addEventListener("pointerleave", () => {
    if (!element?.contains(document.activeElement)) lightSlot(null);
  });
  element.addEventListener("focusin", (event) => lightSlot((rowOf(event)?.dataset.slot as SlotName | undefined) ?? null));
  element.addEventListener("focusout", (event) => {
    if (!element?.contains(event.relatedTarget as Node | null)) lightSlot(null);
  });
  return element;
}

function say(text: string): void {
  const status = document.querySelector<HTMLOutputElement>("#spw-prompt-status");
  if (status) status.textContent = text;
}

let changes: SlotChange[] = [];

function onClick(event: MouseEvent): void {
  const target = (event.target as Element | null)?.closest<HTMLElement>("button");
  if (!target) return;
  const held = getHeldLine();
  const reference = referenceLine();
  if (target.dataset.take !== undefined) {
    const change = changes[Number(target.dataset.take)];
    if (!change || !held) return;
    const next = taken(change, held);
    if (next === held) return;
    setHeldLine(next);
    say(`took ${SLOT_SIGN[change.slot]} from ${headOf(reference)}`);
    return;
  }
  if (target.dataset.compare === "swap" && reference && held) {
    // The reference is held, and the line that was held becomes the reference.
    const wasOpen = document.querySelector<HTMLDetailsElement>(".spw-compare-ends")?.open;
    const hadFocus = document.activeElement === target;
    const keeping = compareWith(held);
    setHeldLine(reference);
    const ends = document.querySelector<HTMLDetailsElement>(".spw-compare-ends");
    if (wasOpen && ends) ends.open = true;
    if (hadFocus) document.querySelector<HTMLButtonElement>('#spw-compare [data-compare="swap"]')?.focus({ preventScroll: true });
    say(`holding ${headOf(reference)} · compared with ${headOf(held)}${keepingSaid(keeping)}`);
    return;
  }
  if (target.dataset.compare === "off") {
    compareWith("");
    lightSlot(null);
    say(reference ? `not comparing · ${headOf(reference)} stays kept` : "not comparing");
    return;
  }
  if (target.dataset.ref !== undefined) {
    const kept = keptLines()[Number(target.dataset.ref)];
    if (!kept) return;
    compareWith(kept.line === reference ? "" : kept.line);
    say(kept.line === reference ? `not comparing · ${headOf(kept.line)} stays kept` : `compared with ${headOf(kept.line)}`);
    return;
  }
  if (target.dataset.forget !== undefined) {
    const kept = keptLines()[Number(target.dataset.forget)];
    if (kept) forgetLine(kept.line);
    return;
  }
  if (target.dataset.keep !== undefined && held) {
    // The first line kept is compared with at once: keep one, walk to another.
    const first = !referenceLine();
    const went = keepingSaid({ ...keep(held), added: false });
    if (first) compareWith(held);
    say(first ? `kept ${headOf(held)}${went} · edit it, or walk to another line, to compare` : `kept ${headOf(held)}${went}`);
    return;
  }
  if (target.dataset.keptClear !== undefined) {
    const count = keptLines().length;
    clearKept();
    lightSlot(null);
    say(`let ${count} kept line${count === 1 ? "" : "s"} go`);
  }
}

function renderPanel(held: string, reference: string): string {
  if (!reference || !held) return "";
  const kept = keptOf(reference);
  const color = kept ? perspectiveOf(kept.color) : "var(--spw-accent)";
  const compare = compareLines(reference, held);
  changes = compare.slots;
  const same = compare.slots.filter(change => change.op === "same");
  const rows = compare.slots.map((change, index) => {
    if (change.op === "same") return "";
    const body = change.slot === "body" && compare.parts;
    const detail = body
      ? `<span class="spw-op-parts">${compare.parts!.join[0] !== compare.parts!.join[1] ? `join ${escape(compare.parts!.join[0] || "·")} → ${escape(compare.parts!.join[1] || "·")} · ` : ""}${compare.parts!.kept.length} kept${compare.parts!.added.length ? ` · +${compare.parts!.added.length}` : ""}${compare.parts!.removed.length ? ` · −${compare.parts!.removed.length}` : ""}${compare.parts!.moved ? " · moved" : ""}</span>`
      : "";
    const take = canTake(change)
      ? `<button type="button" data-take="${index}" aria-label="take ${escape(SLOT_SIGN[change.slot])} from ${escape(headOf(reference))}: ${escape(short(taken(change, held), 120))}" title="Use the reference value · ${escape(taken(change, held))}">Use</button>`
      : "";
    const sign = change.op === "added" ? "+" : change.op === "removed" ? "−" : "→";
    return `<li data-slot="${change.slot}" data-op="${change.op}" tabindex="0"><span class="spw-op-slot">${escape(SLOT_SIGN[change.slot])}</span><span class="spw-op-from">${escape(short(said(change.slot, change.from) || "—", 40))}</span><span class="spw-op-sign" aria-label="${change.op}">${sign}</span><span class="spw-op-to">${escape(short(said(change.slot, change.to) || "—", 40))}</span>${take}${detail}</li>`;
  }).join("");
  return `<div class="spw-compare-panel" style="--perspective: ${color}">
    <header><details class="spw-compare-ends"><summary>Reference → Canvas</summary><dl><dt>Reference</dt><dd class="spw-persp">${escape(reference)}</dd><dt>Canvas</dt><dd class="spw-held">${escape(held)}</dd></dl></details><button type="button" data-compare="swap" title="Hold ${escape(headOf(reference))}, and compare it with ${escape(headOf(held))}" aria-label="Swap: hold the reference">⇄</button><button type="button" data-compare="off" title="Stop comparing" aria-label="Stop comparing">×</button></header>
    <p class="spw-compare-say">${escape(sayCompare(compare))}</p>
    ${rows ? `<ol class="spw-ops">${rows}</ol>` : ""}
    ${same.length ? `<p class="spw-same">same <span>${same.map(change => escape(short(said(change.slot, change.from), 24))).join(" ")}</span></p>` : ""}
  </div>`;
}

function renderKept(held: string, reference: string): string {
  const kept = keptLines();
  const lines = kept.map(each => each.line);
  const chips = kept.map((each, index) => `<span class="spw-kept-line" style="--perspective: ${perspectiveOf(each.color)}"><button type="button" data-ref="${index}" aria-pressed="${each.line === reference}" aria-label="Reference · ${escape(each.line)}" title="${escape(each.line)}">${each.line === reference ? '<span class="spw-ref-label">ref </span>' : ""}${escape(keptLabel(each.line, lines))}</button><button type="button" data-forget="${index}" aria-label="Forget ${escape(each.line)}" title="Let it go">×</button></span>`).join("");
  const keepable = Boolean(held) && !keptOf(held);
  return `<div class="spw-kept" role="group" aria-label="Kept lines"><span class="spw-kept-name">kept${kept.length ? ` · ${kept.length}` : ""}</span>${chips}${keepable ? `<button type="button" data-keep title="Keep the held line, to compare others with it">+ keep</button>` : ""}${kept.length ? `<button type="button" data-kept-clear title="Let every kept line go">clear</button>` : ""}</div>`;
}

export function renderCompare(): void {
  const element = section();
  if (!element) return;
  const held = getHeldLine();
  const reference = referenceLine();
  // A reference compared with itself says nothing: the panel waits for another line.
  const panel = reference && reference !== held ? renderPanel(held, reference) : "";
  const focused = (document.activeElement as HTMLElement | null)?.closest?.("#spw-compare li[data-slot]")?.getAttribute("data-slot");
  const ends = element.querySelector<HTMLDetailsElement>(".spw-compare-ends");
  const wasOpen = ends?.open;
  const summaryFocused = ends?.querySelector("summary") === document.activeElement;
  const refButton = element.querySelector<HTMLButtonElement>("button[data-ref]:focus");
  const focusedRef = refButton?.getAttribute("aria-label");
  element.innerHTML = `${panel}${renderKept(held, reference)}`;
  const nextEnds = element.querySelector<HTMLDetailsElement>(".spw-compare-ends");
  if (wasOpen && nextEnds) nextEnds.open = true;
  if (summaryFocused) nextEnds?.querySelector("summary")?.focus({ preventScroll: true });
  if (focusedRef) {
    const buttons = [...element.querySelectorAll<HTMLButtonElement>("button[data-ref]")];
    buttons.find(button => button.getAttribute("aria-label") === focusedRef)?.focus({ preventScroll: true });
  }
  element.dataset.comparing = panel ? "true" : "false";
  element.dataset.waiting = reference && reference === held ? "true" : "false";
  // Keep the chain lit on the slot that was in focus, if it still differs.
  if (focused) element.querySelector<HTMLElement>(`li[data-slot="${focused}"]`)?.focus({ preventScroll: true });
  else lightSlot(null);
}

export function initSpwCompare(): void {
  if (document.querySelector("#spw-compare")) return;
  onKept(renderCompare);
  onHeldLine(() => renderCompare());
  renderCompare();
}

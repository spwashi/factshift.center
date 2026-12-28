import { framedRegionId, onFramedRegion } from "./tree-place";
import { FIELD_LENSES, FIELD_LENS_SAYS, type FieldLens } from "../../../ts/simulation/document-field";
import { FIELD_LENS_PROFILES } from "../../../ts/simulation/brace-physics-profile";

type Cell = { index: number; line: string; frame: string };
type Actions = {
  focus: (index: number) => void;
  read: (index: number) => void;
  fit: () => void;
  mode?: "field" | "whole";
  blend?: number;
  lens?: FieldLens;
  onToggleMode?: () => void;
  onBlend?: (blend: number) => void;
  onLens?: (lens: FieldLens) => void;
  getActiveIndex?: () => number;
};

export interface DocumentOutlineHandle {
  remove: () => void;
  sync: (activeIndex?: number) => void;
}

export function documentOutline(cells: Cell[], actions: Actions): DocumentOutlineHandle {
  const isField = actions.mode === "field";
  const bar = document.createElement("nav");
  bar.id = "document-nav";
  bar.className = isField ? "mode-field" : "mode-whole";
  bar.setAttribute("aria-label", "Document");

  const modeBtnHtml = actions.onToggleMode
    ? `<button class="doc-mode" title="${isField ? "Switch to literal multi-line sheet" : "Switch to interpretive d3 field"}">${isField ? "^sheet" : "~field"}</button>`
    : "";
  const dialHtml = isField && actions.onBlend
    ? `<label class="doc-dial" title="Slide between written file order (=order) and derived semantic field (~field)"><span>=order</span><input type="range" min="0" max="100" step="2" value="${Math.round((actions.blend ?? 0.72) * 100)}" aria-label="Order to Field tension"><span>~field</span></label>`
    : "";
  const lensHtml = isField && actions.onLens
    ? `<select class="doc-lens" aria-label="Interpretive physics lens" title="Switch which derived d3 force leads">${FIELD_LENSES.map(l => `<option value="${l}" title="${FIELD_LENS_SAYS[l]}"${l === (actions.lens ?? "topology") ? " selected" : ""}>${FIELD_LENS_PROFILES[l].label}</option>`).join("")}</select>`
    : "";

  bar.innerHTML = `<div class="doc-drawer" hidden>
      <div class="doc-row"><button class="doc-outline-btn" aria-haspopup="dialog">☰ outline</button>
        <button class="doc-prev" aria-label="Previous expression">‹</button><output class="doc-pos"></output>
        <button class="doc-next" aria-label="Next expression">›</button>${modeBtnHtml}<button class="doc-fit">.fit</button></div>${(dialHtml || lensHtml) ? `<div class="doc-row doc-physics">${dialHtml}${lensHtml}</div>` : ""}
    </div>
    <div class="doc-pill">
      <button class="doc-toggle" aria-expanded="false" title="Expand or collapse document controls"><span class="doc-pill-label"></span><span class="doc-caret" aria-hidden="true">▴</span></button>
      <button class="doc-read" hidden>&gt;read</button>
    </div>`;

  const drawer = bar.querySelector<HTMLElement>(".doc-drawer")!;
  const toggle = bar.querySelector<HTMLButtonElement>(".doc-toggle")!;
  const pillLabel = bar.querySelector<HTMLElement>(".doc-pill-label")!;
  const caret = bar.querySelector<HTMLElement>(".doc-caret")!;
  const open = bar.querySelector<HTMLButtonElement>(".doc-outline-btn")!;
  const prev = bar.querySelector<HTMLButtonElement>(".doc-prev")!;
  const next = bar.querySelector<HTMLButtonElement>(".doc-next")!;
  const read = bar.querySelector<HTMLButtonElement>(".doc-read")!;
  const fit = bar.querySelector<HTMLButtonElement>(".doc-fit")!;
  const modeBtn = bar.querySelector<HTMLButtonElement>(".doc-mode");
  const dial = bar.querySelector<HTMLInputElement>(".doc-dial input");
  const lensSelect = bar.querySelector<HTMLSelectElement>(".doc-lens");
  const position = bar.querySelector<HTMLOutputElement>(".doc-pos")!;

  const dialog = document.createElement("dialog");
  dialog.id = "document-outline";
  dialog.setAttribute("aria-label", "Document outline");
  dialog.innerHTML = `<header><strong>Document outline</strong><button aria-label="Close outline">×</button></header>
    <input type="search" placeholder="Find a frame or expression" aria-label="Find a frame or expression" autofocus>
    <output></output><section></section>`;
  const search = dialog.querySelector("input")!;
  const count = dialog.querySelector("output")!;
  const list = dialog.querySelector("section")!;
  document.body.append(bar, dialog);
  let at = -1;
  let expanded = false;

  function setExpanded(yes: boolean) {
    expanded = yes;
    drawer.hidden = !expanded;
    bar.toggleAttribute("data-expanded", expanded);
    toggle.setAttribute("aria-expanded", String(expanded));
    caret.textContent = expanded ? "▾" : "▴";
  }

  toggle.onclick = () => setExpanded(!expanded);

  const onOutside = (event: PointerEvent) => {
    if (expanded && !bar.contains(event.target as Node)) setExpanded(false);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape" && expanded && !dialog.open) {
      event.stopPropagation();
      setExpanded(false);
      toggle.focus();
    }
  };
  document.addEventListener("pointerdown", onOutside, { passive: true });
  window.addEventListener("keydown", onKey);

  function sync(explicitIndex?: number) {
    if (typeof explicitIndex === "number") {
      at = explicitIndex;
    } else if (actions.getActiveIndex) {
      at = actions.getActiveIndex();
    } else {
      const id = framedRegionId();
      at = Number(/^(?:world-cell:|world:L)(\d+)/.exec(id)?.[1] ?? -1);
    }
    const summary = at < 0 ? `${cells.length} lines` : `${at + 1} / ${cells.length}`;
    position.textContent = summary;
    const activeLens = (lensSelect?.value || "topology") as FieldLens;
    pillLabel.textContent = `${isField ? (FIELD_LENS_PROFILES[activeLens]?.label ?? `@${activeLens}`) : "^sheet"} · ${summary}`;
    prev.disabled = at <= 0;
    next.disabled = at >= cells.length - 1;
    read.hidden = at < 0;
    if (at >= 0 && cells[at]) read.title = cells[at].line;
  }
  const unsubscribe = onFramedRegion(() => sync());
  sync();
  prev.onclick = () => actions.focus(at <= 0 ? 0 : at - 1);
  next.onclick = () => actions.focus(at < 0 ? 0 : Math.min(cells.length - 1, at + 1));
  read.onclick = () => { if (at >= 0) actions.read(at); };
  fit.onclick = () => { actions.fit(); setExpanded(false); };
  if (modeBtn && actions.onToggleMode) modeBtn.onclick = actions.onToggleMode;
  if (dial && actions.onBlend) {
    dial.oninput = () => actions.onBlend!(Number(dial.value) / 100);
  }
  if (lensSelect && actions.onLens) {
    lensSelect.onchange = () => {
      const val = lensSelect.value as FieldLens;
      lensSelect.title = FIELD_LENS_SAYS[val] ?? "";
      actions.onLens!(val);
      sync();
    };
  }

  function results() {
    const query = search.value.trim().toLowerCase();
    const fragment = document.createDocumentFragment();
    let previous = "";
    let matches = 0;
    for (const { index, frame, line } of cells) {
      const hit = query ? line.toLowerCase().indexOf(query) : -1;
      if (query && hit < 0 && !frame.toLowerCase().includes(query)) continue;
      if (frame && previous !== frame) {
        const heading = document.createElement("h3");
        heading.textContent = "#>" + frame;
        fragment.append(heading);
      }
      previous = frame;
      matches++;
      const row = document.createElement("button");
      row.dataset.index = String(index);
      if (index === at) row.setAttribute("aria-current", "true");
      const number = document.createElement("span");
      number.textContent = String(index + 1);
      const code = document.createElement("code");
      row.title = line;
      if (hit < 0) code.textContent = line;
      else {
        const mark = document.createElement("mark");
        mark.textContent = line.slice(hit, hit + query.length);
        code.append(hit > 18 ? "…" : "", line.slice(Math.max(0, hit - 18), hit), mark, line.slice(hit + query.length));
      }
      row.append(number, code);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    list.scrollTop = 0;
    count.textContent = matches ? `${matches} of ${cells.length} expressions` : "No matches. Try a different word.";
  }

  open.onclick = () => {
    results();
    dialog.showModal();
    search.select();
    list.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
  };
  dialog.querySelector("button")!.onclick = () => dialog.close();
  search.oninput = results;
  dialog.onkeydown = event => {
    event.stopPropagation();
    if (event.key === "Enter" && event.target === search && !event.isComposing) list.querySelector("button")?.click();
  };
  list.onclick = event => {
    const row = (event.target as Element).closest("button");
    if (!row) return;
    dialog.close();
    setExpanded(false);
    actions.focus(Number(row.dataset.index));
  };
  return {
    sync,
    remove: () => {
      unsubscribe();
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onKey);
      dialog.close();
      dialog.remove();
      bar.remove();
    },
  };
}

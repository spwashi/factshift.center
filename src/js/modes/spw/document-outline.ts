import { framedRegionId, onFramedRegion } from "./tree-place";

type Cell = { index: number; line: string; frame: string };
type Actions = { focus: (index: number) => void; read: (index: number) => void; fit: () => void };

export function documentOutline(cells: Cell[], actions: Actions) {
  const bar = document.createElement("nav");
  bar.id = "document-nav";
  bar.setAttribute("aria-label", "Document");
  bar.innerHTML = `<button aria-haspopup="dialog">☰ Outline</button>
    <button aria-label="Previous expression">‹</button><output></output>
    <button aria-label="Next expression">›</button><button>Read</button><button>Fit</button>`;
  const [open, prev, next, read, fit] = bar.querySelectorAll("button");
  const position = bar.querySelector("output")!;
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

  function sync() {
    const id = framedRegionId();
    at = Number(/^(?:world-cell:|world:L)(\d+)/.exec(id)?.[1] ?? -1);
    position.textContent = at < 0 ? `${cells.length} lines` : `${at + 1} / ${cells.length}`;
    prev.disabled = at <= 0;
    next.disabled = at >= cells.length - 1;
    read.hidden = at < 0;
    if (at >= 0) read.title = cells[at].line;
  }
  const resize = () => {
    if (at >= 0) actions.focus(at);
    else if (!framedRegionId()) actions.fit();
  };
  const observer = new ResizeObserver(resize);
  const stage = document.querySelector("#simulation");
  if (stage) observer.observe(stage);
  const unsubscribe = onFramedRegion(sync);
  sync();
  prev.onclick = () => actions.focus(at - 1);
  next.onclick = () => actions.focus(at + 1);
  read.onclick = () => actions.read(at);
  fit.onclick = actions.fit;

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
    list.querySelector("[aria-current]")?.scrollIntoView({block: "center"});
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
    actions.focus(Number(row.dataset.index));
  };
  return () => {
    unsubscribe();
    observer.disconnect();
    dialog.close();
    dialog.remove();
    bar.remove();
  };
}

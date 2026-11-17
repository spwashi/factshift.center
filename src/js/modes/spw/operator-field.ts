// The line's joints under the text: a mark, the word, each room, a seam.
// One rule for every hand. A joint primes (the line it would make shows in
// the line's box, and the mark names the move), and the primed joint
// pressed again actualizes it. A swipe, or the arrows, steps through that
// joint's turns. A spread turns a room's walls. A pinch drops the room.
// A hold on a room you can enter primes going in, and the next press opens
// that slot as its own page. The window stays open after a line is kept.
import type { FactshiftSimulationNode } from "../../../ts/types/global";
import { enterNode } from "./frame-page";
import { getHeldLine, onHeldLine, setHeldLine } from "./held-line";
import { jointsOf, turnOf, withFrontMark, type Joint, type Turn } from "./line-joints";

export { withFrontMark };

const HOLD_MS = 320;
const SWIPE_PX = 36;

export function initSpwOperatorField(
  field: HTMLInputElement | HTMLTextAreaElement,
  actualize: (line: string, receipt: string) => void,
): void {
  const root = document.querySelector<HTMLElement>("[data-role=spw-operator-field]");
  const row = root?.querySelector<HTMLElement>("[data-role=spw-operator-keys]");
  const go = document.querySelector<HTMLButtonElement>("[data-action=spw-operator-actualize]");
  const said = go?.querySelector<HTMLElement>("[data-role=spw-operator-said]");
  const shown = go?.querySelector<HTMLElement>("[data-role=spw-operator-line]");
  const front = document.querySelector<HTMLButtonElement>("[data-action=spw-operator-open]");
  if (!root || !row || !go || !said || !shown || !front) return;

  if (!field.value.trim() && getHeldLine()) {
    field.value = getHeldLine();
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  onHeldLine((line, before) => {
    const text = field.value.trim();
    if (document.activeElement !== field && (!text || text === before.trim())) {
      field.value = line;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  const source = (): string => field.value.split("\n").map(each => each.trim()).find(Boolean) || getHeldLine();
  let joints: Joint[] = [];
  let keys: HTMLButtonElement[] = [];
  let primed: { id: string; index: number } | null = null;
  let next: Turn | null = null;

  const turnAt = (): Turn | null => {
    if (!primed) return null;
    const joint = joints.find(item => item.id === primed?.id);
    return joint?.turns[primed.index] ?? null;
  };

  const paint = (): void => {
    joints = jointsOf(source());
    const same = keys.length === joints.length && keys.every((key, index) => key.dataset.joint === joints[index].id);
    if (!same) {
      keys = joints.map(joint => {
        const key = document.createElement("button");
        key.type = "button";
        key.dataset.joint = joint.id;
        return key;
      });
      row.replaceChildren(...keys);
    }
    const active = primed ? joints.findIndex(joint => joint.id === primed?.id) : -1;
    keys.forEach((key, index) => {
      const joint = joints[index];
      const turn = index === active ? joint.turns[primed?.index ?? 0] : joint.turns[0];
      const name = turn?.line || turn?.says || joint.label;
      key.textContent = joint.label;
      key.title = name;
      key.setAttribute("aria-label", name);
      key.dataset.empty = String(joint.empty);
      key.setAttribute("aria-pressed", String(index === active));
      key.tabIndex = index === (active >= 0 ? active : 0) ? 0 : -1;
      key.disabled = joint.turns.length === 0;
    });
    next = turnAt();
    const marked = joints.find(joint => joint.id === "mark");
    front.textContent = next?.move === "mark" ? (marked?.label ?? "◌") : marked?.label ?? "◌";
    front.dataset.marked = String(Boolean(marked && !marked.empty));
    front.dataset.primed = String(Boolean(next));
    front.disabled = joints.length === 0;
    root.dataset.primed = String(Boolean(next));
    go.disabled = !next;
    if (next) {
      said.textContent = next.says;
      said.title = next.spoken ?? next.says;
      shown.textContent = next.kind === "enter" ? source() : next.line;
      go.setAttribute("aria-label", next.line || next.says);
    } else {
      said.textContent = "";
      said.removeAttribute("title");
      shown.textContent = "";
      go.removeAttribute("aria-label");
    }
  };

  const prime = (id: string | null, index = 0): void => {
    const joint = joints.find(item => item.id === id);
    if (!joint || !joint.turns.length) {
      primed = null;
    } else {
      const wrapped = ((index % joint.turns.length) + joint.turns.length) % joint.turns.length;
      primed = { id: joint.id, index: wrapped };
    }
    paint();
  };

  const primeMove = (id: string, move: Turn["move"]): void => {
    const joint = joints.find(item => item.id === id);
    if (!joint) return;
    const index = turnOf(joint, move);
    if (index >= 0) prime(id, index);
  };

  const fire = (): void => {
    const turn = next;
    if (!turn || !primed) return;
    const line = source();
    primed = null;
    if (turn.kind === "enter" && turn.segment) {
      if (getHeldLine() !== line) setHeldLine(line);
      enterNode({ id: `anatomy:${turn.segment}` } as FactshiftSimulationNode);
      return;
    }
    actualize(turn.line, turn.receipt);
    if (turn.line.includes("·")) {
      requestAnimationFrame(() => {
        const at = field.value.indexOf("·");
        if (at < 0) return;
        field.focus();
        field.setSelectionRange(at, at + 1);
      });
    }
    paint();
  };

  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let played = false;
  let pressed: string | null = null;
  let start: { x: number; y: number } | null = null;
  let swiped = false;
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchFrom = 0;
  let pinchId = "";

  const keyAt = (x: number, y: number): HTMLButtonElement | null => {
    const key = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>("button");
    return key && key.parentElement === row && !key.disabled ? key : null;
  };

  const play = (name: string | null): void => {
    const node = document.querySelector<SVGGElement>('g.node-group[data-node-kind="anatomy + word"]');
    if (!node) return;
    if (name) node.dataset.operatorPlay = name;
    else delete node.dataset.operatorPlay;
  };

  row.addEventListener("pointerdown", event => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const key = keyAt(event.clientX, event.clientY);
    if (!key?.dataset.joint) return;
    pressed = key.dataset.joint;
    start = { x: event.clientX, y: event.clientY };
    swiped = false;
    played = false;
    clearTimeout(holdTimer);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchFrom = Math.hypot(a.x - b.x, a.y - b.y);
      const middle = document.elementFromPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      pinchId = middle?.closest<HTMLButtonElement>("button")?.dataset.joint || primed?.id || "";
      return;
    }
    holdTimer = setTimeout(() => {
      played = true;
      const joint = joints.find(item => item.id === pressed);
      if (joint && turnOf(joint, "enter") >= 0) primeMove(joint.id, "enter");
      else if (joint) prime(joint.id, 0);
      play(turnAt()?.play ?? null);
    }, HOLD_MS);
  });

  row.addEventListener("pointermove", event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size !== 2 || !pinchFrom || !pinchId) return;
    const [a, b] = [...pointers.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (distance > pinchFrom * 1.35) {
      pinchFrom = 0;
      played = true;
      primeMove(pinchId, "walls");
    } else if (distance < pinchFrom * 0.65) {
      pinchFrom = 0;
      played = true;
      primeMove(pinchId, "drop");
    }
  });

  const lift = (event: PointerEvent): void => {
    pointers.delete(event.pointerId);
    clearTimeout(holdTimer);
    play(null);
    if (start && pressed && pointers.size === 0) {
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped = true;
        const joint = joints.find(item => item.id === pressed);
        const here = primed?.id === pressed ? primed.index : -1;
        prime(pressed, here < 0 ? (dx < 0 ? 0 : joint ? joint.turns.length - 1 : 0) : here + (dx < 0 ? 1 : -1));
      }
    }
    if (pointers.size < 2) pinchFrom = 0;
    pressed = null;
    start = null;
  };
  row.addEventListener("pointerup", lift);
  row.addEventListener("pointercancel", lift);

  row.addEventListener("click", event => {
    const key = (event.target as Element | null)?.closest<HTMLButtonElement>("button");
    if (!key || key.parentElement !== row || key.disabled) return;
    if (played || swiped) {
      played = false;
      swiped = false;
      return;
    }
    const id = key.dataset.joint ?? "";
    if (primed?.id === id) fire();
    else prime(id, 0);
  });

  row.addEventListener("keydown", event => {
    const key = (event.target as Element | null)?.closest<HTMLButtonElement>("button");
    if (!key?.dataset.joint) return;
    const id = key.dataset.joint;
    const index = joints.findIndex(joint => joint.id === id);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      if (primed?.id === id) fire();
      else prime(id, 0);
    } else if (step) {
      event.preventDefault();
      event.stopPropagation();
      const here = primed?.id === id ? primed.index : -1;
      prime(id, here < 0 ? (step > 0 ? 0 : -1) : here + step);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      const to = event.key === "Home" ? 0
        : event.key === "End" ? keys.length - 1
          : index + (event.key === "ArrowDown" ? 1 : -1);
      const nextKey = keys[(to + keys.length) % keys.length];
      if (!nextKey?.dataset.joint) return;
      nextKey.focus();
      prime(nextKey.dataset.joint, 0);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      event.stopPropagation();
      primeMove(id, "drop");
    } else if (event.key === "Escape" && primed) {
      event.preventDefault();
      event.stopPropagation();
      prime(null);
    }
  });

  go.addEventListener("click", fire);
  front.addEventListener("click", () => {
    const mark = keys.find(key => key.dataset.joint === "mark") ?? keys[0];
    mark?.focus();
    if (mark?.dataset.joint) prime(mark.dataset.joint, 0);
  });
  field.addEventListener("input", () => {
    primed = null;
    paint();
  });
  paint();
}

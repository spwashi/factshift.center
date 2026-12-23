// The cloth of a word, on its card, while the line lies on a quilt.
//
// It starts from one patch: pick a cloth, and that patch wears it. Then say who
// else: every word with its mark, every part, everything. Pointing at a step
// outlines the patches it would take. What has been said is a rule by then
// (^node[~]{ =cloth[violet] }), so the card shows it as one, and a press takes
// it in hand, to be changed there as a line.
//
// The step moves the rule: back in from "every ~" to the word, and the others
// wear again what they wore when the card opened.
import { CLOTH, CLOTHS, CLOTH_OF, HELD_SAYS, type Cloth } from "../../ts/simulation/view/cloth";
import { reachOf, ruleFor, ruleOf, sayTerm } from "../../ts/simulation/reach";
import { shadeOf } from "../../ts/simulation/physics-shader";
import { activeShader, physicsName, rulesNow, setRules } from "../modes/spw/physics-shaders";
import { closeRuntimeCard, sectionOnCard } from "../modes/spw/runtime-card";
import { setHeldLine } from "../modes/spw/held-line";
import { lay, patchOf, showAsked } from "../simulation/quilt";
import { getSpwashiState } from "../spwashi/state";
import type { FactshiftSimulationNode } from "../../ts/types/global";
import { buttonsIn, make, rove } from "./make";

const ACROSS = 6;

function clothFor(node: FactshiftSimulationNode): { element: HTMLElement; close: () => void } | null {
  const id = String(node.id);
  const rungs = patchOf(id) ? reachOf(node, (getSpwashiState().nodes ?? []).filter(each => patchOf(String(each.id)))) : [];
  if (!rungs.length) return null;
  /** The rules there were when the card opened. */
  const base = rulesNow();
  let step = 0;
  /** What was said here: a cloth, its own again, or nothing yet. */
  let said: Cloth | "own" | undefined;

  const swatches = make("div", { className: "cloth-swatches", label: `Cloth for ${rungs[0].says}` },
    ...CLOTHS.map((cloth, nth) => {
      const swatch = make("button", { data: { word: cloth }, label: cloth, title: `${cloth}: ${CLOTH[cloth].says}`, onclick: () => pick(cloth) });
      swatch.style.setProperty("--nth", String(nth));
      return swatch;
    }));
  const reach = make("div", { className: "cloth-reach", label: "Who wears it" },
    ...rungs.map(({ says, ids }, nth) => {
      const rung = make("button", { data: { word: String(nth) }, onclick: () => reachTo(nth) }, says);
      if (ids.length > 1) rung.append(" ", make("small", {}, String(ids.length)));
      return rung;
    }));
  const why = make("p", { className: "cloth-why" });
  for (const group of [swatches, reach]) group.setAttribute("role", "group");
  rove(swatches, ACROSS);
  rove(reach);

  const askedAt = (target: EventTarget | null) => rungs[Number((target as Element).closest<HTMLElement>("button")?.dataset.word)]?.ids ?? null;
  reach.addEventListener("pointerover", ({ target }) => showAsked(askedAt(target)));
  reach.addEventListener("pointerleave", () => showAsked(null));
  reach.addEventListener("focusin", ({ target }) => {
    if ((target as Element).matches(":focus-visible")) showAsked(askedAt(target));
  });
  reach.addEventListener("focusout", () => showAsked(null));

  /** Say it for those the step reaches, in place of what this word's nearer steps said. */
  function say(): void {
    const steps = rungs.slice(0, step + 1).map(rung => rung.selector);
    const put = (cloth: string | null) => setRules(sayTerm(base, "cloth", steps, cloth && ruleOf(rungs[step].selector, `=cloth[${cloth}]`)));
    put(said === "own" ? null : said ?? null);
    // Its own again, though a wider rule still dresses it: that takes saying.
    const shader = said === "own" ? activeShader() : null;
    if (shader && (shadeOf(shader, node).cloth ?? "own") !== "own") put("own");
    showAsked(null);
    lay();
    show();
  }

  function pick(cloth: Cloth): void {
    const now = patchOf(id)!;
    const isOff = now.isGiven && now.cloth === cloth;
    said = isOff || (step === 0 && cloth === CLOTH_OF[now.held]) ? "own" : cloth;
    say();
  }

  function reachTo(next: number): void {
    step = next;
    const now = patchOf(id)!;
    if (said === undefined && now.isGiven) said = now.cloth;
    if (said === undefined) show();
    else say();
  }

  /** Why it wears what it wears: the rule that says so, or what holds it. */
  function show(): void {
    const now = patchOf(id);
    if (!now) return;
    for (const [group, word] of [[swatches, now.cloth], [reach, String(step)]] as const) {
      for (const button of buttonsIn(group)) {
        const isOn = button.dataset.word === word;
        button.setAttribute("aria-pressed", String(isOn));
        button.tabIndex = isOn ? 0 : -1;
      }
    }
    const rule = ruleFor(rulesNow(), "cloth", node);
    if (rule) {
      const hold = make("button", { className: "cloth-rule", title: "Take this rule in hand, and change it as a line", onclick: () => {
        closeRuntimeCard();
        setHeldLine(rule);
      } }, rule);
      why.replaceChildren(hold);
    } else {
      why.replaceChildren(`${now.cloth}: ${now.isGiven ? `=physics[${physicsName()}] gives it` : HELD_SAYS[now.held]}`);
    }
  }

  show();
  return { element: make("section", { className: "card-cloth", label: "Cloth" }, swatches, reach, why), close: () => showAsked(null) };
}

export function initDress(): void {
  sectionOnCard(clothFor);
}

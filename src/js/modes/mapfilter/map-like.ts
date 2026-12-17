// "like this": the map tool finds the lines built like the one in hand. Each
// line on the canvas is read into its shape (shape.ts); a press selects every
// line of the same shape, lights the slots that answered (topography), and
// says what they share and how the nearest others differ. The selection is
// then what the cast reaches, so [mode]{warm ~> hot} lands on the lines alike.
// The shapes two or more lines share are offered as chips, each a way in when
// nothing is in hand.
import { readLine } from "../../vendor/spw-reader/reader.min.js";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, setSelection } from "../../simulation/selection";
import { onHeldLine } from "../spw/held-line";
import { allPlaces, castingHeld, placeOf, slotPlaces, type Place } from "./places";
import { differences, formDifference, shapeOf, sharedHolding, type Shape } from "./shape";
import { boundDatum } from "../../util/bound-datum";
import { clip } from "../../util/fit-text";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";

type Read = { place: Place; shape: Shape };
type Liked = { ids: Set<string>; seedId: string; kind: string };

const idOf = (node: FactshiftSimulationNode): string => String(node.id ?? "");
const shaped = (place: Place): Shape => shapeOf(readLine(place.line));
const MOST_CHIPS = 4;
const MOST_NAMES = 6;

/** A line's name in the words: its word with its mark, else its shape. */
function nameOf({ place, shape }: Read): string {
  const word = readLine(place.line).word.text;
  // A word that is only its mark (?[…]) is named by its line.
  const name = place.slot ? place.line : /[^~?!*.^#@&=%$]/.test(word) ? word : place.line.trim() || shape.kind;
  return clip(name, 16);
}

const isMapOpen = (): boolean => document.body.dataset.mode === "map";

export type MapLike = {
  /** The nodes "like this" holds, while the selection is still them. */
  likedNodes(): FactshiftSimulationNode[];
  refresh(): void;
};

export function initMapLike(panel: HTMLElement, onLiked: () => void): MapLike | null {
  const row = panel.querySelector<HTMLElement>("[data-role=map-like]");
  const button = panel.querySelector<HTMLButtonElement>("[data-action=map-like]");
  const said = panel.querySelector<HTMLOutputElement>("[data-role=map-like-said]");
  if (!row || !button || !said) return null;

  let liked: Liked | null = null;
  let chipsShown = "";

  /** The line in hand: the like's own seed while it holds, else the node tapped last. */
  const seedPlace = (): Place | null => {
    const selected = getSelectedNodes();
    const kept = liked && selected.find(node => idOf(node) === liked!.seedId);
    if (kept) return placeOf(kept);
    for (let at = selected.length - 1; at >= 0; at -= 1) {
      const place = placeOf(selected[at]);
      if (place) return place;
    }
    return null;
  };

  const forget = (): void => {
    liked = null;
    said.replaceChildren();
  };

  const say = (seed: Read, alike: Read[], rest: Read[]): void => {
    const others = alike.filter(each => each !== seed);
    const lines: Array<Array<string | HTMLElement>> = [];
    const code = (text: string): HTMLElement => Object.assign(document.createElement("code"), { textContent: text });
    lines.push(others.length
      ? [`* ${alike.length} share `, code(seed.shape.kind)]
      : [`* ${nameOf(seed)}: no other line shares `, code(seed.shape.kind)]);
    if (others.length) {
      // Each by name; one written otherwise says how (its parts, its nesting).
      const names = alike.slice(0, MOST_NAMES).map(each =>
        each.shape.form === seed.shape.form || each === seed ? nameOf(each) : `${nameOf(each)} (${formDifference(seed.shape, each.shape)})`);
      if (alike.length > MOST_NAMES) names.push(`and ${alike.length - MOST_NAMES} more`);
      lines.push([names.join(", ")]);
      const holding = sharedHolding(seed.shape, others.map(each => each.shape));
      const all = holding.filter(each => each.count === others.length).map(each => each.said);
      const some = holding.filter(each => each.count < others.length).map(each => `${each.said} in ${each.count + 1} of ${alike.length}`);
      if (all.length || some.length) lines.push([[all.length ? `all hold ${all.join(" ")}` : "", ...some].filter(Boolean).join(" · ")]);
    }
    // The nearest others: one to three differences, fewest first. A line that
    // holds the seed is its frame, not its peer, so it is not named here.
    const holds = (outer: Place, inner: Place): boolean =>
      Boolean(outer.path && inner.path && outer.path.length < inner.path.length && outer.path.every((step, at) => inner.path![at] === step));
    const near = rest
      .filter(each => !holds(each.place, seed.place))
      .map(each => ({ each, apart: differences(seed.shape, each.shape) }))
      .filter(({ apart }) => apart.length > 0 && apart.length <= 3)
      .sort((a, b) => a.apart.length - b.apart.length)
      .slice(0, 2);
    if (near.length) lines.push([`near: ${near.map(({ each, apart }) => `${nameOf(each)} (${apart.join(", ")})`).join("; ")}`]);
    said.replaceChildren(...lines.map(parts => {
      const line = document.createElement("span");
      line.append(...parts);
      return line;
    }));
  };

  /** Select every line shaped like the seed (or, with no seed, like the first of this kind). */
  const like = (seed: Place | null, kind = ""): void => {
    const pool = (seed?.slot ? slotPlaces() : allPlaces()).map(place => ({ place, shape: shaped(place) }));
    const start = seed
      ? pool.find(each => idOf(each.place.node) === idOf(seed.node)) ?? { place: seed, shape: shaped(seed) }
      : pool.find(each => each.shape.kind === kind);
    if (!start) return;
    const alike = pool.filter(each => each.shape.kind === start.shape.kind);
    if (!alike.includes(start)) alike.unshift(start);
    setSelection(alike.map(each => each.place.node));
    liked = { ids: new Set(alike.map(each => idOf(each.place.node))), seedId: idOf(start.place.node), kind: start.shape.kind };
    say(start, alike, pool.filter(each => !alike.includes(each)));
    onLiked();
    refresh();
  };

  /** The shapes two or more lines share, the fullest first. */
  const renderChips = (): void => {
    const counts = new Map<string, { count: number; rank: number }>();
    for (const place of allPlaces()) {
      const shape = shaped(place);
      const seen = counts.get(shape.kind);
      counts.set(shape.kind, { count: (seen?.count ?? 0) + 1, rank: shape.slots.length + shape.depth + (shape.mark ? 1 : 0) });
    }
    const shared = [...counts].filter(([, { count }]) => count > 1)
      .sort((a, b) => b[1].rank - a[1].rank || b[1].count - a[1].count)
      .slice(0, MOST_CHIPS);
    const shown = shared.map(([kind, { count }]) => `${kind}\u0000${count}`).join("\u0001");
    if (shown !== chipsShown) {
      chipsShown = shown;
      row.querySelectorAll("[data-kind]").forEach(chip => chip.remove());
      for (const [kind, { count }] of shared) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.dataset.kind = kind;
        chip.setAttribute("aria-label", `${count} share ${kind}`);
        const glyph = Object.assign(document.createElement("span"), { textContent: kind });
        const many = Object.assign(document.createElement("span"), { textContent: String(count), className: "count" });
        chip.append(glyph, many);
        row.append(chip);
      }
    }
    row.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach(chip => {
      chip.setAttribute("aria-pressed", String(liked?.kind === chip.dataset.kind));
    });
  };

  /** Light the slots of each line alike: its body, scene and concept regions; a scene or concept it shares with the seed, filled. */
  const paintTopography = (): void => {
    const lit = new Map<string, string>();
    if (liked && isMapOpen()) {
      const byId = new Map(getAllNodes().map(node => [idOf(node), node]));
      const seedNode = byId.get(liked.seedId);
      const seedPlaceNow = seedNode ? placeOf(seedNode) : null;
      const seed = seedPlaceNow ? shaped(seedPlaceNow) : null;
      for (const id of liked.ids) {
        if (!id.startsWith("anatomy:") || !id.endsWith(":word")) continue;
        const node = byId.get(id);
        const place = node ? placeOf(node) : null;
        if (!place) continue;
        const shape = shaped(place);
        const base = id.slice(0, -":word".length);
        if (shape.parts) lit.set(`${base}:definition`, "shape");
        for (const slot of ["scene", "concept"] as const) {
          if (!shape.slots.includes(slot)) continue;
          lit.set(`${base}:${slot}-region`, seed?.held[slot] && seed.held[slot] === shape.held[slot] ? "same" : "shape");
        }
      }
    }
    document.querySelectorAll<SVGGElement>("g.region-group").forEach(group => {
      const id = boundDatum<FactshiftRegion>(group)?.id;
      const value = id ? lit.get(id) : undefined;
      if (value) group.setAttribute("data-lit", value);
      else if (group.hasAttribute("data-lit")) group.removeAttribute("data-lit");
    });
  };

  const refresh = (): void => {
    if (!isMapOpen()) return;
    // A like holds while the selection is what it selected; a tap elsewhere lets it go.
    if (liked) {
      const held = getSelectedNodes().map(idOf);
      if (held.length !== liked.ids.size || held.some(id => !liked!.ids.has(id))) forget();
    }
    const seed = seedPlace();
    button.disabled = !seed;
    const name = seed ? nameOf({ place: seed, shape: shaped(seed) }) : "";
    button.textContent = seed ? `like ${name}` : "like this";
    button.title = seed ? `Select every line shaped like ${name}` : "Tap a line, then find the lines shaped like it";
    renderChips();
    // After the frame draws the regions a re-read line brought.
    requestAnimationFrame(() => requestAnimationFrame(paintTopography));
  };

  button.addEventListener("click", () => like(seedPlace()));
  row.addEventListener("click", (event) => {
    const chip = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-kind]");
    if (chip?.dataset.kind) like(null, chip.dataset.kind);
  });
  // A tap on the canvas changes what is in hand; the row follows it.
  document.addEventListener("click", () => {
    if (isMapOpen()) requestAnimationFrame(refresh);
  });
  // A line changed from elsewhere is read again; its places may hold other lines now.
  onHeldLine(() => {
    if (!castingHeld()) forget();
    if (isMapOpen()) requestAnimationFrame(refresh);
  });

  return {
    // The lines alike, and the scene and concept nodes they wear: the slots that answered.
    likedNodes: () => {
      if (!liked) return [];
      const ids = new Set(liked.ids);
      for (const id of liked.ids) {
        if (!id.startsWith("anatomy:") || !id.endsWith(":word")) continue;
        const base = id.slice(0, -":word".length);
        ids.add(`${base}:scene`);
        ids.add(`${base}:concept`);
      }
      return getAllNodes().filter(node => ids.has(idOf(node)));
    },
    refresh,
  };
}

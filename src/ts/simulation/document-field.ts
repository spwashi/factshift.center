// Pure derived-physics model for the interpretive Document Field ("field" map).
//
// Reads a `.spw` document's entries and derives live d3 force properties from
// the text's actual semantics instead of pinning every line inside a literal
// spreadsheet cell:
//   - Citation hubs & `#>` / `*` / `$` lines gain derived `mass > 2` (waking
//     `gravityWellForce`) and larger optical disc radii.
//   - Cross-line references (`@perspective`, `~#anchor`, implicit part-to-head
//     naming) and shared vocabulary become real `forceLink` springs.
//   - One continuous `blend` dial (`0` = Order, `1` = Field) smoothly relaxes
//     written reading order into derived semantic topology in place.
//   - Four interpretive lenses (`topology`, `altitude`, `cadence`, `resonance`)
//     shift which derived d3 force leads without mutating a byte of Spw.
import { readLineSlots, partsOf } from "../../js/modes/spw/line-slots";
import { captionOf, formOf } from "../../js/modes/spw/line-forms";
import { extractReferences } from "./references";
import { markColorIndex, wordColorIndex, type PaletteMode } from "./expression-palette";
import { BRACE_PAIR_PROFILES, FIELD_LENS_PROFILES, type FieldLensKey } from "./brace-physics-profile.ts";
import { EVEN_TUNE, SCENE_WORDS } from "./scene-tune.ts";
import type { MapEntry } from "../../js/modes/spw/map-stage";
import type { FactshiftSimulationLink, FactshiftSimulationNode } from "../types/global";

export type FieldLens = FieldLensKey;
export const FIELD_LENSES: readonly FieldLens[] = ["topology", "altitude", "cadence", "resonance"];
export const FIELD_LENS_SAYS: Readonly<Record<FieldLens, string>> = Object.freeze({
  topology: FIELD_LENS_PROFILES.topology.says,
  altitude: FIELD_LENS_PROFILES.altitude.says,
  cadence: FIELD_LENS_PROFILES.cadence.says,
  resonance: FIELD_LENS_PROFILES.resonance.says,
});

export type FieldLinkRole = "ref" | "names" | "resonance" | "cadence";

export interface FieldNodeMeta {
  index: number;
  id: string;
  line: string;
  frame: string;
  mode: string;
  leadMark: string;
  word: string;
  inDegree: number;
  outDegree: number;
  partCount: number;
  /** Written file-order seat (`blend = 0`). */
  orderSeat: { x: number; y: number };
  /** Vertical altitude band `[0..1]` (`0` = high sky, `1` = low ground). */
  altitudeBand: number;
  /** Normalized file progression `[0..1]` along the reading spine. */
  cadenceT: number;
  baseMass: number;
  baseRadius: number;
  baseCharge: number;
}

export interface FieldHullGroup {
  id: string;
  label: string;
  colorindex: number;
  nodeIds: string[];
}

export interface DocumentFieldGraph {
  nodes: FactshiftSimulationNode[];
  links: FactshiftSimulationLink[];
  meta: FieldNodeMeta[];
  hullGroups: FieldHullGroup[];
  stats: { hubs: number; ties: number; shared: number; orphans: number };
}

export interface FieldStage {
  width: number;
  height: number;
}

export interface FieldOptions {
  blend?: number;
  lens?: FieldLens;
  palette?: PaletteMode;
  scene?: string;
}

const bareWord = (word: string): string =>
  word.replace(/^[~?!*.^#@&=%$]+/, "").replace(/^"(.*)"$/, "$1").trim();

const clipHead = (text: string, max = 26): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

function headLabel(line: string): string {
  const form = formOf(line);
  if (form.kind === "binding") return clipHead(`${form.marks}${form.name} ${form.op}`);
  if (form.kind !== "line" && form.kind !== "header") {
    return clipHead(captionOf(line, form).split("\n")[0] || line);
  }
  const slots = readLineSlots(line);
  const head = `${slots.word}${slots.mode ? `[${slots.mode}]` : ""}`;
  return clipHead(head || line);
}

/** Map a line's leading operator / slots onto an altitude band: 0 = aloft, 0.5 = middle, 1 = ground. */
export function altitudeOf(leadMark: string, hasConcept: boolean, hasBody: boolean): number {
  if (leadMark === "^" || leadMark === "?") return 0.16;
  if (leadMark === "@" || leadMark === "~" || (hasConcept && !leadMark)) return 0.32;
  if (leadMark === "#>" || leadMark === "#!" || leadMark === "=") return 0.48;
  if (leadMark === "*" || leadMark === "&" || leadMark === "%" || leadMark === "!") return 0.62;
  if (leadMark === "." || leadMark === "$") return 0.84;
  return hasBody ? 0.54 : 0.44;
}

/** Deterministic unit jitter so identically-seated nodes never stack on exact pixels. */
function seedAngle(index: number): number {
  return ((index * 2.399963229728653) % (Math.PI * 2));
}

/** Build the initial derived d3 force graph for a document's entries. */
export function buildDocumentField(
  entries: readonly MapEntry[],
  stage: FieldStage,
  options: FieldOptions = {},
): DocumentFieldGraph {
  const blend = Math.max(0, Math.min(1, options.blend ?? 0.72));
  const lens: FieldLens = options.lens ?? "topology";
  const palette: PaletteMode = options.palette ?? "operator";
  const count = entries.length;
  const padX = Math.max(72, Math.min(130, stage.width * 0.1));
  const padY = Math.max(88, Math.min(132, stage.height * 0.14));
  const usableW = Math.max(260, stage.width - padX * 2);
  const usableH = Math.max(220, stage.height - padY * 2);
  const cols = Math.max(2, Math.min(5, Math.ceil(Math.sqrt(Math.max(1, count) * (usableW / Math.max(1, usableH))))));
  const rows = Math.max(1, Math.ceil(count / cols));

  // 1. Index line heads, frames, parts, and vocabulary.
  const heads = new Map<string, number>();
  const frames = new Map<string, number>();
  const parsed = entries.map((entry, index) => {
    const slots = readLineSlots(entry.line);
    const word = bareWord(slots.word).toLowerCase();
    if (word && !heads.has(word)) heads.set(word, index);
    const frameKey = bareWord(entry.frame).toLowerCase();
    if (frameKey && !frames.has(frameKey)) frames.set(frameKey, index);
    const leadMark = /^(?:#>|#!|#:|~#|[~?!*.^#@&=%$])/.exec(slots.word || entry.line.trim())?.[0] ?? "";
    const bodyParts = slots.body ? partsOf(slots.body).map(p => bareWord(p).toLowerCase()).filter(w => w.length >= 3) : [];
    const refs = extractReferences(entry.line);
    return { entry, index, slots, word, frameKey, leadMark, bodyParts, refs };
  });

  // 2. Derive cross-line links: explicit references, implicit part-to-head naming, shared vocabulary, and cadence spine.
  const links: FactshiftSimulationLink[] = [];
  const inDeg = new Array<number>(count).fill(0);
  const outDeg = new Array<number>(count).fill(0);
  const seenPair = new Set<string>();
  let ties = 0;
  let shared = 0;

  const addLink = (
    src: number,
    dst: number,
    role: FieldLinkRole,
    colorindex: number,
    baseDistance: number,
    baseStrength: number,
    extra: Partial<FactshiftSimulationLink> = {},
  ) => {
    if (src === dst) return;
    const key = role === "resonance" || role === "cadence"
      ? `${Math.min(src, dst)}-${Math.max(src, dst)}:${role}`
      : `${src}->${dst}:${role}`;
    if (seenPair.has(key)) return;
    seenPair.add(key);
    const kind = role === "ref" ? "field + refers"
      : role === "names" ? "field + names"
      : role === "resonance" ? "field + resonance"
      : "field + follows";
    links.push({
      source: `field:L${src}`,
      target: `field:L${dst}`,
      kind,
      colorindex,
      distance: baseDistance,
      strength: baseStrength,
      baseDistance,
      baseStrength,
      fieldRole: role,
      ...extra,
    } as FactshiftSimulationLink);
    if (role === "ref" || role === "names") {
      outDeg[src] += 1;
      inDeg[dst] += 1;
      ties += 1;
    } else if (role === "resonance") {
      shared += 1;
    }
  };

  for (const item of parsed) {
    // Explicit Spw references (`@target`, `~#anchor`, `part.>`)
    for (const ref of item.refs) {
      if (ref.kind === "path") continue;
      const lookup = ref.target.toLowerCase();
      const targetIndex = (ref.kind === "anchor" ? frames.get(lookup) : undefined)
        ?? heads.get(lookup)
        ?? frames.get(lookup)
        ?? (lookup.includes(".") ? heads.get(lookup.split(".").pop()!) : undefined);
      if (targetIndex === undefined || targetIndex === item.index) continue;
      const isTight = ref.kind === "anchor";
      addLink(
        item.index,
        targetIndex,
        "ref",
        ref.kind === "perspective" ? 7 : isTight ? 12 : 8,
        isTight ? 114 : ref.kind === "perspective" ? 148 : 160,
        isTight ? 0.42 : ref.kind === "perspective" ? 0.3 : 0.24,
        { refText: ref.raw, refKind: ref.kind },
      );
    }
    // Implicit part-to-head naming (`{verse; chorus}` naming another line's subject)
    for (const part of item.bodyParts) {
      const targetIndex = heads.get(part);
      if (targetIndex !== undefined && targetIndex !== item.index) {
        addLink(item.index, targetIndex, "names", 9, 134, 0.3);
      }
    }
    // Same-frame sequential cadence tether
    if (item.index > 0 && parsed[item.index - 1].entry.frame === item.entry.frame) {
      addLink(item.index - 1, item.index, "cadence", 6, 126, 0.08);
    }
  }

  // Shared vocabulary resonance across lines (words shared by 2..4 lines, avoiding stopwords/boilerplate)
  const wordOwners = new Map<string, number[]>();
  for (const item of parsed) {
    const bag = new Set<string>([...item.bodyParts, ...(item.word.length >= 3 ? [item.word] : [])]);
    for (const term of bag) {
      const list = wordOwners.get(term) ?? [];
      list.push(item.index);
      wordOwners.set(term, list);
    }
  }
  const maxShare = Math.max(2, Math.min(5, Math.floor(count * 0.45)));
  for (const [, owners] of wordOwners) {
    if (owners.length < 2 || owners.length > maxShare) continue;
    for (let i = 0; i < owners.length; i += 1) {
      for (let j = i + 1; j < owners.length; j += 1) {
        addLink(owners[i], owners[j], "resonance", 9, 178, 0.14);
      }
    }
  }

  // 3. Build derived nodes with mass, radius, charge, order seats, and altitude bands.
  const cx = stage.width / 2;
  const cy = stage.height / 2;
  const meta: FieldNodeMeta[] = [];
  const nodes: FactshiftSimulationNode[] = [];
  let hubs = 0;
  let orphans = 0;

  for (const item of parsed) {
    const { entry, index, slots, word, leadMark, bodyParts } = item;
    const inD = inDeg[index];
    const outD = outDeg[index];
    const degree = inD + outD;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const orderX = padX + (cols === 1 ? usableW / 2 : (col / (cols - 1)) * usableW);
    const orderY = padY + (rows === 1 ? usableH / 2 : (row / (rows - 1)) * usableH);
    const altitudeBand = altitudeOf(leadMark, Boolean(slots.concept), Boolean(slots.body));
    const cadenceT = count <= 1 ? 0.5 : index / (count - 1);

    const isHeavyRole = leadMark === "*" || leadMark === "$" || leadMark === "#>" || (entry.headers.length > 0 && inD > 0);
    const braceWeight = (slots.mode ? BRACE_PAIR_PROFILES["["].fieldWeight : 0)
      + (slots.body ? BRACE_PAIR_PROFILES["{"].fieldWeight : 0)
      + (slots.scene ? BRACE_PAIR_PROFILES["("].fieldWeight : 0)
      + (slots.concept ? BRACE_PAIR_PROFILES["<"].fieldWeight : 0);
    const baseMass = Number((1 + inD * 0.9 + (isHeavyRole ? 1.15 : 0) + braceWeight).toFixed(2));
    if (baseMass > 2) hubs += 1;
    if (degree === 0) orphans += 1;

    const baseRadius = Math.round(Math.min(42, Math.max(16, 17 + Math.sqrt(inD) * 7.5 + Math.min(bodyParts.length, 6) * 1.4 + (entry.headers.length ? 3 : 0) + braceWeight * 2.5)));
    const baseCharge = -(140 + baseRadius * 4.5 + (leadMark === "?" || leadMark === "!" ? 90 : 0));

    // Initial seed blends gently between order seat and orbital radius so settling feels calm, not explosive.
    const angle = seedAngle(index);
    const rimDist = degree === 0 ? Math.min(usableW, usableH) * 0.42 : Math.min(usableW, usableH) * (0.28 / (1 + inD * 0.45));
    const seedX = orderX * (1 - blend * 0.65) + (cx + Math.cos(angle) * rimDist) * (blend * 0.65);
    const seedY = orderY * (1 - blend * 0.65) + (cy + Math.sin(angle) * rimDist) * (blend * 0.65);

    const colorindex = palette === "operator" && leadMark
      ? (markColorIndex(leadMark[0] ?? "") ?? wordColorIndex(slots.word, slots.charge, palette, entry.line))
      : wordColorIndex(slots.word, slots.charge, palette, entry.line);

    const id = `field:L${index}`;
    const nodeMeta: FieldNodeMeta = {
      index,
      id,
      line: entry.line,
      frame: entry.frame,
      mode: slots.mode ?? "",
      leadMark,
      word,
      inDegree: inD,
      outDegree: outD,
      partCount: bodyParts.length,
      orderSeat: { x: orderX, y: orderY },
      altitudeBand,
      cadenceT,
      baseMass,
      baseRadius,
      baseCharge,
    };
    meta.push(nodeMeta);
    nodes.push({
      id,
      identity: id,
      name: headLabel(entry.line),
      kind: "map + field",
      mark: leadMark || undefined,
      r: baseRadius,
      collisionRadius: baseRadius + 16,
      mass: baseMass,
      charge: baseCharge,
      colorindex,
      x: seedX,
      y: seedY,
      anchor: { x: orderX, y: orderY, strength: 0.08 },
    } as FactshiftSimulationNode);
  }

  const hullGroups = applyFieldDial(nodes, links, meta, stage, { blend, lens, scene: options.scene });
  return { nodes, links, meta, hullGroups, stats: { hubs, ties, shared, orphans } };
}

/**
 * Re-tune anchor pull, vertical/horizontal stratification, mass, and link
 * tension in place for a `(blend, lens, scene)` setting. Returns active hull groups.
 */
export function applyFieldDial(
  nodes: readonly FactshiftSimulationNode[],
  links: readonly FactshiftSimulationLink[],
  meta: readonly FieldNodeMeta[],
  stage: FieldStage,
  { blend, lens, scene }: { blend: number; lens: FieldLens; scene?: string },
): FieldHullGroup[] {
  const b = Math.max(0, Math.min(1, blend));
  const tune = (scene && SCENE_WORDS[scene]?.tune) || EVEN_TUNE;
  const padX = Math.max(72, Math.min(130, stage.width * 0.1));
  const padY = Math.max(88, Math.min(132, stage.height * 0.14));
  const usableW = Math.max(260, stage.width - padX * 2);
  const usableH = Math.max(220, stage.height - padY * 2);
  const cx = stage.width / 2;
  const cy = stage.height / 2;

  const byId = new Map(nodes.map(n => [String(n.id), n]));

  for (const m of meta) {
    const node = byId.get(m.id);
    if (!node) continue;
    const isOrphan = m.inDegree + m.outDegree === 0;
    const angle = seedAngle(m.index);

    // At blend = 0 (Order), strong orderSeat pull; at blend = 1 (Field), lens physics lead.
    let targetX = m.orderSeat.x;
    let targetY = m.orderSeat.y;
    let strengthX = 0.28 * (1 - b) + 0.025 * b;
    let strengthY = 0.28 * (1 - b) + 0.025 * b;
    let massScale = 1;

    if (lens === "topology") {
      const rim = Math.min(usableW, usableH) * (isOrphan ? 0.44 : 0.16);
      targetX = m.orderSeat.x * (1 - b) + (cx + Math.cos(angle) * rim) * b;
      targetY = m.orderSeat.y * (1 - b) + (cy + Math.sin(angle) * rim) * b;
      strengthX = 0.28 * (1 - b) + (isOrphan ? 0.032 : 0.014) * b;
      strengthY = strengthX;
      massScale = 0.5 + 0.7 * b;
    } else if (lens === "altitude") {
      const altY = padY + m.altitudeBand * usableH;
      targetX = m.orderSeat.x;
      targetY = m.orderSeat.y * (1 - b) + altY * b;
      strengthX = 0.24 * (1 - b) + 0.012 * b;
      strengthY = 0.28 * (1 - b) + 0.22 * b;
      massScale = 0.75;
    } else if (lens === "cadence") {
      const spineX = padX + m.cadenceT * usableW;
      targetX = m.orderSeat.x * (1 - b) + spineX * b;
      targetY = m.orderSeat.y * (1 - b) + cy * b;
      strengthX = 0.28 * (1 - b) + 0.22 * b;
      strengthY = 0.26 * (1 - b) + 0.015 * b;
      massScale = 0.85;
    } else if (lens === "resonance") {
      targetX = m.orderSeat.x * (1 - b) + cx * b;
      targetY = m.orderSeat.y * (1 - b) + cy * b;
      strengthX = 0.26 * (1 - b) + 0.012 * b;
      strengthY = strengthX;
      massScale = 0.6 + 0.5 * b;
    }

    node.anchor = { x: targetX, y: targetY, strength: strengthX, rise: strengthY };
    node.mass = Number(Math.max(1, m.baseMass * massScale).toFixed(2));
    node.charge = Math.round(m.baseCharge * (0.45 + 0.75 * b) * tune.push);
  }

  for (const link of links) {
    const ext = link as FactshiftSimulationLink & { fieldRole?: FieldLinkRole; baseStrength?: number; baseDistance?: number };
    if (!ext.fieldRole || ext.baseStrength == null) continue;
    const role = ext.fieldRole;
    let mult = (0.2 + 0.8 * b) * tune.cohesion;
    if (lens === "topology") {
      mult *= role === "ref" || role === "names" ? 1.25 : role === "cadence" ? 0.35 : 0.7;
    } else if (lens === "altitude") {
      mult *= role === "ref" || role === "names" ? 0.75 : role === "cadence" ? 0.25 : 0.55;
    } else if (lens === "cadence") {
      mult *= role === "cadence" ? 1.9 : role === "ref" || role === "names" ? 1.05 : 0.5;
    } else if (lens === "resonance") {
      mult *= role === "resonance" ? 2.4 : role === "names" ? 1.35 : role === "cadence" ? 0.15 : 0.85;
    }
    link.strength = Number((ext.baseStrength * mult).toFixed(4));
    if (ext.baseDistance != null) {
      link.distance = Math.round(ext.baseDistance * (1.1 - 0.15 * b));
    }
  }

  // Group hulls by `#>` frame (or by `[lens]` / leading operator in `resonance` lens).
  const grouped = new Map<string, FieldHullGroup>();
  let colorCursor = 1;
  for (const m of meta) {
    const key = lens === "resonance"
      ? (m.mode ? `[${m.mode}]` : m.leadMark ? `${m.leadMark} group` : m.frame ? `#>${m.frame}` : "")
      : (m.frame ? `#>${m.frame}` : "");
    if (!key) continue;
    let group = grouped.get(key);
    if (!group) {
      const ci = m.leadMark ? (markColorIndex(m.leadMark[0] ?? "") ?? ((colorCursor % 10) + 1)) : ((colorCursor % 10) + 1);
      colorCursor += 1;
      group = { id: `field-hull:${key}`, label: key, colorindex: ci, nodeIds: [] };
      grouped.set(key, group);
    }
    group.nodeIds.push(m.id);
  }
  return [...grouped.values()].filter(g => g.nodeIds.length >= 2);
}

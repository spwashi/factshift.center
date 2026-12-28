// Scholarly Spw metaphysical anatomy, payload composition, and prompt synthesis.
//
// Each interface landmark is authored as a live, parse-verified Spw operadic
// expression (`head[mode]{ body }<lens>`) with explicit operational pivot axes
// (`pivotModes`, `pivotLenses`) and algebraic composition operators (`~>`
// morphism, `&` coupling, `~` resonant duality, `crawl` brace walk).
//
// Composed or pivoted expressions can be staged directly onto the force canvas,
// edited in the Syntax Loom, or projected into Midjourney visual-seed prompts,
// GPT industrial-design concept-art briefs, and portable .spw prompt packets.

import { TABLE_WORDS, canvasMaterial, type Table, type Under } from '../simulation/view/tables.ts';
export type PromptTarget = 'midjourney' | 'gpt-concept' | 'spw-prompt';

export type CompositionJoin = '~>' | '&' | '~' | 'crawl';

export type AnatomyId =
  | 'cockpit'
  | 'naming-seal'
  | 'inquiry-aperture'
  | 'drafting-field'
  | 'folded-vessels'
  | 'focusing-reticle'
  | 'instrument-rack'
  | 'register-tray'
  | 'syntax-loom'
  | 'verb-cabinet';

export interface InterfaceComponentSpec {
  id: Exclude<AnatomyId, 'cockpit'>;
  selector: string;
  metaphysicalName: string;
  spwSigil: string;
  /** Operational Spw head token (e.g. `#>seal`, `^vessel`, `~loom`). */
  head: string;
  defaultMode: string;
  pivotModes: readonly string[];
  /** Live algebraic interior (set products, monoids, dualities, morphisms). */
  body: string;
  /** Operational duality or tension governing this component's design basis. */
  duality: string;
  defaultLens: string;
  pivotLenses: readonly string[];
  /** Canonical full parse-verified Spw operad expression. */
  expression: string;
  plainRole: string;
  metaphysicalRole: string;
  materialCue: string;
  conceptArtSubject: string;
}

export interface CanvasPromptSnapshot {
  line: string;
  title?: string;
  nodes: string[];
  selectedNodes?: string[];
  openVessels?: number;
  foldedVessels?: number;
  scene?: string;
  palette?: string;
  /** What the line is laid on, and what is between the two (view/tables.ts). */
  table?: Table;
  under?: Under;
  labelsHidden?: boolean;
  scale?: number;
}

/** The canvas as a subject: one line on its optical bench or table. */
const fieldSubject = (table: Table = 'bench', under?: Under): string =>
  under?.slips && under.slips !== 'film' && under.slips !== 'disc' || under?.edges && under.edges !== 'ink' ? 'a field of linked nodes in large drawn braces' :
  table === 'bench'
    ? `a ${TABLE_WORDS[table].ground}, round translucent optical lenses with fine ink ties inside large drawn braces`
    : `a ${TABLE_WORDS[table].ground}, short words on thin film resting in level rows inside large drawn braces, one cream paper slip above them, fine ink ties between`

// The field is made of whichever table the line is on; every other part of the page is itself on any of them.
const cueOf = (item: { id: string; materialCue: string }, { table, under }: CanvasPromptSnapshot): string =>
  item.id === 'drafting-field' ? canvasMaterial(table, under) : item.materialCue;
const subjectOf = (item: { id: string; conceptArtSubject: string }, { table, under }: CanvasPromptSnapshot): string =>
  item.id === 'drafting-field' ? fieldSubject(table, under) : item.conceptArtSubject;

export interface PivotBasisOptions {
  mode?: string;
  lens?: string;
  payloadTerms?: readonly string[];
}

export interface PromptPacketOptions {
  target: PromptTarget;
  focus?: AnatomyId;
  mode?: string;
  lens?: string;
  partner?: AnatomyId | '';
  join?: CompositionJoin;
  aspectRatio?: string;
  imageWeight?: number;
}

export interface PromptPacket {
  target: PromptTarget;
  focus: AnatomyId;
  partner?: Exclude<AnatomyId, 'cockpit'>;
  join?: CompositionJoin;
  mode: string;
  lens: string;
  /** Parse-verified live Spw expression (pivoted and optionally composed). */
  spwExpression: string;
  label: string;
  summary: string;
  prompt: string;
}

const SCENE_ATMOSPHERE: Readonly<Record<string, string>> = {
  field: 'even neutral drafting light; each token keeps its natural mineral pigment',
  parlour: 'warm close table-lamp light; grounded density with amber warmth',
  hall: 'cool architectural gallery air; spacious drift and lifted accents',
  carnival: 'vivid warm tungsten spark; high-chroma tokens with lively kinetic spacing',
  hush: 'muted cool twilight veil; low-chroma calm, soft stillness and deep margin',
};

const JOIN_META: Readonly<Record<CompositionJoin, { symbol: string; name: string; artCue: string }>> = {
  '~>': {
    symbol: '~>',
    name: 'morphism',
    artCue: 'directed operational transition flowing from the first instrument into the second',
  },
  '&': {
    symbol: '&',
    name: 'coupling',
    artCue: 'co-bound structural invariant uniting both instruments on one shared axis',
  },
  '~': {
    symbol: '~',
    name: 'duality',
    artCue: 'resonant architectural tension balancing both instruments across opposite corners',
  },
  crawl: {
    symbol: '{}.{ }',
    name: 'brace crawl',
    artCue: 'functorial studio progression stepping from one self-contained chamber into the next',
  },
};

function makeSpec(
  spec: Omit<InterfaceComponentSpec, 'expression'>,
): InterfaceComponentSpec {
  return {
    ...spec,
    expression: `${spec.head}[${spec.defaultMode}]{ ${spec.body} }<${spec.defaultLens}>`,
  };
}

export const INTERFACE_ANATOMY: readonly InterfaceComponentSpec[] = Object.freeze([
  makeSpec({
    id: 'naming-seal',
    selector: 'h1',
    metaphysicalName: 'The Naming Seal',
    spwSigil: '#>seal',
    head: '#>seal',
    defaultMode: 'sovereign',
    pivotModes: ['sovereign', 'editing', 'pinned'],
    body: 'identity & { obsidian, brass } ~> ^title(corner)',
    duality: 'pinned ~ editable',
    defaultLens: 'anchor',
    pivotLenses: ['anchor', 'provenance', 'masthead'],
    plainRole: 'Fixed top-right title plate displaying the held concept or expression',
    metaphysicalRole: 'Sovereign boundary plaque binding room identity to smoked obsidian and brass',
    materialCue: 'smoked obsidian glass plaque (#201f1d), warm-wheat brass hairline (#f5deb3), top specular edge sheen',
    conceptArtSubject: 'a beveled smoked-obsidian nameplate inlaid with warm wheat-brass monospace glyphs and an illuminated left drag edge',
  }),
  makeSpec({
    id: 'inquiry-aperture',
    selector: '#main-wonder-button',
    metaphysicalName: 'The Inquiry Aperture',
    spwSigil: '?aperture',
    head: '?aperture',
    defaultMode: 'open',
    pivotModes: ['open', 'primed', 'quiet'],
    body: 'question ~ silence ~> !prompt(threshold)',
    duality: 'question ~ silence',
    defaultLens: 'inquiry',
    pivotLenses: ['inquiry', 'spark', 'threshold'],
    plainRole: 'Top-right question trigger opening a wonder prompt',
    metaphysicalRole: 'Corner iris holding unasked inquiry beside stillness without disturbing the field',
    materialCue: 'chamfered obsidian corner tab with hairline brass rim and centered question glyph',
    conceptArtSubject: 'a chamfered dark-metal corner aperture bearing an engraved brass question mark flush with the bezel',
  }),
  makeSpec({
    id: 'drafting-field',
    selector: '#simulation',
    metaphysicalName: 'The Drafting Field',
    spwSigil: '.field',
    head: '.field',
    defaultMode: 'gravitational',
    pivotModes: ['gravitational', 'still', 'constellation'],
    body: '{ plaster, lamp, paper } & (cohesion ~ separation) ~> %settle',
    duality: 'cohesion ~ separation',
    defaultLens: 'plane',
    pivotLenses: ['plane', 'stage', 'substrate'],
    plainRole: 'Interactive force-directed SVG plane holding nodes, links, and kinship clusters',
    metaphysicalRole: 'Lit table where written words rest on their lines and lean toward what they belong to',
    materialCue: canvasMaterial(),
    conceptArtSubject: fieldSubject(),
  }),
  makeSpec({
    id: 'folded-vessels',
    selector: 'g.region-body',
    metaphysicalName: 'The Folded Vessels',
    spwSigil: '^vessel',
    head: '^vessel',
    defaultMode: 'nested',
    pivotModes: ['nested', 'folded', 'outline'],
    body: '{ brace, well, tab } & (open ~ folded) ~> =depth(chamber)',
    duality: 'open ~ folded',
    defaultLens: 'containment',
    pivotLenses: ['containment', 'still', 'topology'],
    plainRole: 'Containers in the shape of their own braces, a shallow well when open and one slip when folded',
    metaphysicalRole: 'Nested basins edged by the braces that were written, each folding a whole body into one slip',
    materialCue: 'shallow dark wells cut to the outline of their braces, cream ink braces at both sides, small count tabs on the rim',
    conceptArtSubject: 'shallow wells pressed into a plaster table, each bounded left and right by one large drawn curly brace, a small paper tab on the rim',
  }),
  makeSpec({
    id: 'focusing-reticle',
    selector: '#focal-square',
    metaphysicalName: 'The Focusing Reticle',
    spwSigil: '@reticle',
    head: '@reticle',
    defaultMode: 'compass',
    pivotModes: ['compass', 'carrying', 'nub'],
    body: '{ cross, oxblood_nub } & (origin ~> window) ~> !aim(center)',
    duality: 'origin ~ window',
    defaultLens: 'perspective',
    pivotLenses: ['perspective', 'gesture', 'focus'],
    plainRole: 'Movable focal handle (◎) and thumb-steered oxblood nub opening tool windows inward',
    metaphysicalRole: 'Enunciative origin jewel steering attention and orienting every floating instrument toward center',
    materialCue: 'frosted brass-rimmed reticle square (◎) paired with a burnished oxblood rubber pointing nub (#8e2f2a)',
    conceptArtSubject: 'a precision brass-framed frosted reticle square around a concentric target mark paired with a burnished oxblood pointing nub',
  }),
  makeSpec({
    id: 'instrument-rack',
    selector: '#mainmenu-shortcuts',
    metaphysicalName: 'The Instrument Rack',
    spwSigil: '*rack',
    head: '*rack',
    defaultMode: 'clustered',
    pivotModes: ['clustered', 'collapsed', 'rail'],
    body: '{ &spw, ^story, $debug, #>query }.{ .node, ?filter, ~map }.{ @color, !reflex }',
    duality: 'language ~ surface',
    defaultLens: 'lenses',
    pivotLenses: ['lenses', 'stamps', 'modes'],
    plainRole: 'Clustered vertical rack of nine square tool tiles along the left margin',
    metaphysicalRole: 'Funneling brace crawl of studio stamps partitioned into language/ledger, field/transform, and surface/reflex',
    materialCue: 'three clustered groups of square obsidian tiles with brass sigils, active amber foot bars, and tabular key counters',
    conceptArtSubject: 'a vertical rail of square matte-obsidian studio stamps grouped into three clusters with brass symbolic glyphs and an amber active bar',
  }),
  makeSpec({
    id: 'register-tray',
    selector: '#held-expressions',
    metaphysicalName: 'The Register Tray',
    spwSigil: '^tray',
    head: '^tray',
    defaultMode: 'ledger',
    pivotModes: ['ledger', 'compact', 'expanded'],
    body: '{ line; thread; scale } & (compact ~ drawer) ~> >carry(corner)',
    duality: 'compact ~ drawer',
    defaultLens: 'specimen',
    pivotLenses: ['specimen', 'receipt', 'altitude'],
    plainRole: 'Bottom-right specimen strip holding active line, thread stepper, camera altitude, and doc drawer',
    metaphysicalRole: 'Ordinal corner ledger staging active phrase, thread position, scale, and outward prompt dispatch',
    materialCue: 'low-slung smoked-glass corner tray with top specular sheen, tabular steppers, and sigil action pills',
    conceptArtSubject: 'a low-profile dark-glass corner specimen tray displaying a luminous monospace Spw formula, brass steppers, and an unfolding drawer',
  }),
  makeSpec({
    id: 'syntax-loom',
    selector: '#spw-mode-container',
    metaphysicalName: 'The Syntax Loom',
    spwSigil: '~loom',
    head: '~loom',
    defaultMode: 'weave',
    pivotModes: ['weave', 'compare', 'outline'],
    body: '{ sigil; slot; brace } ~> !parse(field) & (coral ~ sage ~ amber)',
    duality: 'syntax ~ geometry',
    defaultLens: 'notation',
    pivotLenses: ['notation', 'grammar', 'circuit'],
    plainRole: 'Floating Spw expression editor with color-keyed slots and operator joints',
    metaphysicalRole: 'Composing loom weaving ordered sigils, slots, and braces directly into live physical geometry',
    materialCue: 'floating obsidian card framed by a thick smoked bezel, syntax colored in coral, sage, amber, olive, and powder blue',
    conceptArtSubject: 'a floating dark-bezel composing loom with glowing coral, sage, and amber symbolic notation woven into live geometric threads',
  }),
  makeSpec({
    id: 'verb-cabinet',
    selector: '#hotkey-menu-toggle',
    metaphysicalName: 'The Verb Cabinet',
    spwSigil: '!cabinet',
    head: '!cabinet',
    defaultMode: 'indexed',
    pivotModes: ['indexed', 'turned', 'filtered'],
    body: '{ cluster; row; verb } & (lateral ~ expanded) ~> *receipt(foot)',
    duality: 'lateral ~ expanded',
    defaultLens: 'dispatch',
    pivotLenses: ['dispatch', 'gesture', 'verbs'],
    plainRole: 'Bottom-left action drawer ([...]) with contiguously clustered, laterally turnable verb rows',
    metaphysicalRole: 'Indexed cabinet of canvas actions clustered by domain where each row turns laterally and emits a Spw receipt',
    materialCue: 'chamfered lower-left obsidian corner latch ([...]) opening a subgrid cabinet with brass cluster dividers and sticky receipt foot',
    conceptArtSubject: 'a chamfered dark-metal corner latch opening into a precision architectural subgrid cabinet of brass-rimmed mechanical verb toggles',
  }),
]);

export function getAnatomyComponent(id: AnatomyId | '' | undefined): InterfaceComponentSpec | undefined {
  if (!id || id === 'cockpit') return undefined;
  return INTERFACE_ANATOMY.find(item => item.id === id);
}

function sanitizeAtom(raw: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 24);
}

function cleanList(items: readonly string[] | undefined, limit: number): string[] {
  if (!items?.length) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= limit) break;
  }
  return out;
}

function quoteSpw(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ').trim()}"`;
}

/**
 * Pivot a single component operad around its operational design basis
 * (`[mode]`, `<lens>`, and optional live canvas payload atoms).
 */
export function pivotAnatomyExpression(
  spec: InterfaceComponentSpec,
  options: PivotBasisOptions = {},
): string {
  const mode = sanitizeAtom(options.mode || spec.defaultMode) || spec.defaultMode;
  const lens = sanitizeAtom(options.lens || spec.defaultLens) || spec.defaultLens;
  const payloadAtoms = cleanList(
    (options.payloadTerms ?? []).map(sanitizeAtom),
    4,
  );
  const body = payloadAtoms.length
    ? `${spec.body} & *payload{ ${payloadAtoms.join(', ')} }`
    : spec.body;
  return `${spec.head}[${mode}]{ ${body} }<${lens}>`;
}

/**
 * Compose two parse-verified Spw expressions using a scholarly algebraic join:
 *   `~>`    morphism / directed pipeline
 *   `&`     structural coupling / co-bound invariant
 *   `~`     resonant architectural duality
 *   `crawl` functorial brace walk `{ a }.{ b }`
 */
export function composeAnatomyExpressions(
  primaryExpr: string,
  secondaryExpr: string,
  join: CompositionJoin = '~>',
): string {
  if (join === 'crawl') return `{ ${primaryExpr} }.{ ${secondaryExpr} }`;
  return `${primaryExpr} ${join} ${secondaryExpr}`;
}

/** Canonical parse-verified brace crawl across all nine cockpit components. */
export function cockpitExpression(scene = 'field'): string {
  const cleanScene = sanitizeAtom(scene) || 'field';
  return `{ #>seal ~ ^tray }.{ ~loom ~> .field & ^vessel }.{ @reticle & *rack & !cabinet }<${cleanScene}>`;
}

function describeVessels(openVessels = 0, foldedVessels = 0): string {
  if (openVessels <= 0 && foldedVessels <= 0) return 'unframed open field';
  const parts: string[] = [];
  if (openVessels > 0) parts.push(`${openVessels} open recessed vessel${openVessels === 1 ? '' : 's'}`);
  if (foldedVessels > 0) parts.push(`${foldedVessels} folded card vessel${foldedVessels === 1 ? '' : 's'}`);
  return parts.join(' and ');
}

function resolveExpression(
  snapshot: CanvasPromptSnapshot,
  focus: AnatomyId,
  options: PromptPacketOptions,
): {
  spwExpression: string;
  primary?: InterfaceComponentSpec;
  partner?: InterfaceComponentSpec;
  mode: string;
  lens: string;
  join?: CompositionJoin;
} {
  const scene = snapshot.scene && snapshot.scene in SCENE_ATMOSPHERE ? snapshot.scene : 'field';
  const primary = getAnatomyComponent(focus);
  const partnerRaw = getAnatomyComponent(options.partner);
  const partner = partnerRaw && partnerRaw.id !== primary?.id ? partnerRaw : undefined;
  const join: CompositionJoin = options.join ?? '~>';

  if (!primary) {
    return {
      spwExpression: cockpitExpression(scene),
      mode: scene,
      lens: 'cockpit',
    };
  }

  const mode = options.mode && primary.pivotModes.includes(options.mode)
    ? options.mode
    : primary.defaultMode;
  const lens = options.lens && primary.pivotLenses.includes(options.lens)
    ? options.lens
    : primary.defaultLens;
  const payloadTerms = cleanList(
    snapshot.selectedNodes?.length ? snapshot.selectedNodes : snapshot.nodes,
    3,
  );
  const primaryExpr = pivotAnatomyExpression(primary, { mode, lens, payloadTerms });

  if (!partner) {
    return { spwExpression: primaryExpr, primary, mode, lens };
  }

  const secondaryExpr = pivotAnatomyExpression(partner);
  return {
    spwExpression: composeAnatomyExpressions(primaryExpr, secondaryExpr, join),
    primary,
    partner,
    mode,
    lens,
    join,
  };
}

function buildMidjourneyPrompt(
  snapshot: CanvasPromptSnapshot,
  focus: AnatomyId,
  options: PromptPacketOptions,
): PromptPacket {
  const scene = snapshot.scene && snapshot.scene in SCENE_ATMOSPHERE ? snapshot.scene : 'field';
  const atmosphere = SCENE_ATMOSPHERE[scene];
  const nodes = cleanList(snapshot.nodes, 8);
  const selected = cleanList(snapshot.selectedNodes, 4);
  const vessels = describeVessels(snapshot.openVessels, snapshot.foldedVessels);
  const ar = options.aspectRatio?.trim() || '16:9';
  const iw = typeof options.imageWeight === 'number' && Number.isFinite(options.imageWeight)
    ? Math.max(0.25, Math.min(3, options.imageWeight))
    : 1.5;

  const { spwExpression, primary, partner, mode, lens, join } = resolveExpression(snapshot, focus, options);
  const subjectLine = snapshot.line.trim() || snapshot.title?.trim() || spwExpression;

  const subjectClause = primary && partner && join
    ? `Architectural UI artifact study composing ${primary.metaphysicalName} (${primary.spwSigil}[${mode}]) and ${partner.metaphysicalName} (${partner.spwSigil}) through a ${JOIN_META[join].name} (${JOIN_META[join].artCue}): ${subjectOf(primary, snapshot)}, paired with ${subjectOf(partner, snapshot)}`
    : primary
      ? `Architectural UI artifact study of ${primary.metaphysicalName} in [${mode}] posture under <${lens}> lens (duality ${primary.duality}): ${subjectOf(primary, snapshot)}`
      : `Tactile architectural drafting cockpit seeded from "${subjectLine}"`;

  const clauses: string[] = [
    subjectClause,
    `Spatial geometry: ${vessels}${nodes.length ? `, ${nodes.length} words (${nodes.join(', ')})` : ''}${selected.length ? `, focal emphasis on ${selected.join(', ')}` : ''}`,
    `Material register: ${canvasMaterial(snapshot.table, snapshot.under)}, smoked dark-glass panels with hairline wheat edges`,
    `Lighting and scene mood (${scene}): ${atmosphere}`,
    snapshot.labelsHidden
      ? 'Pure geometric materiality with no legible lettering or typography, clean recessed chambers and unlettered nodes'
      : 'Crisp architectural diagram composition, restrained drafting-plate framing, no cluttered UI chrome',
    `--ar ${ar} --iw ${iw.toFixed(1)}`,
  ];

  const label = primary && partner && join
    ? `>midjourney · ${primary.spwSigil} ${JOIN_META[join].symbol} ${partner.spwSigil}`
    : primary
      ? `>midjourney · ${primary.spwSigil}[${mode}]`
      : `>midjourney · ${scene}`;

  return {
    target: 'midjourney',
    focus,
    partner: partner?.id,
    join: partner ? join : undefined,
    mode,
    lens,
    spwExpression,
    label,
    summary: snapshot.labelsHidden
      ? `=labels[hidden] · still seed (${scene}, ${nodes.length} nodes)`
      : `=labels[shown] · visual seed (${scene}, ${nodes.length} nodes)`,
    prompt: clauses.join('. ').replace(/\.\s*--ar/, ' --ar'),
  };
}

function buildGptConceptPrompt(
  snapshot: CanvasPromptSnapshot,
  focus: AnatomyId,
  options: PromptPacketOptions,
): PromptPacket {
  const scene = snapshot.scene && snapshot.scene in SCENE_ATMOSPHERE ? snapshot.scene : 'field';
  const atmosphere = SCENE_ATMOSPHERE[scene];
  const nodes = cleanList(snapshot.nodes, 6);
  const vessels = describeVessels(snapshot.openVessels, snapshot.foldedVessels);
  const subject = snapshot.line.trim() || snapshot.title?.trim() || '<concept>';
  const { spwExpression, primary, partner, mode, lens, join } = resolveExpression(snapshot, focus, options);

  if (primary && partner && join) {
    const joinInfo = JOIN_META[join];
    const prompt = [
      `Create industrial-design concept art depicting the operational composition of "${primary.metaphysicalName}" (${primary.spwSigil}) and "${partner.metaphysicalName}" (${partner.spwSigil}) joined by a ${joinInfo.name} (${joinInfo.symbol}).`,
      `Scholarly Spw design basis: ${spwExpression}`,
      `Operational relation: ${joinInfo.artCue}.`,
      `Primary instrument ([${mode}] · <${lens}> · duality ${primary.duality}): ${subjectOf(primary, snapshot)}. Materials: ${cueOf(primary, snapshot)}.`,
      `Partner instrument (duality ${partner.duality}): ${subjectOf(partner, snapshot)}. Materials: ${cueOf(partner, snapshot)}.`,
      `Live canvas context: "${subject}" across ${vessels}${nodes.length ? ` with tokens (${nodes.join(', ')})` : ''}; lighting "${scene}" (${atmosphere}).`,
      `Style: orthographic tabletop architectural study with realistic brass hairlines, smoked glass bevels, and recessed stone depth; zero glossy sci-fi clichés.`,
    ].join('\n');

    return {
      target: 'gpt-concept',
      focus,
      partner: partner.id,
      join,
      mode,
      lens,
      spwExpression,
      label: `*concept_art · ${primary.spwSigil} ${joinInfo.symbol} ${partner.spwSigil}`,
      summary: `${primary.spwSigil}[${mode}] ${joinInfo.symbol} ${partner.spwSigil} · ${joinInfo.name}`,
      prompt,
    };
  }

  if (primary) {
    const prompt = [
      `Create studio industrial-design concept art for "${primary.metaphysicalName}" (${primary.spwSigil}), an interface instrument in [${mode}] posture under <${lens}> lens.`,
      `Scholarly Spw design basis: ${spwExpression}`,
      `Operational duality: ${primary.duality} — ${primary.metaphysicalRole}.`,
      `Functional purpose: ${primary.plainRole}.`,
      `Physical form & materials: ${subjectOf(primary, snapshot)}. Palette anchored in ${cueOf(primary, snapshot)}.`,
      `Live table context: holding "${subject}" across ${vessels}${nodes.length ? ` with nearby tokens (${nodes.join(', ')})` : ''}.`,
      `Lighting (${scene}): ${atmosphere}.`,
      `Composition: three-quarter orthographic tabletop studio study, crisp architectural draftsmanship, realistic brass hairlines, glass bevels, and recessed depth; clean margins, zero sci-fi clichés.`,
    ].join('\n');

    return {
      target: 'gpt-concept',
      focus,
      mode,
      lens,
      spwExpression,
      label: `*concept_art · ${primary.spwSigil}[${mode}]`,
      summary: `${primary.spwSigil}[${mode}]<${lens}> · duality ${primary.duality}`,
      prompt,
    };
  }

  const anatomyLines = INTERFACE_ANATOMY
    .map(item => `- ${item.metaphysicalName} · ${item.expression} — ${cueOf(item, snapshot)}.`)
    .join('\n');

  const prompt = [
    `Create an architectural UI concept-art sheet illustrating the full spatial drafting cockpit around "${subject}".`,
    `Cockpit Spw crawl: ${spwExpression}`,
    `Active state: ${vessels}${nodes.length ? `; tokens (${nodes.join(', ')})` : ''}; lighting mood "${scene}" (${atmosphere}).`,
    `Shared material language: ${canvasMaterial(snapshot.table, snapshot.under)}, smoked dark-glass panels with wheat hairlines (#f5deb3), burnished oxblood control nub (#8e2f2a).`,
    `Component operads to harmonize in one visual world:`,
    anatomyLines,
    `Style: refined physical-digital studio instrument — architectural print clarity, tactile bevels, restrained shadows, zero generic cyberpunk neon.`,
  ].join('\n');

  return {
    target: 'gpt-concept',
    focus: 'cockpit',
    mode,
    lens,
    spwExpression,
    label: '*concept_art · #>[cockpit]',
    summary: `#>[cockpit] ${INTERFACE_ANATOMY.length} operads unified under =scene[${scene}]`,
    prompt,
  };
}

function buildSpwPrompt(
  snapshot: CanvasPromptSnapshot,
  focus: AnatomyId,
  options: PromptPacketOptions,
): PromptPacket {
  const scene = snapshot.scene && snapshot.scene in SCENE_ATMOSPHERE ? snapshot.scene : 'field';
  const palette = sanitizeAtom(snapshot.palette || 'operator') || 'operator';
  const nodes = cleanList(snapshot.nodes, 10);
  const selected = cleanList(snapshot.selectedNodes, 6);
  const line = snapshot.line.trim() || snapshot.title?.trim() || '<concept>';
  const { spwExpression, primary, partner, mode, lens, join } = resolveExpression(snapshot, focus, options);

  const headTarget = primary ? primary.id : 'cockpit';
  const rows: string[] = [
    `^prompt[${headTarget}]{`,
    `  expression = ${spwExpression}`,
    `  =line ${quoteSpw(line)}`,
    `  =scene[${scene}]`,
    `  =palette[${palette}]`,
    `  =labels[${snapshot.labelsHidden ? 'hidden' : 'shown'}]`,
    `  %nodes { kind = "objective"; value = ${nodes.length}; unit = "nodes" }`,
    `  %vessels { kind = "objective"; open = ${snapshot.openVessels ?? 0}; folded = ${snapshot.foldedVessels ?? 0}; unit = "chambers" }`,
  ];
  if (nodes.length) rows.push(`  *payload{ ${nodes.map(quoteSpw).join(', ')} }`);
  if (selected.length) rows.push(`  @focus{ ${selected.map(quoteSpw).join(', ')} }`);
  if (primary) {
    rows.push(`  ~pivots{ modes: #[${primary.pivotModes.join(', ')}]; lenses: #[${primary.pivotLenses.join(', ')}]; duality: (${primary.duality}) }`);
  }
  if (partner && join) {
    rows.push(`  &composition{ join = "${join}"; partner = ${partner.spwSigil} }`);
  }
  rows.push('}');

  return {
    target: 'spw-prompt',
    focus,
    partner: partner?.id,
    join: partner ? join : undefined,
    mode,
    lens,
    spwExpression,
    label: primary && partner && join
      ? `.spw · ${primary.spwSigil} ${JOIN_META[join].symbol} ${partner.spwSigil}`
      : primary
        ? `.spw · ${primary.spwSigil}[${mode}]`
        : `.spw · ${scene}`,
    summary: `^prompt · ${nodes.length} nodes · =scene[${scene}]`,
    prompt: rows.join('\n'),
  };
}

export function buildPromptPacket(
  snapshot: CanvasPromptSnapshot,
  options: PromptPacketOptions,
): PromptPacket {
  const focus: AnatomyId = options.focus ?? 'cockpit';
  switch (options.target) {
    case 'midjourney':
      return buildMidjourneyPrompt(snapshot, focus, options);
    case 'gpt-concept':
      return buildGptConceptPrompt(snapshot, focus, options);
    case 'spw-prompt':
      return buildSpwPrompt(snapshot, focus, options);
  }
}

export function formatAnatomyGlossary(): string {
  return INTERFACE_ANATOMY
    .map(item => `${item.expression}  # ${item.metaphysicalName} (${item.selector})`)
    .join('\n');
}

// Prompt synthesis and metaphysical component taxonomy for the spatial canvas.
//
// Each interface region carries a functional role and a metaphysical archetype
// so screenshots can act as Midjourney visual seeds and individual components
// can be rendered as cohesive concept art (e.g., GPT Image) or carried as a
// structured Spw prompt brief.

export type PromptTarget = 'midjourney' | 'gpt-concept' | 'spw-prompt';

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
  plainRole: string;
  metaphysicalRole: string;
  materialCue: string;
  conceptArtSubject: string;
  midjourneyCue: string;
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
  labelsHidden?: boolean;
  scale?: number;
}

export interface PromptPacketOptions {
  target: PromptTarget;
  focus?: AnatomyId;
  aspectRatio?: string;
  imageWeight?: number;
}

export interface PromptPacket {
  target: PromptTarget;
  focus: AnatomyId;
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

export const INTERFACE_ANATOMY: readonly InterfaceComponentSpec[] = Object.freeze([
  {
    id: 'naming-seal',
    selector: 'h1',
    metaphysicalName: 'The Naming Seal',
    spwSigil: '#>seal',
    plainRole: 'Fixed top-right title plate displaying the held concept or expression',
    metaphysicalRole: 'Sovereign boundary plaque that names the room and anchors its identity in stone and brass',
    materialCue: 'smoked obsidian glass plaque (#222222), fine warm-wheat brass hairline (#f5deb3), subtle top specular edge sheen',
    conceptArtSubject: 'a beveled smoked-obsidian nameplate plaque inlaid with warm wheat-brass engraved monospace glyphs and a subtle lit left resize edge',
    midjourneyCue: 'pinned obsidian brass title seal in upper right corner',
  },
  {
    id: 'inquiry-aperture',
    selector: '#main-wonder-button',
    metaphysicalName: 'The Inquiry Aperture',
    spwSigil: '?aperture',
    plainRole: 'Top-right question button that opens a wonder prompt',
    metaphysicalRole: 'Corner threshold iris that invites an unasked question without disturbing the arrangement on the table',
    materialCue: 'chamfered dark slate corner tab with hairline brass rim and centered serif/mono question mark',
    conceptArtSubject: 'a chamfered dark-metal corner aperture switch bearing a glowing brass question mark glyph, recessed flush into the corner bezel',
    midjourneyCue: 'chamfered brass corner inquiry iris',
  },
  {
    id: 'drafting-field',
    selector: '#simulation',
    metaphysicalName: 'The Drafting Field',
    spwSigil: '.field',
    plainRole: 'Interactive force-directed SVG plane holding nodes, links, and regions',
    metaphysicalRole: 'Gravitational architectural drafting table where thoughts negotiate distance, tension, and kinship',
    materialCue: 'calibrated warm limestone matte surface (#72706b) with faint precision dot matrix, luminous mineral discs, and gossamer cyan tension filaments',
    conceptArtSubject: 'a warm matte limestone drafting plane etched with a subtle millimeter dot grid, holding colored ceramic-and-enamel tokens linked by fine cyan hairlines',
    midjourneyCue: 'warm architectural limestone drafting field with subtle dot matrix and force-linked mineral discs',
  },
  {
    id: 'folded-vessels',
    selector: 'g.region-body',
    metaphysicalName: 'The Folded Vessels',
    spwSigil: '{vessel}',
    plainRole: 'Nested brace containers that sink as wells when open and lift as cards when folded',
    metaphysicalRole: 'Sunken architectural basins of containment that compress complex interiors into portable tactile cards',
    materialCue: 'recessed translucent shadow wells with brass rim lines, darker inner lip bevels, dark name tabs, and raised folded card shadows',
    conceptArtSubject: 'nested recessed slate architectural wells cut into a stone drafting table, each labeled by a brass-rimmed dark tab that folds shut into a raised beveled card',
    midjourneyCue: 'recessed nested architectural wells and raised folded cards with hairline brass rims',
  },
  {
    id: 'focusing-reticle',
    selector: '#focal-square',
    metaphysicalName: 'The Focusing Reticle',
    spwSigil: '@reticle',
    plainRole: 'Movable focal handle (◎) and thumb-steered lens nub that open tool windows toward the center',
    metaphysicalRole: 'Traveling compass jewel that decides where attention opens and directs every instrument inward',
    materialCue: 'frosted brass-rimmed square reticle (◎) paired with a tactile oxblood-red pointing nub (#8e2f2a)',
    conceptArtSubject: 'a precision brass-framed frosted reticle square centered on a concentric target sigil, paired with a small burnished oxblood rubber pointing nub',
    midjourneyCue: 'floating brass reticle jewel with concentric target mark and small oxblood control nub',
  },
  {
    id: 'instrument-rack',
    selector: '#mainmenu-shortcuts',
    metaphysicalName: 'The Instrument Rack',
    spwSigil: '[rack]',
    plainRole: 'Vertical stack of square mode tiles (spw, node, color, map, filter, query, debug)',
    metaphysicalRole: 'Row of studio stamps and gauges racked along the left margin, each casting a different lens over the same field',
    materialCue: 'square smoked-slate tiles with brass sigil glyphs, active bottom brass bar, and tiny tabular key numerals',
    conceptArtSubject: 'a vertical rail of square matte-obsidian instrument tiles stamped with brass symbolic glyphs, with one active tile lit by a warm amber underside bar',
    midjourneyCue: 'vertical rack of square obsidian tool stamps along left edge',
  },
  {
    id: 'register-tray',
    selector: '#held-expressions',
    metaphysicalName: 'The Register Tray',
    spwSigil: '^tray',
    plainRole: 'Bottom-right specimen strip showing held expression, thread stepper, camera scale, and document drawer',
    metaphysicalRole: 'Corner ledger tray where the active phrase, camera altitude, and neighboring scrolls rest within thumb reach',
    materialCue: 'low-slung smoked-glass corner tray with hairline top sheen, tabular step counters, and crisp pill buttons',
    conceptArtSubject: 'a compact dark-glass corner specimen tray displaying a luminous monospace formula strip, miniature brass up-down steppers, and a tucked linen drawer',
    midjourneyCue: 'low-profile smoked-glass specimen tray tucked into bottom right corner',
  },
  {
    id: 'syntax-loom',
    selector: '#spw-mode-container',
    metaphysicalName: 'The Syntax Loom',
    spwSigil: '~loom',
    plainRole: 'Floating Spw expression editor with color-keyed slots and operator joints',
    metaphysicalRole: 'Portable composing loom where symbolic operators weave tensions directly into physical canvas geometry',
    materialCue: 'floating obsidian card framed by a thick dark bezel, syntax colored in coral, sage, amber, olive, and slate blue',
    conceptArtSubject: 'a floating dark-bezel composing loom with glowing color-coded symbolic operators (coral, sage, amber, olive, powder blue) threaded across a monospace weave',
    midjourneyCue: 'floating obsidian syntax loom panel with coral, sage, and amber symbolic notation',
  },
  {
    id: 'verb-cabinet',
    selector: '#hotkey-menu-toggle',
    metaphysicalName: 'The Verb Cabinet',
    spwSigil: '!cabinet',
    plainRole: 'Bottom-left action menu button ([...]) and grouped lateral-swipe verb drawer',
    metaphysicalRole: 'Indexed cabinet of physical canvas verbs arranged in turnable drawers so motion stays tactile and compact',
    materialCue: 'chamfered lower-left obsidian corner latch ([...]) opening an aligned tabular grid with brass cluster dividers',
    conceptArtSubject: 'a chamfered dark-metal corner latch marked [...] opening into a fine architectural subgrid cabinet of brass-bordered mechanical verb toggles',
    midjourneyCue: 'chamfered lower-left corner verb drawer with hairline brass dividers',
  },
]);

export function getAnatomyComponent(id: AnatomyId): InterfaceComponentSpec | undefined {
  if (id === 'cockpit') return undefined;
  return INTERFACE_ANATOMY.find(item => item.id === id);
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

function describeVessels(openVessels = 0, foldedVessels = 0): string {
  if (openVessels <= 0 && foldedVessels <= 0) return 'unframed open field';
  const parts: string[] = [];
  if (openVessels > 0) parts.push(`${openVessels} open recessed vessel${openVessels === 1 ? '' : 's'}`);
  if (foldedVessels > 0) parts.push(`${foldedVessels} folded card vessel${foldedVessels === 1 ? '' : 's'}`);
  return parts.join(' and ');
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
  const component = getAnatomyComponent(focus);
  const subjectLine = snapshot.line.trim() || snapshot.title?.trim() || 'abstract spatial diagram';
  const vessels = describeVessels(snapshot.openVessels, snapshot.foldedVessels);
  const ar = options.aspectRatio?.trim() || '16:9';
  const iw = typeof options.imageWeight === 'number' && Number.isFinite(options.imageWeight)
    ? Math.max(0.25, Math.min(3, options.imageWeight))
    : 1.5;

  const clauses: string[] = [
    component
      ? `Architectural UI artifact study of ${component.metaphysicalName}: ${component.conceptArtSubject}`
      : `Tactile architectural drafting cockpit seeded from a spatial diagram of "${subjectLine}"`,
    `Spatial geometry: ${vessels}${nodes.length ? `, constellation of ${nodes.length} weighted mineral nodes (${nodes.join(', ')})` : ''}${selected.length ? `, focal emphasis on ${selected.join(', ')}` : ''}`,
    `Material register: warm matte limestone drafting ground, smoked obsidian glass panels with hairline warm-wheat brass edges, enameled mineral-pigment tokens, fine cyan tension threads`,
    `Lighting and scene mood (${scene}): ${atmosphere}`,
    snapshot.labelsHidden
      ? 'Pure geometric materiality with no legible lettering or typography, clean recessed chambers and weighted circles'
      : 'Crisp architectural diagram composition, restrained drafting-plate framing, no cluttered UI chrome',
    `--ar ${ar} --iw ${iw.toFixed(1)}`,
  ];

  return {
    target: 'midjourney',
    focus,
    label: component ? `>midjourney · ${component.spwSigil}` : `>midjourney · ${scene}`,
    summary: snapshot.labelsHidden
      ? `=labels[hidden] · still seed (${scene}, ${nodes.length} nodes)`
      : `=labels[shown] · visual seed (${scene}, ${nodes.length} nodes)`,
    prompt: clauses.join('. ').replace(/\.\s*--ar/, ' --ar'),
  };
}

function buildGptConceptPrompt(
  snapshot: CanvasPromptSnapshot,
  focus: AnatomyId,
): PromptPacket {
  const scene = snapshot.scene && snapshot.scene in SCENE_ATMOSPHERE ? snapshot.scene : 'field';
  const atmosphere = SCENE_ATMOSPHERE[scene];
  const component = getAnatomyComponent(focus);
  const nodes = cleanList(snapshot.nodes, 6);
  const vessels = describeVessels(snapshot.openVessels, snapshot.foldedVessels);
  const subject = snapshot.line.trim() || snapshot.title?.trim() || '<concept>';

  if (component) {
    const prompt = [
      `Create studio industrial-design concept art for "${component.metaphysicalName}" (${component.spwSigil}), an interface component from a tactile spatial-thinking instrument.`,
      `Metaphysical role: ${component.metaphysicalRole}.`,
      `Functional purpose: ${component.plainRole}.`,
      `Physical form & materials: ${component.conceptArtSubject}. Palette anchored in ${component.materialCue}.`,
      `Live context on the table: holding "${subject}" across ${vessels}${nodes.length ? ` with nearby tokens (${nodes.join(', ')})` : ''}.`,
      `Lighting (${scene}): ${atmosphere}.`,
      `Composition: three-quarter orthographic studio tabletop study, crisp architectural draftsmanship, realistic brass hairlines, glass thickness, and recessed depth; clean margins and no glossy sci-fi clichés.`,
    ].join('\n');

    return {
      target: 'gpt-concept',
      focus,
      label: `*concept_art · ${component.spwSigil}`,
      summary: `${component.spwSigil} ${component.metaphysicalName} — ${component.metaphysicalRole}`,
      prompt,
    };
  }

  const anatomyLines = INTERFACE_ANATOMY
    .map(item => `- ${item.metaphysicalName} (${item.spwSigil}): ${item.metaphysicalRole} — ${item.materialCue}.`)
    .join('\n');

  const prompt = [
    `Create an architectural UI concept-art sheet illustrating the full spatial drafting cockpit around "${subject}".`,
    `Active state: ${vessels}${nodes.length ? `; tokens (${nodes.join(', ')})` : ''}; lighting mood "${scene}" (${atmosphere}).`,
    `Shared material language: calibrated warm limestone ground (#72706b) with faint drafting dot grid, smoked obsidian glass chrome (#222222), warm-wheat brass hairlines (#f5deb3), burnished oxblood control nub (#8e2f2a), and mineral-pigment force tokens.`,
    `Component anatomy to harmonize in one visual world:`,
    anatomyLines,
    `Style: refined physical-digital studio instrument — architectural print clarity, tactile bevels, restrained shadows, zero generic cyberpunk neon.`,
  ].join('\n');

  return {
    target: 'gpt-concept',
    focus: 'cockpit',
    label: '*concept_art · #>[cockpit]',
    summary: `#>[cockpit] ${INTERFACE_ANATOMY.length} archetypes unified under =scene[${scene}]`,
    prompt,
  };
}

function buildSpwPrompt(
  snapshot: CanvasPromptSnapshot,
  focus: AnatomyId,
): PromptPacket {
  const scene = snapshot.scene && snapshot.scene in SCENE_ATMOSPHERE ? snapshot.scene : 'field';
  const palette = snapshot.palette?.trim() || 'operator';
  const nodes = cleanList(snapshot.nodes, 10);
  const selected = cleanList(snapshot.selectedNodes, 6);
  const component = getAnatomyComponent(focus);
  const line = snapshot.line.trim() || snapshot.title?.trim() || '<concept>';

  const rows: string[] = [
    `^prompt[${component ? component.id : 'cockpit'}]{`,
    `  =line ${quoteSpw(line)}`,
    `  =scene[${scene}]`,
    `  =palette[${palette}]`,
    `  =labels[${snapshot.labelsHidden ? 'hidden' : 'shown'}]`,
    `  =vessels{ open: ${snapshot.openVessels ?? 0}; folded: ${snapshot.foldedVessels ?? 0} }`,
  ];
  if (nodes.length) rows.push(`  *nodes{ ${nodes.map(quoteSpw).join(', ')} }`);
  if (selected.length) rows.push(`  @focus{ ${selected.map(quoteSpw).join(', ')} }`);
  if (component) {
    rows.push(`  #>anatomy{ name: ${quoteSpw(component.metaphysicalName)}; sigil: ${quoteSpw(component.spwSigil)}; role: ${quoteSpw(component.metaphysicalRole)}; material: ${quoteSpw(component.materialCue)} }`);
  } else {
    rows.push(`  #>anatomy{ ${INTERFACE_ANATOMY.map(item => `${item.spwSigil}`).join('; ')} }`);
  }
  rows.push('}');

  return {
    target: 'spw-prompt',
    focus,
    label: component ? `.spw · ${component.spwSigil}` : `.spw · ${scene}`,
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
      return buildGptConceptPrompt(snapshot, focus);
    case 'spw-prompt':
      return buildSpwPrompt(snapshot, focus);
  }
}

export function formatAnatomyGlossary(): string {
  return INTERFACE_ANATOMY
    .map(item => `${item.spwSigil} ${item.metaphysicalName} (${item.selector}) — ${item.metaphysicalRole}`)
    .join('\n');
}

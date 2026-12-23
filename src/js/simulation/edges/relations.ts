// What a link is, and so how it pulls and how it looks. Every link names a
// relation; the table is the one place its length, pull, width and dash are
// set, so a reader can learn why two nodes move together from how the line
// between them is drawn, and a tap on the line says it in words.
//
//   holds      a part of its word's definition    a gentle tie, thin solid; the
//              part's anchor in its container sets where it sits
//   defines    a word and its { } region          one thin solid line, drawn to
//              (edges.ts; not a force)              the region's nearest edge
//   accesses   a.b: b read on a, object access;   short, light, thin solid
//              a[x].b: b read inside a[x]
//   follows    a;b: the next in order              short, light, an arrow
//   relays     a ~> b or x -> y across a path      long, loose, a dashed arrow: a
//                                                    path held open and gone along
//   stages     the word staged in its scene        long, loose, dashed
//   applies    ( ) to the expression it follows   drawn to what stands over it;
//              (edges.ts; not a force)              selected, to an outline of the
//                                                   word with its body
//   refers     < > to its line's whole reading    the same, and its outline goes
//              (edges.ts; not a force)              round all the rest
//   goes       the word going toward its concept   long, loose, dashed
//   charges    a charge on its word                close, firm, dotted
//   bond       two expressions joined (~ ^ & @)    long, strong, thick
//   resonance  the same word twice                 long, faint, sparse dots
//   names      a part, and the line of its file     drawn only, sparse dashes:
//              that says what it is (file-map.ts)   cells keep their places
//   pairs      an opener and its closer, read as   drawn only, fine dots: the
//              particles (particles.ts)             charge between them pulls
//   modes      a word and its [ ] mode as an atom  close, firm, solid: one
//              (reading.ts, particles)              molecule
//   drawn      a link a hand drew                  middling, solid, accent
//   other      a link from elsewhere (Spw input)   its own strength
import type { FactshiftSimulationLink, FactshiftSimulationNode } from "../../../ts/types/global";

export type Relation = 'holds' | 'defines' | 'accesses' | 'follows' | 'relays' | 'binds' | 'stages' | 'applies' | 'refers' | 'goes' | 'charges' | 'bond' | 'resonance' | 'names' | 'pairs' | 'modes' | 'contains' | 'annotated_by' | 'anchored_by' | 'beside' | 'bias' | 'drawn' | 'other';

export interface Pull {
  distance: number;
  strength: number;
  width: number;
  dash: string;
  /** Its line ends in an arrow, the way the line goes. */
  way?: true;
}

/** Semantic palette indices keyed by link relation so ties and seams are visually distinct. */
export const RELATION_COLORINDEX: Readonly<Record<Relation, number>> = Object.freeze({
  holds: 6,
  defines: 6,
  accesses: 0,
  follows: 6,
  relays: 12,
  binds: 2,
  stages: 12,
  applies: 12,
  refers: 8,
  goes: 8,
  charges: 5,
  bond: 5,
  resonance: 9,
  names: 9,
  pairs: 12,
  modes: 9,
  contains: 6,
  annotated_by: 9,
  anchored_by: 8,
  beside: 7,
  bias: 10,
  drawn: 4,
  other: 4,
});

export const RELATIONS: Readonly<Record<Relation, Pull>> = Object.freeze({
  holds: { distance: 140, strength: 0.02, width: 1.5, dash: '' },
  defines: { distance: 0, strength: 0, width: 1.5, dash: '' },
  accesses: { distance: 48, strength: 0.4, width: 1.5, dash: '' },
  follows: { distance: 72, strength: 0.08, width: 1.5, dash: '', way: true },
  relays: { distance: 92, strength: 0.04, width: 1.5, dash: '6 4', way: true },
  binds: { distance: 56, strength: 0.25, width: 1.5, dash: '2 2' },
  stages: { distance: 150, strength: 0.03, width: 1, dash: '6 4' },
  applies: { distance: 0, strength: 0, width: 1.5, dash: '' },
  refers: { distance: 0, strength: 0, width: 1.5, dash: '' },
  goes: { distance: 150, strength: 0.03, width: 1, dash: '6 4', way: true },
  charges: { distance: 40, strength: 0.4, width: 1, dash: '2 3' },
  bond: { distance: 180, strength: 0.25, width: 3, dash: '' },
  resonance: { distance: 120, strength: 0.02, width: 1, dash: '1 6' },
  names: { distance: 0, strength: 0, width: 1, dash: '3 6' },
  pairs: { distance: 0, strength: 0, width: 1, dash: '1 5' },
  modes: { distance: 54, strength: 0.5, width: 2, dash: '' },
  contains: { distance: 92, strength: 0.08, width: 1.5, dash: '' },
  annotated_by: { distance: 78, strength: 0.1, width: 1.3, dash: '3 3' },
  anchored_by: { distance: 110, strength: 0.06, width: 1.5, dash: '8 4' },
  beside: { distance: 96, strength: 0.04, width: 1.2, dash: '2 5' },
  bias: { distance: 104, strength: 0.07, width: 1.6, dash: '6 2 2 2' },
  drawn: { distance: 90, strength: 0.12, width: 2, dash: '' },
  other: { distance: 60, strength: 0.1, width: 1.5, dash: '' },
});

export function relationOf(link: FactshiftSimulationLink): Relation {
  const kind = String(link.kind ?? '');
  if (kind === 'drawn') return 'drawn';
  for (const relation of ['holds', 'defines', 'accesses', 'follows', 'relays', 'binds', 'stages', 'applies', 'refers', 'goes', 'charges', 'bond', 'resonance', 'names', 'pairs', 'modes', 'contains', 'annotated_by', 'anchored_by', 'beside', 'bias'] as const) {
    if (kind.split(' + ').includes(relation)) return relation;
  }
  return 'other';
}

// A join's own stroke, by what it does: potential holds a path open (dashed),
// ascension lifts (dotted), perspective is a sight line from where the left
// side is read (thin, dash and dot), and subject binds the two as a pair
// (solid). So a@b and a&b no longer draw alike.
const BOND_LOOK: Record<string, { dash: string; width?: number }> = {
  potential: { dash: '7 5' },
  ascension: { dash: '2 4' },
  perspective: { dash: '9 3 2 3', width: 1.5 },
};

/** The pull a link exerts: its relation's, or, for a link from elsewhere, its own strength. */
export function pullOf(link: FactshiftSimulationLink): Pull {
  const relation = relationOf(link);
  if (relation === 'bond') {
    const look = BOND_LOOK[String((link as { bond?: string }).bond ?? '')];
    return look ? { ...RELATIONS.bond, dash: look.dash, width: look.width ?? RELATIONS.bond.width } : RELATIONS.bond;
  }
  // A drawn tie pulls when both ends wear one color, and pushes when they don't.
  // The color is the layer; recoloring a node changes the pull on the next tick.
  if (relation === 'drawn') {
    const layer = (end: FactshiftSimulationLink['source']): number | null => {
      const node = typeof end === 'object' && end !== null ? end as FactshiftSimulationNode : null;
      return node ? (node.colorindex ?? 0) % 13 : null;
    };
    const a = layer(link.source);
    const b = layer(link.target);
    const same = a !== null && a === b;
    return { ...RELATIONS.drawn, strength: same ? RELATIONS.drawn.strength : -RELATIONS.drawn.strength, dash: same ? '' : '4 3' };
  }
  // A written reference (@name, ~#anchor, part.>) is drawn, not a force, until
  // the reading draws what it names near (references.ts): then it pulls with its
  // own strength, to a drawn tie's length.
  if (relation === 'refers' && link.strength) return { ...RELATIONS.refers, distance: RELATIONS.drawn.distance, strength: link.strength };
  if (relation !== 'other') return RELATIONS[relation];
  return { ...RELATIONS.other, strength: link.strength ?? RELATIONS.other.strength };
}

const nameOf = (end: FactshiftSimulationLink['source']): string => {
  const node = typeof end === 'object' && end !== null ? end as FactshiftSimulationNode : null;
  return String(node?.name ?? node?.identity ?? end ?? '');
};

/** The link in words: what it says about the two nodes, and so why they move as they do. */
export function describeLink(link: FactshiftSimulationLink): string {
  const s = nameOf(link.source);
  const t = nameOf(link.target);
  switch (relationOf(link)) {
    case 'holds': return `${t} is part of ${s}: it sits in ${s}'s definition`;
    case 'defines': return `${s} is defined by what ${t} holds`;
    case 'accesses': {
      // Left to right is nested access in a context; in a { }, a.b may read as
      // a<&>, a concept that has a subject (creator, 2026-12-17; spw-workbench's
      // interpretation trials keep <&> on trial).
      const within = String((link as { within?: string }).within ?? '');
      if (within === 'access') return `${s}.${t}: ${t} is read inside ${s}, each step left to right inside the one before`;
      if (within === 'body') return `${s}.${t}: ${t} is read on ${s}; in a { } it may read as ${s}<&>, a concept with a subject that ${t} fills`;
      return `${s}.${t}: ${t} is read on ${s}, as an object's member`;
    }
    case 'follows': return `${t} follows ${s}: the next step in order`;
    case 'relays': return (link as { arrow?: string }).arrow === '->'
      ? `${s} -> ${t}: ${s} connects to ${t}, the arrow between them`
      : `${s} ~> ${t}: flows forward into ${t}`;
    case 'binds': return `${s}: ${t} — bound key and value`;
    case 'stages': return `${s} is staged in ${t}: a loose tie`;
    // The part of speech is open (a scope where the word points to its body,
    // or an argument given to it); either way it is the whole expression's.
    case 'applies': return `${s} applies to ${t} as a whole, not to its word alone`;
    case 'refers': {
      const refText = String((link as { refText?: string }).refText ?? '').trim();
      return refText ? `${s} writes ${refText} → ${t}` : `${s} refers to the whole reading of ${t}`;
    }
    case 'goes': return `${s} goes toward ${t}: a loose tie`;
    case 'charges': return `${t} charges ${s}: held tight`;
    case 'bond': {
      // In the operator table's words (.spw/language/operator-namespace-alignment.spw).
      const bond = String((link as { bond?: string }).bond ?? '');
      const reading: Record<string, string> = {
        perspective: `${s} @ ${t}: the viewer situated at the subject`,
        potential: `${s} ~ ${t}: a path held open, not collapsed`,
        ascension: `${s} ^ ${t}: lifted into a relation to look at`,
        subject: `${s} & ${t}: the focus of a relation, bound`,
      };
      return reading[bond] ?? `${s} ${bond || 'joins'} ${t}: two expressions joined`;
    }
    case 'resonance': return `${s} and ${t} are the same word: a faint pull`;
    case 'names': return `${s} is written out as its own line, ${t}`;
    case 'pairs': return `${s} and ${t} are one pair: the opener holds the charge of what sits between them and the closer gives it back, so they draw together around it`;
    case 'modes': return `${t} is the mode ${s} is read in: bonded close, one molecule`;
    case 'contains': return `${s} contains ${t} (expanded contour)`;
    case 'annotated_by': return `${s} carries note ${t} (mode contour)`;
    case 'anchored_by': return `${s} anchors ${t} (scene contour)`;
    case 'beside': return `${s} sits beside ${t} (scene contour)`;
    case 'bias': return `${s} biases toward ${t}`;
    case 'drawn': {
      const layer = (end: FactshiftSimulationLink['source']): number | null => {
        const node = typeof end === 'object' && end !== null ? end as FactshiftSimulationNode : null;
        return node ? (node.colorindex ?? 0) % 13 : null;
      };
      const same = layer(link.source) !== null && layer(link.source) === layer(link.target);
      return same ? `${s} and ${t}, one color: they pull` : `${s} and ${t}, two colors: they push`;
    }
    default: return `${s} and ${t}, linked`;
  }
}

/** Both the spring and its display leave a gap between the node rims. */
export function linkRestLength(link: FactshiftSimulationLink, distance = pullOf(link).distance): number {
  const radius = (end: typeof link.source) => typeof end === 'object' && end ? end.r ?? 20 : 20;
  return Math.max(distance, radius(link.source) + radius(link.target) + 24);
}

/** Signed spring pull at the displayed positions, before integration. */
export function linkPull(link: FactshiftSimulationLink, length: number, scale: number): number {
  const law = pullOf(link);
  return (length - linkRestLength(link, law.distance)) * law.strength * scale;
}

// The twelve operators, with no imports, so the canvas and the Spw window can
// both read them without importing each other.
// Aligned with spw.quest's guide order and spwashi.com's operator registry
// (public/js/kernel/operator-detection.js + public/css/tokens/core.css).
/** The twelve, in spw.quest's guide order, with canonical family, site alias, and node palette index. */
export const OPERATORS = [
  { sigil: "~", name: "potential", siteType: "ref", family: "inquiry", colorindex: 12, reads: "Keep a path open without taking it." },
  { sigil: "?", name: "wonder", siteType: "probe", family: "inquiry", colorindex: 9, reads: "Open a question you can close again." },
  { sigil: "!", name: "action", siteType: "action", family: "operative", colorindex: 3, reads: "Commit a move so its consequence can be seen." },
  { sigil: "*", name: "value", siteType: "value", family: "grounding", colorindex: 4, reads: "Mark what carries weight here." },
  { sigil: ".", name: "ground", siteType: "ground", family: "grounding", colorindex: 0, reads: "Come back to the local default." },
  { sigil: "^", name: "ascension", siteType: "integration", family: "relational", colorindex: 6, reads: "Lift parts into one relation you can inspect." },
  { sigil: "#", name: "vibration", siteType: "vibration", family: "resonance", colorindex: 8, reads: "Name a structure so it can be found again." },
  { sigil: "@", name: "perspective", siteType: "perspective", family: "operative", colorindex: 7, reads: "Say who is looking, and from where." },
  { sigil: "&", name: "subject", siteType: "subject", family: "relational", colorindex: 11, reads: "Name what the relation is about." },
  { sigil: "=", name: "configuration", siteType: "binding", family: "relational", colorindex: 2, reads: "Keep this here, under this name." },
  { sigil: "%", name: "measure", siteType: "normalization", family: "grounding", colorindex: 10, reads: "Compare, weigh, or level the field." },
  { sigil: "$", name: "substrate", siteType: "substrate", family: "grounding", colorindex: 5, reads: "Name what carries the charge: time, money, memory, attention." },
] as const;

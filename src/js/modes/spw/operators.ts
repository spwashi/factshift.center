// The twelve operators, with no imports, so the canvas and the Spw window can
// both read them without importing each other.
/** The twelve, in spw.quest's guide order, with the guide's words for each. */
export const OPERATORS = [
  { sigil: "~", name: "potential", reads: "Keep a path open without taking it." },
  { sigil: "?", name: "wonder", reads: "Open a question you can close again." },
  { sigil: "!", name: "action", reads: "Commit a move so its consequence can be seen." },
  { sigil: "*", name: "value", reads: "Mark what carries weight here." },
  { sigil: ".", name: "ground", reads: "Come back to the local default." },
  { sigil: "^", name: "ascension", reads: "Lift parts into one relation you can inspect." },
  { sigil: "#", name: "vibration", reads: "Name a structure so it can be found again." },
  { sigil: "@", name: "perspective", reads: "Say who is looking, and from where." },
  { sigil: "&", name: "subject", reads: "Name what the relation is about." },
  { sigil: "=", name: "configuration", reads: "Keep this here, under this name." },
  { sigil: "%", name: "measure", reads: "Compare, weigh, or level the field." },
  { sigil: "$", name: "substrate", reads: "Name what carries the charge: time, money, memory, attention." },
] as const;

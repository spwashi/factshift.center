/** Where a brace sits relative to its word.
 *  holds: { } under the word, the parts inside it.
 *  applies: ( ) to the word and what it holds, as one.
 *  primes: < > after the reading, the way on.
 *  leads: < > written before the word, above it.
 *  qualifies: [ ] a box around the word, or a mark beside it when braces are particles.
 *  A box is the rectangle. A frame is a context being regarded. Neither is this position.
 */
export type BracePosture = "holds" | "applies" | "primes" | "leads" | "qualifies";

export function bracePosture(slot: "body" | "scene" | "concept" | "mode", leads: boolean): BracePosture {
  if (slot === "body") return "holds";
  if (slot === "scene") return "applies";
  if (slot === "mode") return "qualifies";
  return leads ? "leads" : "primes";
}

/** ( ) steps aside only when < > sits between it and the word, so its tie does not pass through the concept. */
export function sceneLeans(bands: readonly string[]): boolean {
  const concept = bands.indexOf("concept");
  const scene = bands.indexOf("scene");
  const word = bands.indexOf("word");
  if (concept < 0 || scene < 0 || word < 0) return false;
  return (concept - scene) * (concept - word) < 0;
}

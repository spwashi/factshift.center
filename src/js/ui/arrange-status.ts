import { withActs } from "./phrase.mjs";

/** The place the node tool is acting, then the verbs that can run there. */
export function arrangeStatus(place: string, scale: string, acts: readonly string[]): string {
  return withActs(`=scale[${scale}] ${place}`, acts);
}

/** A measured span, as a direction rather than a list of bullets. */
export function spanStatus(vertical: number, horizontal: number): string {
  return `span{↕ ${vertical}, ↔ ${horizontal}}`;
}

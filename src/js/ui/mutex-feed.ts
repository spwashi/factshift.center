// When the title is mutex.buzz, the canvas reads the lock from mutex.buzz
// itself: its schedule (/now.json) for what holds the frame now, and its rule
// (/lock.spw). The live lines come first and are held, so the canvas draws the
// holder; the rule's lines follow in the thread, to step through. Both files
// are open to any origin, and the canvas sends nothing but the two GETs.
import { holdAt, liveLines, type Hold } from "./mutex-lines";
import { holdThreadIndex, loadSpwText } from "../modes/spw/spw-talk";
import { sayNearHandle } from "./handle-said";

const ORIGIN = "https://mutex.buzz";
let reading = false;

export async function consumeMutex(): Promise<void> {
  if (reading) return;
  reading = true;
  sayNearHandle("reading the lock from mutex.buzz");
  try {
    const [schedule, rule] = await Promise.all([
      fetch(`${ORIGIN}/now.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))),
      fetch(`${ORIGIN}/lock.spw`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))),
    ]);
    const now = Date.now();
    const hold = holdAt((schedule?.holds ?? []) as Hold[], now);
    if (!hold) {
      sayNearHandle("mutex.buzz has no hold for this moment");
      return;
    }
    const [holds, turn] = liveLines(hold, now);
    loadSpwText(`${holds}\n${turn}\n${rule}`, `${ORIGIN}/lock.spw`, { ingest: false });
    // The holder, not the rule, is what the canvas arrives on.
    holdThreadIndex(0);
    sayNearHandle(`${hold.title} holds the lock · from mutex.buzz`);
  } catch {
    sayNearHandle("mutex.buzz did not answer");
  } finally {
    reading = false;
  }
}

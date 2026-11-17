// What holds mutex.buzz's lock, as lines of Spw the canvas can hold: read from
// the schedule mutex.buzz publishes (/now.json, mutex.schedule.v1), written
// the way mutex.buzz writes its own live lines (workers/mutex-buzz/src/lock.js
// nowLine and turnLine), so the canvas and the lock's page say the same thing.
// No imports, so a test can read it as it stands.

export interface Hold { cycle: string; title: string; since: string; releasesAt: string }

/** The title's word, with any marks in front and any slots after it. */
const MUTEX = /^[~?!*.^#@&=%$]*mutex\.buzz(?![\w.-])/i;
export const isMutexTitle = (text: string): boolean => MUTEX.test(String(text ?? "").trim());

const HOUR = 3_600_000;
const words = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const monthDay = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

/** The hold open at a moment, from the schedule's holds; null when the schedule has none for it. */
export function holdAt(holds: readonly Hold[], now: number): Hold | null {
  return holds.find((h) => Date.parse(h.since) <= now && now < Date.parse(h.releasesAt)) ?? null;
}

/** The hold as two lines: what holds the lock and its days, then which hour of the hold it is. */
export function liveLines(hold: Hold, now: number): [string, string] {
  const since = Date.parse(hold.since);
  const until = Date.parse(hold.releasesAt);
  const of = Math.round((until - since) / HOUR);
  const turn = Math.min(of, Math.max(1, Math.floor((now - since) / HOUR) + 1));
  return [
    `*holds[${hold.cycle}]{${words(hold.title)}}(${words(monthDay(since))} ~> ${words(monthDay(until - 1))})`,
    `%turn[${turn}/${of}]{hour}`,
  ];
}

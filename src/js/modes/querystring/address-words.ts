// The canvas's address in words: what a link to this canvas carries, one row a
// key. The held line and the tool open come first, then the feel in the feel
// card's own words (spacing · apart, not charge=-30), then the rest by key.
// Pure: the feel's words and the tools' names are passed in.

export interface AddressRow {
  key: string;
  name: string;
  said: string;
  /** The value as the address writes it. */
  raw: string;
}

export interface AddressWords {
  /** A feel's name and word for an address key and value, or null when the key is not a feel. */
  feel(key: string, value: string): { name: string; word: string } | null;
  /** A tool's name in the menu. */
  tool(mode: string): string;
}

const NAMES: Record<string, string> = {
  spw: "the held line",
  mode: "the tool open",
  scene: "scene",
  title: "the title",
  story: "the story",
  zoom: "zoom",
};

const FIRST = ["spw", "mode"];
const LONGEST = 80;

const clip = (text: string) => (text.length > LONGEST ? `${text.slice(0, LONGEST - 1)}…` : text);

export function addressRows(entries: Iterable<[string, string]>, words: AddressWords): AddressRow[] {
  const rows = [...entries].map(([key, raw]): AddressRow & { rank: number } => {
    const feel = words.feel(key, raw);
    if (feel) return { key, raw, name: feel.name, said: feel.word, rank: 1 };
    if (key === "mode") return { key, raw, name: NAMES.mode, said: raw ? words.tool(raw) : "none", rank: 0 };
    const said = raw === "" ? "on" : clip(raw);
    return { key, raw, name: NAMES[key] ?? key, said, rank: FIRST.includes(key) ? 0 : key in NAMES ? 2 : 3 };
  });
  rows.sort((a, b) => a.rank - b.rank || (a.rank === 0 ? FIRST.indexOf(a.key) - FIRST.indexOf(b.key) : 0) || (a.rank === 3 ? a.key.localeCompare(b.key) : 0));
  return rows.map(({ rank: _rank, ...row }) => row);
}

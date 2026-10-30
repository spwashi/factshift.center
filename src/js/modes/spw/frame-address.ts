// Where an entered page came from, as its address carries it: ?frame= the
// entered node's place in the parent line (part1, word, b:scene), and ?in=
// the parent page's own address, so a page entered from an entered page
// still leads back up, one page at a time.

export interface FrameAddress {
  /** The parent page's address. */
  parent: URLSearchParams;
  /** The node's place in the parent line, as anatomy path segments. */
  segments: string[];
}

export function framedBy(search = window.location.search): FrameAddress | null {
  const params = new URLSearchParams(search);
  const frame = params.get('frame');
  const parent = params.get('in');
  if (!frame || parent === null) return null;
  return { parent: new URLSearchParams(parent), segments: frame.split(':') };
}

/** The address one page up, or null on a page that was not entered. */
export function upHref(): string | null {
  const framed = framedBy();
  return framed ? `${window.location.pathname}?${framed.parent}` : null;
}

/** The longest single-line expression the canvas writes into `?spw=`. */
export const SPW_LINE_LIMIT = 4000;

/**
 * The address of a stage. A line in hand is written into ?spw=. An empty hand
 * leaves the address as it stands, so a copy cannot become the homepage by
 * forgetting the line the stage was holding.
 */
export function stageHref(href: string, held: string): string {
  const url = new URL(href);
  const line = String(held || '').trim();
  if (line) url.searchParams.set('spw', line);
  return url.href;
}

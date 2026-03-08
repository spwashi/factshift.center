export function pushLink<T>(links: T[], ...newLinks: T[]): T[] {
  links.push(...newLinks);
  return links;
}

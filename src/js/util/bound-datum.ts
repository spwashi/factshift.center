// A d3 data join keeps each element's datum on the element itself, as
// `__data__`; `select(element).datum()` reads the same property. Code that
// finds a group by a DOM query (a click target, the groups under a finger, a
// sweep over g.region-group) reads the datum here, so the canvas leans on that
// property in one named place and a module can read a datum without d3.

/** The datum a d3 join bound to `element`, or undefined when there is none. */
export function boundDatum<T>(element: Element | null | undefined): T | undefined {
  return (element as (Element & { __data__?: T }) | null | undefined)?.__data__;
}

/**
 * Hand a group's datum on to everything drawn in it. A shape keeps the datum it
 * was made with, so when a line is read again and its nodes are new objects, a
 * tap on the shape would otherwise find the one that is gone.
 */
export function shareDatum(group: Element, datum: unknown): void {
  for (const element of group.querySelectorAll<Element & { __data__?: unknown }>('*')) element.__data__ = datum;
}
